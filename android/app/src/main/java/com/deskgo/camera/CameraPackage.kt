/**
 * 向 React Native 暴露与 iOS、鸿蒙语义一致的拍照接口。
 */
package com.deskgo.camera

import com.deskgo.MainActivity
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

/**
 * 对应共享层访问的 NativeModules.DeskGoCamera。
 */
private const val MODULE = "DeskGoCamera"

/**
 * 使用 RN 新架构的互操作支持按需创建相机模块。
 */
internal class CameraPackage : BaseReactPackage() {
    /**
     * 仅响应本包负责的模块名。
     */
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == MODULE) CameraModule(reactContext) else null

    /**
     * 模块方法使用 ReactMethod 导出，不依赖额外的代码生成步骤。
     */
    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        mapOf(
            MODULE to ReactModuleInfo(
                name = MODULE,
                className = CameraModule::class.java.name,
                canOverrideExistingModule = false,
                needsEagerInit = false,
                isCxxModule = false,
                isTurboModule = false,
            )
        )
    }
}

/**
 * 所有会话状态在主线程访问，不跨调用保留宿主引用。
 */
internal class CameraModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    /**
     * 返回与包注册信息一致的模块名。
     */
    override fun getName() = MODULE

    /**
     * 仅允许仍在运行的计数页面调用会话。
     */
    private fun withCamera(promise: Promise, action: (CameraSession) -> Unit) {
        reactApplicationContext.runOnUiQueueThread {
            val activity = reactApplicationContext.currentActivity as? MainActivity
            if (activity == null || activity.isFinishing || activity.isDestroyed) {
                promise.reject("unavailable", "拍照页面已关闭")
            } else {
                action(activity.camera)
            }
        }
    }

    /**
     * 用户确认时返回本次照片的文件 URI，取消时返回空值。
     */
    @ReactMethod
    fun capture(promise: Promise) {
        withCamera(promise) { it.capture(promise) }
    }

    /**
     * 仅允许读取本页面确认的照片，由后台任务返回方向已校正的 RGB 缩略图。
     */
    @ReactMethod
    fun readPixels(uri: String, promise: Promise) {
        withCamera(promise) { it.readPixels(uri, promise) }
    }

    /**
     * 释放本页面拥有的指定照片，重复调用不影响其他照片。
     */
    @ReactMethod
    fun release(uri: String, promise: Promise) {
        withCamera(promise) {
            if (it.release(uri)) promise.resolve(null)
            else promise.reject("storage", "临时照片清理失败")
        }
    }
}
