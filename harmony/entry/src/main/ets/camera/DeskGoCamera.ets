/**
 * 通过系统相机选择器拍摄单张照片，原图只写入当次会话的应用私有缓存。
 */
import { UITurboModule } from '@rnoh/react-native-openharmony';
import { camera, cameraPicker } from '@kit.CameraKit';
import { fileIo, fileUri } from '@kit.CoreFileKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { AnalysisFrame, decodePhoto } from './decodePhoto';
import { newPhotoPath, removePhoto } from './temporaryPhotos';

/**
 * RNOH 将可枚举字段映射到 JS Error，避免把系统原始消息和路径带入共享层。
 */
class CameraFailure {
  /**
   * 与 iOS 和 Android 共用的错误分类。
   */
  code: string;
  /**
   * 旧版错误传递格式也只暴露分类。
   */
  message: string;

  /**
   * 不保存原始系统异常。
   */
  constructor(code: string) {
    this.code = code;
    this.message = code;
  }
}

/**
 * 仅对有明确定义的系统错误提示权限、设备能力或存储不足。
 */
function captureFailure(code: number): CameraFailure {
  if (code === 201 || code === 202) {
    return new CameraFailure('permission');
  }
  if (code === 801 || code === 16000001) {
    return new CameraFailure('unavailable');
  }
  return new CameraFailure(code === 13900025 ? 'storage' : 'capture');
}

/**
 * 相机选择器自身完成用户确认，不需要申请相册或直接访问摄像头的权限。
 */
export class DeskGoCamera extends UITurboModule {
  /**
   * 以本次确认过的 URI 为凭据，防止文件接口被用于任意读取或删除。
   */
  private readonly paths = new Map<string, string>();
  /**
   * 系统同时只允许一个拍照交互。
   */
  private capturing: boolean = false;
  /**
   * RN 实例销毁后，迟到的拍摄结果不得保留。
   */
  private disposed: boolean = false;

  /**
   * 必须先创建可写文件并传入 saveUri，否则系统会将照片写入公共媒体库。
   */
  async capture(): Promise<string | null> {
    if (this.disposed || this.capturing || !canIUse('SystemCapability.Multimedia.Camera.Core')) {
      return Promise.reject(new CameraFailure('unavailable'));
    }
    const context = this.ctx.uiAbilityContext;
    const path = newPhotoPath(context.cacheDir);
    this.capturing = true;
    let keep = false;
    try {
      const file = await fileIo.open(path, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE);
      await fileIo.close(file);
      if (this.disposed) {
        return null;
      }
      const saveUri = fileUri.getUriFromPath(path);
      if (!saveUri.startsWith('file://')) {
        return Promise.reject(new CameraFailure('storage'));
      }
      const result = await cameraPicker.pick(context, [cameraPicker.PickerMediaType.PHOTO], {
        cameraPosition: camera.CameraPosition.CAMERA_POSITION_BACK,
        saveUri: saveUri
      });
      if (this.disposed || result.resultCode !== 0 || !result.resultUri) {
        return null;
      }
      if (result.resultUri !== saveUri || (await fileIo.stat(path)).size <= 0) {
        return Promise.reject(new CameraFailure('capture'));
      }
      if (this.disposed) {
        return null;
      }
      this.paths.set(saveUri, path);
      keep = true;
      return saveUri;
    } catch (error) {
      return Promise.reject(captureFailure((error as BusinessError).code));
    } finally {
      this.capturing = false;
      if (!keep) {
        await this.discard(path);
      }
    }
  }

  /**
   * 拍摄确认后才允许解码该照片，旧任务不能将已释放的结果重新传回。
   */
  async readPixels(uri: string): Promise<AnalysisFrame> {
    const path = this.paths.get(uri);
    if (!path) {
      return Promise.reject(new CameraFailure('decode'));
    }
    try {
      const frame = await decodePhoto(path);
      if (!this.paths.has(uri)) {
        return Promise.reject(new CameraFailure('decode'));
      }
      return frame;
    } catch {
      return Promise.reject(new CameraFailure('decode'));
    }
  }

  /**
   * 取消或卸载时不以清理失败覆盖操作结果，残留文件由下一次生命周期清扫。
   */
  private async discard(path: string): Promise<void> {
    try {
      await removePhoto(path);
    } catch {
      return;
    }
  }

  /**
   * 先撤回读取权限，再删除应用持有的照片，重复释放不产生副作用。
   */
  async release(uri: string): Promise<void> {
    const path = this.paths.get(uri);
    if (path) {
      this.paths.delete(uri);
      await removePhoto(path);
    }
  }

  /**
   * 对于开发时重载或 RN 实例提前销毁，主动释放尚未交回的临时文件。
   */
  override __onDestroy__(): void {
    this.disposed = true;
    for (const path of this.paths.values()) {
      this.discard(path);
    }
    this.paths.clear();
    super.__onDestroy__();
  }
}
