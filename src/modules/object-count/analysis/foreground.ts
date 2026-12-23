/**
 * 从四角估计纯色台面的光照变化，生成用于分割和清晰度检查的色差图。
 */

/**
 * 在小块内对每个通道取中位数，避免单个反光点或暗点扭曲整幅背景。
 */
function corner(rgb: Uint8Array, width: number, start: number, size: number): Uint8Array {
  const color = new Uint8Array(3);

  const samples = new Uint8Array(size * size);

  for (let channel = 0; channel < 3; channel++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        samples[y * size + x] = rgb[(start + y * width + x) * 3 + channel];
      }
    }

    samples.sort();
    color[channel] = samples[Math.floor(samples.length / 2)];
  }

  return color;
}

/**
 * 按行插值背景色。取三通道差值的最大值，使亮度相近的彩色物品仍可分离。
 */
function backgroundDistance(width: number, height: number, rgb: Uint8Array): Uint8Array {
  const size = Math.max(2, Math.round(Math.min(width, height) * 0.025));

  const bottom = (height - size) * width;

  const topLeft = corner(rgb, width, 0, size);

  const topRight = corner(rgb, width, width - size, size);

  const bottomLeft = corner(rgb, width, bottom, size);

  const bottomRight = corner(rgb, width, bottom + width - size, size);

  const distance = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);

    for (let channel = 0; channel < 3; channel++) {
      const left = topLeft[channel] * (1 - v) + bottomLeft[channel] * v;

      const right = topRight[channel] * (1 - v) + bottomRight[channel] * v;

      const step = (right - left) / (width - 1);

      for (let p = y * width, x = 0; x < width; x++, p++) {
        const delta = Math.abs(rgb[p * 3 + channel] - (left + step * x));

        distance[p] = Math.max(distance[p], delta);
      }
    }
  }

  return distance;
}

/**
 * 去除色差最大的 0.05% 像素，避免高光决定整幅图的阈值。
 * 用剩余峰值的三分之一保留垫圈较亮的部分，35 级下限抑制轻微阴影和压缩噪声。
 */
function threshold(histogram: Uint32Array, total: number): number {
  let tail = 0;

  for (let value = 255; value >= 0; value--) {
    tail += histogram[value];

    if (tail > total * 0.0005) {
      return Math.max(35, Math.round(value / 3));
    }
  }

  return 35;
}

/**
 * 连通域分析所需的背景分割结果。
 */
interface ISegmentation {

  /**
   * 每像素相对背景的色差，按与原图一致的顺序存放。
   */
  contrast: Uint8Array;

  /**
   * 色差达到此值时划为前景。
   */
  cutoff: number;
}

/**
 * 用 3 × 3 均值压低孤立噪点，不抬高原来较小的色差，以保留相邻物品间的背景缝隙。
 * 外圈留空，连通域接近此圈时由计数器判为出框。
 */
export function segment(width: number, height: number, rgb: Uint8Array): ISegmentation {
  const raw = backgroundDistance(width, height, rgb);

  const contrast = new Uint8Array(raw.length);

  const histogram = new Uint32Array(256);

  for (let y = 1; y < height - 1; y++) {
    for (let p = y * width + 1, x = 1; x < width - 1; x++, p++) {
      const above = p - width;

      const below = p + width;

      const sum =
        raw[above - 1] + raw[above] + raw[above + 1] +
        raw[p - 1] + raw[p] + raw[p + 1] +
        raw[below - 1] + raw[below] + raw[below + 1];

      contrast[p] = Math.min(raw[p], Math.round(sum / 9));
      histogram[contrast[p]]++;
    }
  }

  return {
    contrast,
    cutoff: threshold(histogram, (width - 2) * (height - 2))
  };
}
