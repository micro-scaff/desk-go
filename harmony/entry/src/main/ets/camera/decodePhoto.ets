/**
 * 在系统图像解码器内等比缩小照片，只将有界的分析像素传给共享计数逻辑。
 */
import { taskpool, util } from '@kit.ArkTS';
import { image } from '@kit.ImageKit';
import { fileIo } from '@kit.CoreFileKit';
import { exifOrientation, uprightRgb } from './orientation';

/**
 * 与共享相机接口约定一致的分析图，尺寸已按 EXIF 方向修正。
 */
export interface AnalysisFrame {
  /**
   * 水平像素数。
   */
  width: number;
  /**
   * 垂直像素数。
   */
  height: number;
  /**
   * 逐行紧密排列的 RGB888 字节，使用标准 Base64 编码。
   */
  rgb: string;
}

/**
 * 与其他两端使用相同长边限制，避免将原始大图读入 ArkTS。
 */
const MAX_EDGE = 640;

/**
 * 读取实际解码尺寸及行距，拒绝尺寸异常或未按预期输出的像素格式。
 */
async function exportFrame(map: image.PixelMap, orientation: number): Promise<AnalysisFrame> {
  const info = await map.getImageInfo();
  const width = info.size.width;
  const height = info.size.height;
  const rowBytes = map.getBytesNumberPerRow();
  const length = map.getPixelBytesNumber();
  if (width <= 0 || height <= 0 || Math.max(width, height) > MAX_EDGE ||
    info.pixelFormat !== image.PixelMapFormat.RGBA_8888 || rowBytes < width * 4 ||
    length < rowBytes * height) {
    throw new Error('decode');
  }
  const bytes = new ArrayBuffer(length);
  await map.readPixelsToBuffer(bytes);
  const rgb = await taskpool.execute(uprightRgb, bytes, width, height, rowBytes, orientation) as Uint8Array;
  return {
    width: orientation >= 5 ? height : width,
    height: orientation >= 5 ? width : height,
    rgb: await new util.Base64Helper().encodeToString(rgb)
  };
}

/**
 * 无 EXIF 信息的相机输出按原方向解码。显式指定 SDR，保证像素为每通道 8 位。
 */
async function decodeSource(source: image.ImageSource): Promise<AnalysisFrame> {
  const size = (await source.getImageInfo()).size;
  if (size.width <= 0 || size.height <= 0) {
    throw new Error('decode');
  }
  let orientation = 1;
  try {
    orientation = exifOrientation(await source.getImageProperty(image.PropertyKey.ORIENTATION));
  } catch {
    orientation = 1;
  }
  const ratio = Math.min(1, MAX_EDGE / Math.max(size.width, size.height));
  const map = await source.createPixelMap({
    desiredSize: {
      width: Math.max(1, Math.round(size.width * ratio)),
      height: Math.max(1, Math.round(size.height * ratio))
    },
    desiredDynamicRange: image.DecodingDynamicRange.SDR,
    desiredPixelFormat: image.PixelMapFormat.RGBA_8888
  });
  try {
    return await exportFrame(map, orientation);
  } finally {
    await map.release();
  }
}

/**
 * 仅接收相机模块已校验的本地文件路径，在图像源释放后关闭对应文件描述符。
 */
export async function decodePhoto(path: string): Promise<AnalysisFrame> {
  const file = await fileIo.open(path, fileIo.OpenMode.READ_ONLY);
  try {
    const source = image.createImageSource(file.fd);
    try {
      return await decodeSource(source);
    } finally {
      await source.release();
    }
  } finally {
    await fileIo.close(file);
  }
}
