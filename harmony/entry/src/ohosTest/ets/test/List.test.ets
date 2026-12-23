/**
 * 验证相机在不同 EXIF 方向、非正方形图片和带行填充时生成一致的 RGB 帧。
 */
import { describe, expect, it, TestType } from '@ohos/hypium';
import { exifOrientation, uprightRgb } from '../../../main/ets/camera/orientation';

/**
 * 构造 3 × 2 的 RGBA 图片，行尾预留 4 个非像素字节。
 */
function sourceFrame(): ArrayBuffer {
  return new Uint8Array([
    1, 10, 20, 255, 2, 10, 20, 255, 3, 10, 20, 255, 0, 0, 0, 0,
    4, 10, 20, 255, 5, 10, 20, 255, 6, 10, 20, 255, 0, 0, 0, 0
  ]).buffer;
}

/**
 * 逐像素比对旋转后的编号与颜色顺序。
 */
function checkPixels(): void {
  const expected = ['123456', '321654', '654321', '456123', '142536', '415263', '635241', '362514'];
  for (let i = 0; i < expected.length; i++) {
    const rgb = uprightRgb(sourceFrame(), 3, 2, 16, i + 1);
    expect(rgb.length).assertEqual(18);
    for (let p = 0; p < 6; p++) {
      expect(rgb[p * 3]).assertEqual(Number(expected[i][p]));
      expect(rgb[p * 3 + 1]).assertEqual(10);
      expect(rgb[p * 3 + 2]).assertEqual(20);
    }
  }
}

/**
 * 验证描述、数字和缺省 EXIF 值。
 */
function checkOrientation(): void {
  expect(exifOrientation('Right-top')).assertEqual(6);
  expect(exifOrientation('7')).assertEqual(7);
  expect(exifOrientation('')).assertEqual(1);
  expect(exifOrientation('unknown')).assertEqual(1);
}

/**
 * 供鸿蒙设备测试运行器加载。
 */
export default function testsuite(): void {
  describe('DeskGoCamera', () => {
    it('uprightRgb', TestType.FUNCTION, checkPixels);
    it('exifOrientation', TestType.FUNCTION, checkOrientation);
  });
}
