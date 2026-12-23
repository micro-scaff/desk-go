/**
 * 启动同名的 DeskGo React Native 应用，发布版只从安装包加载脚本。
 */
import {
  AnyJSBundleProvider,
  MetroJSBundleProvider,
  RNApp,
  RNOHErrorDialog,
  ResourceJSBundleProvider,
  RNOHCoreContext
} from '@rnoh/react-native-openharmony';
import { getRNOHPackages } from '../PackageProvider';

/**
 * 仅调试时连接 Metro，保留本地包作为离线后备。
 */
@Entry
@Component
struct Index {
  /**
   * 由 RNAbility 在首屏加载前注入。
   */
  @StorageLink('RNOHCoreContext') private rnohCoreContext: RNOHCoreContext | undefined = undefined;

  /**
   * 启用结构化 Promise 错误，确保相机权限和不可用错误码跨端一致。
   */
  build() {
    Column() {
      if (this.rnohCoreContext) {
        if (this.rnohCoreContext.isDebugModeEnabled) {
          RNOHErrorDialog({ ctx: this.rnohCoreContext })
        }
        RNApp({
          rnInstanceConfig: {
            name: 'DeskGo',
            createRNPackages: getRNOHPackages,
            fontResourceByFontFamily: {},
            enableDebugger: this.rnohCoreContext.isDebugModeEnabled,
            enablePromiseRejectErrorObject: true
          },
          appKey: 'DeskGo',
          jsBundleProvider: this.rnohCoreContext.isDebugModeEnabled ?
            new AnyJSBundleProvider([
              new MetroJSBundleProvider(),
              new ResourceJSBundleProvider(this.rnohCoreContext.uiAbilityContext.resourceManager, 'bundle.harmony.js')
            ]) :
            new ResourceJSBundleProvider(this.rnohCoreContext.uiAbilityContext.resourceManager, 'bundle.harmony.js')
        })
      }
    }
    .height('100%')
    .width('100%')
  }
}
