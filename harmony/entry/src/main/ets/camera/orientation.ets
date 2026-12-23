/**
 * 将 Image Kit 的 EXIF 方向值和带行距的 RGBA 像素转换为三端统一的正向 RGB。
 */

/**
 * 接受系统返回的方向描述或数值。没有方向信息时保留解码器的行列顺序。
 */
export function exifOrientation(value: string): number {
  const names = ['Top-left', 'Top-right', 'Bottom-right', 'Bottom-left',
    'Left-top', 'Right-top', 'Right-bottom', 'Left-bottom'];
  const index = names.indexOf(value);
  if (index >= 0) {
    return index + 1;
  }
  const code = Number(value);
  return Number.isInteger(code) && code >= 1 && code <= 8 ? code : 1;
}

/**
 * 在线程池一次完成转向、去除行填充及透明通道。方向 5 至 8 的输出宽度为原高度。
 */
@Concurrent
export function uprightRgb(buffer: ArrayBuffer, width: number, height: number,
  rowBytes: number, orientation: number): Uint8Array {
  const rgba = new Uint8Array(buffer);
  const rgb = new Uint8Array(width * height * 3);
  const transpose = orientation >= 5;
  const flipX = orientation === 2 || orientation === 3 || orientation === 7 || orientation === 8;
  const flipY = orientation === 3 || orientation === 4 || orientation === 6 || orientation === 7;
  const step = (transpose ? height : 1) * (flipX ? -3 : 3);
  for (let y = 0; y < height; y++) {
    const firstX = flipX ? width - 1 : 0;
    const outputY = flipY ? height - 1 - y : y;
    let target = 3 * (transpose ? firstX * height + outputY : outputY * width + firstX);
    let source = y * rowBytes;
    for (let x = 0; x < width; x++) {
      rgb[target] = rgba[source];
      rgb[target + 1] = rgba[source + 1];
      rgb[target + 2] = rgba[source + 2];
      source += 4;
      target += step;
    }
  }
  return rgb;
}
