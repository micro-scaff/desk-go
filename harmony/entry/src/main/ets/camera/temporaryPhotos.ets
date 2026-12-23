/**
 * 管理计数功能专有的缓存文件。除创建时记录的路径外，永不接受调用方提供的删除路径。
 */
import { fileIo } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { BusinessError } from '@kit.BasicServicesKit';

/**
 * 每次拍摄使用新的私有文件，重拍取消时不会覆盖已有图片。
 */
export function newPhotoPath(cacheDir: string): string {
  return `${cacheDir}/deskgo-count-${util.generateRandomUUID()}.jpg`;
}

/**
 * 系统回收缓存后再次释放视为成功，其他失败保留给生命周期清理重试。
 */
export async function removePhoto(path: string): Promise<void> {
  try {
    await fileIo.unlink(path);
  } catch (error) {
    if ((error as BusinessError).code !== 13900002) {
      throw new Error('cleanup');
    }
  }
}

/**
 * 冷启动和窗口销毁时同步清理上一会话，避免与随后拍照竞争。
 * 只匹配本工具按固定命名创建的文件，不遍历子目录或清空整个缓存。
 */
export function clearAbandonedPhotos(cacheDir: string): void {
  let files: string[];
  try {
    files = fileIo.listFileSync(cacheDir);
  } catch {
    return;
  }
  for (const file of files) {
    if (!/^deskgo-count-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i.test(file)) {
      continue;
    }
    try {
      fileIo.unlinkSync(`${cacheDir}/${file}`);
    } catch {
      /**
       * 单张清理失败不能阻断启动或其余临时文件的清理，下次冷启动再试。
       */
      continue;
    }
  }
}
