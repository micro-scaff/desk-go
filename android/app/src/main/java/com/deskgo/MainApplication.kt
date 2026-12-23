/**
 * 初始化 Android 宿主，装配共享应用及本机相机。
 */
package com.deskgo

import android.app.Application
import com.deskgo.camera.CameraPackage
import com.deskgo.camera.CameraSession
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

/**
 * 每个应用进程只加载一次 React Native 运行环境。
 */
class MainApplication : Application(), ReactApplication {
    /**
     * 保留模板自动链接的包，并显式注册自有模块。
     */
    override val reactHost: ReactHost by lazy {
        getDefaultReactHost(
            context = applicationContext,
            packageList = PackageList(this).packages.apply { add(CameraPackage()) },
        )
    }

    /**
     * 上次进程可能在拍照期间被系统回收，先清理遗留文件再创建新会话。
     */
    override fun onCreate() {
        super.onCreate()
        CameraSession.clearAbandonedPhotos(this)
        loadReactNative(this)
    }
}
