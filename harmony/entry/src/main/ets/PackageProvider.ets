/**
 * 将本地相机作为 UI 线程模块注册到 RNOH。
 */
import { RNPackageContext, RNOHPackage, UITurboModule, UITurboModuleContext } from '@rnoh/react-native-openharmony';
import { createRNOHPackages } from './RNOHPackagesFactory';
import { DeskGoCamera } from './camera/DeskGoCamera';

/**
 * 相机选择器需要前台 UIAbility，不能由 RNOH 工作线程直接调用。
 */
class DeskGoCameraPackage extends RNOHPackage {
  /**
   * 模块在首次调用时创建，每个 RN 实例独立管理自己的照片。
   */
  override getUITurboModuleFactoryByNameMap(): Map<string, (ctx: UITurboModuleContext) => UITurboModule | null> {
    return new Map<string, (ctx: UITurboModuleContext) => UITurboModule | null>()
      .set('DeskGoCamera', (ctx: UITurboModuleContext) => new DeskGoCamera(ctx));
  }
}

/**
 * 同时装配 RNOH 自动链接的库和本应用实现。
 */
export function getRNOHPackages(ctx: RNPackageContext): RNOHPackage[] {
  return [...createRNOHPackages(ctx), new DeskGoCameraPackage(ctx)];
}
