/**
 * 装配 DeskGo 的 iOS 根视图，并回收上次异常退出后可能遗留的相机缓存。
 */
import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider

/**
 * 持有应用窗口和 React Native 实例，保证系统相机返回时页面仍然存在。
 */
@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  /**
   * 必须在创建新相机会话之前完成清理，避免误删刚拍摄的内容。
   */
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    clearCameraCache()
    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()
    reactNativeDelegate = delegate
    reactNativeFactory = factory
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(withModuleName: "DeskGo", in: window, launchOptions: launchOptions)
    return true
  }

  /**
   * 正常终止时尽早释放照片，进入后台或打开相机不视为退出页面。
   */
  func applicationWillTerminate(_ application: UIApplication) {
    clearCameraCache()
  }

  /**
   * 仅操作当前应用的专用目录，目录不存在时无需处理。
   */
  private func clearCameraCache() {
    let cache = FileManager.default.temporaryDirectory.appendingPathComponent("DeskGoCamera", isDirectory: true)
    try? FileManager.default.removeItem(at: cache)
  }
}

/**
 * 保留 RN 模板约定，发布包从本地加载。
 */
class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  /**
   * 将桥接层的加载请求交给统一入口。
   */
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  /**
   * 仅调试构建使用 Metro。
   */
  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
