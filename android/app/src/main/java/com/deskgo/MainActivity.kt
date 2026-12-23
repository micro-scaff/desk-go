/**
 * Android 单页宿主，管理系统安全区与本次拍照会话。
 */
package com.deskgo

import android.os.Bundle
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.deskgo.camera.CameraSession
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

/**
 * 计数页与宿主同生共灭，打开系统相机或切到后台时继续保留当前照片。
 */
class MainActivity : ReactActivity() {
    /**
     * 在宿主进入 STARTED 前注册相机结果回调。
     */
    internal val camera = CameraSession(this)

    /**
     * 与 JS 的 AppRegistry 注册名一致。
     */
    override fun getMainComponentName() = "DeskGo"

    /**
     * 由 RN 模板代理挂载 Fabric 根视图。
     */
    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

    /**
     * 在原生容器预留刘海与系统栏空间，横屏、分屏或导航方式变化时重新计算。
     */
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val content = checkNotNull(findViewById<View>(android.R.id.content))
        ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(content)
    }

    /**
     * 根页面的系统返回明确结束本次会话，避免新系统仅把任务送到后台。
     */
    override fun invokeDefaultOnBackPressed() {
        finish()
    }

    /**
     * 即使 JS 已卸载，仍由原生层清理未释放的照片。
     */
    override fun onDestroy() {
        camera.close()
        super.onDestroy()
    }
}
