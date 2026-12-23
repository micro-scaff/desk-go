/**
 * 启动 DeskGo 的 RNOH 容器并管理窗口生命周期内的临时照片。
 */
import { RNAbility } from '@rnoh/react-native-openharmony';
import { AbilityConstant, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { clearAbandonedPhotos } from '../camera/temporaryPhotos';

/**
 * 唯一入口直接进入拍照计数页，调起系统相机时保留当前会话。
 */
export default class EntryAbility extends RNAbility {
  /**
   * 清理上次进程被系统终止时来不及删除的临时照片。
   */
  override onCreate(want: Want, launchParam?: AbilityConstant.LaunchParam): void {
    clearAbandonedPhotos(this.context.cacheDir);
    super.onCreate(want, launchParam);
  }

  /**
   * 由系统窗口避开状态栏和手势区，RN 内容无需二次增加安全区间距。
   */
  protected override async onWindowSetup(mainWindow: window.Window): Promise<void> {
    await mainWindow.setWindowLayoutFullScreen(false);
  }

  /**
   * RNOH 根页面包含单个应用实例。
   */
  override getPagePath(): string {
    return 'pages/Index';
  }

  /**
   * 保留框架工作线程入口。
   */
  override getRNOHWorkerScriptUrl(): string {
    return 'entry/ets/workers/RNOHWorker.ets';
  }

  /**
   * 窗口销毁时兜底清理，不在系统相机引发的临时后台切换时删除。
   */
  override onWindowStageWillDestroy(): void {
    clearAbandonedPhotos(this.context.cacheDir);
    super.onWindowStageWillDestroy();
  }

  /**
   * 某些系统版本没有窗口即将销毁的回调，在能力退出时再次检查。
   */
  override onDestroy(): void {
    clearAbandonedPhotos(this.context.cacheDir);
    super.onDestroy();
  }
}
