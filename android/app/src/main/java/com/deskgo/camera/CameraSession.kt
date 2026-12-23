/**
 * 管理系统相机的单次授权、确认和取消，并限制临时照片的可见范围与生命周期。
 */
package com.deskgo.camera

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.react.bridge.Promise
import java.io.File
import java.util.concurrent.Executors

/**
 * 仅通过清单中声明的专用缓存目录向系统相机提供单文件写入能力。
 */
class PhotoProvider : FileProvider()

/**
 * 一次尚未确认的拍摄。系统相机不接触上次已确认的照片。
 */
private data class PendingCapture(
    /**
     * 系统相机写入的私有文件。
     */
    val file: File,
    /**
     * 文件临时授权所用的内容地址。
     */
    val output: Uri,
    /**
     * 与本次拍摄对应的共享层调用。
     */
    val promise: Promise,
)

/**
 * 单个 Activity 独占的会话。所有登记和释放均在主线程执行，解码单独串行处理。
 */
internal class CameraSession(private val activity: ComponentActivity) {
    /**
     * 专用目录与 camera_paths.xml 一致，不接触其他业务或系统相册。
     */
    companion object {
        /**
         * 目录仅缓存应用创建的拍照文件。
         */
        private const val DIRECTORY = "deskgo-camera"

        /**
         * 进程冷启动时清理上次异常退出留下的临时文件。
         */
        fun clearAbandonedPhotos(context: Context) {
            File(context.cacheDir, DIRECTORY).listFiles()?.forEach { file ->
                if (file.isFile && file.name.startsWith("capture-") && file.extension == "jpg") {
                    file.delete()
                }
            }
        }
    }

    /**
     * 一次仅允许系统相机持有一个未确认的目标。
     */
    private var pending: PendingCapture? = null

    /**
     * 只使用登记表中的文件，绝不把来自 JS 的 URI 解析成任意本机路径。
     */
    private val photos = mutableMapOf<String, File>()

    /**
     * 限制解码并发，避免连续重拍时同时分配多份位图。
     */
    private val decoder = Executors.newSingleThreadExecutor()

    /**
     * 系统相机通过 EXTRA_OUTPUT 获得单文件临时授权，无需申请相机或图库权限。
     */
    private val launcher = activity.registerForActivityResult(
        ActivityResultContracts.TakePicture(),
        ::onResult,
    )

    /**
     * 单独分配目标文件；调用系统相机失败时立即撤销授权并删除空文件。
     */
    fun capture(promise: Promise) {
        if (pending != null) {
            promise.reject("busy", "相机正在使用中")
            return
        }
        val file = try {
            val directory = File(activity.cacheDir, DIRECTORY)
            directory.mkdirs()
            File.createTempFile("capture-", ".jpg", directory)
        } catch (_: Exception) {
            promise.reject("storage", "无法创建临时照片")
            return
        }
        try {
            val output = FileProvider.getUriForFile(activity, "${activity.packageName}.camera", file)
            pending = PendingCapture(file, output, promise)
            launcher.launch(output)
        } catch (error: RuntimeException) {
            detachPending()
            file.delete()
            when (error) {
                is ActivityNotFoundException -> promise.reject("unavailable", "未找到系统相机")
                is SecurityException -> promise.reject("permission", "系统不允许使用相机")
                else -> promise.reject("capture", "无法打开相机")
            }
        }
    }

    /**
     * 相机返回后只处理本次授权的文件，不采用外部返回的 URI 或低清缩略图。
     */
    private fun onResult(confirmed: Boolean) {
        val request = detachPending() ?: return
        val file = request.file
        if (!confirmed || file.length() == 0L) {
            file.delete()
            if (confirmed) request.promise.reject("storage", "相机未写入照片")
            else request.promise.resolve(null)
            return
        }
        val uri = Uri.fromFile(file).toString()
        photos[uri] = file
        request.promise.resolve(uri)
    }

    /**
     * 结果处理与页面销毁共用同一出口，防止迟到的回调结算两次。
     */
    private fun detachPending(): PendingCapture? {
        val request = pending ?: return null
        pending = null
        activity.revokeUriPermission(
            request.output,
            Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION,
        )
        return request
    }

    /**
     * 大图仅在后台解码。释放后到达的结果不再传给 JS。
     */
    fun readPixels(uri: String, promise: Promise) {
        val file = photos[uri]
        if (file == null || !file.isFile) {
            promise.reject("missing", "照片已失效")
            return
        }
        decoder.execute {
            val pixels = try {
                readPhotoPixels(file)
            } catch (_: Exception) {
                null
            } catch (_: OutOfMemoryError) {
                null
            }
            activity.runOnUiThread {
                when {
                    photos[uri] !== file -> promise.reject("missing", "照片已释放")
                    pixels == null -> promise.reject("decode", "无法读取照片")
                    else -> promise.resolve(pixels)
                }
            }
        }
    }

    /**
     * 删除已确认的照片并清理相应的 RN 预览缓存。删除失败时保留登记供退出重试。
     */
    fun release(uri: String): Boolean {
        val file = photos[uri] ?: return true
        if (Fresco.hasBeenInitialized()) {
            Fresco.getImagePipeline().evictFromCache(Uri.fromFile(file))
        }
        if (!file.delete() && file.exists()) return false
        photos.remove(uri)
        return true
    }

    /**
     * 关闭页面时清空临时资源，包括未返回结果的拍摄和已确认的照片。
     */
    fun close() {
        detachPending()?.let {
            it.file.delete()
            it.promise.resolve(null)
        }
        photos.keys.toList().forEach { release(it) }
        photos.clear()
        decoder.shutdown()
    }
}
