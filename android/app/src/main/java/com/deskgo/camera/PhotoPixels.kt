/**
 * 在 Android 后台线程读取相机原图，生成方向已校正的 RGB888 计数输入。
 */
package com.deskgo.camera

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import java.io.File

/**
 * 与另外两端统一的分析尺寸上限，原始照片仍供原生图片组件预览。
 */
private const val MAX_SIDE = 640

/**
 * 先按尺寸采样，限制大图解码的峰值内存；再一次性完成精确缩放与方向校正。
 */
internal fun readPhotoPixels(file: File): WritableMap {
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, options)
    require(options.outWidth > 0 && options.outHeight > 0)
    val longest = maxOf(options.outWidth, options.outHeight)
    options.inSampleSize = Integer.highestOneBit(maxOf(1, longest / MAX_SIDE))
    options.inJustDecodeBounds = false
    options.inPreferredConfig = Bitmap.Config.ARGB_8888
    val orientation = ExifInterface(file.path).getAttributeInt(
        ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL
    )
    val source = requireNotNull(BitmapFactory.decodeFile(file.path, options))
    try {
        val scale = minOf(1f, MAX_SIDE.toFloat() / maxOf(source.width, source.height))
        val bitmap = Bitmap.createBitmap(
            source, 0, 0, source.width, source.height, transform(orientation, scale), true
        )
        try {
            return encodeRgb(bitmap)
        } finally {
            if (bitmap !== source) bitmap.recycle()
        }
    } finally {
        source.recycle()
    }
}

/**
 * 覆盖 EXIF 的八种方向。对角镜像在旋转后沿目标坐标轴翻转，避免前摄左右颠倒。
 */
private fun transform(orientation: Int, scale: Float) = Matrix().apply {
    setScale(scale, scale)
    when (orientation) {
        ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> postScale(-1f, 1f)
        ExifInterface.ORIENTATION_ROTATE_180 -> postRotate(180f)
        ExifInterface.ORIENTATION_FLIP_VERTICAL -> postScale(1f, -1f)
        ExifInterface.ORIENTATION_TRANSPOSE -> {
            postRotate(90f)
            postScale(-1f, 1f)
        }
        ExifInterface.ORIENTATION_ROTATE_90 -> postRotate(90f)
        ExifInterface.ORIENTATION_TRANSVERSE -> {
            postRotate(90f)
            postScale(1f, -1f)
        }
        ExifInterface.ORIENTATION_ROTATE_270 -> postRotate(270f)
        else -> Unit
    }
}

/**
 * 逐行移除 ARGB 中的透明度分量。只传缩略图的连续三通道字节，避免逐像素跨桥。
 */
private fun encodeRgb(bitmap: Bitmap): WritableMap {
    val width = bitmap.width
    val height = bitmap.height
    val row = IntArray(width)
    val rgb = ByteArray(width * height * 3)
    var offset = 0
    for (y in 0 until height) {
        bitmap.getPixels(row, 0, width, 0, y, width, 1)
        for (pixel in row) {
            rgb[offset++] = (pixel ushr 16).toByte()
            rgb[offset++] = (pixel ushr 8).toByte()
            rgb[offset++] = pixel.toByte()
        }
    }
    return Arguments.createMap().apply {
        putInt("width", width)
        putInt("height", height)
        putString("rgb", Base64.encodeToString(rgb, Base64.NO_WRAP))
    }
}
