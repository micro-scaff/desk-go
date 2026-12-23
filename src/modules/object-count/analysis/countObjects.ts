/**
 * 在一张已校正方向的 RGB888 缩略图上统计独立物体，不保存像素或跨次累加。
 */
import {
  segment
} from "./foreground";

/**
 * 从留空的外框四连通扩散，只标记与外界相连的背景。
 * 垫圈孔内的背景和反光小岛因此合并到同一零件，不会产生额外计数。
 */
function traceBackground(
    contrast: Uint8Array,
    cutoff: number,
    offsets: number[],
    queue: Int32Array
): Uint8Array {
  const labels = new Uint8Array(contrast.length);

  labels[0] = 1;
  queue[0] = 0;
  let end = 1;

  for (let start = 0; start < end; start++) {
    const p = queue[start];

    for (let i = 0; i < 4; i++) {
      const q = p + offsets[i];

      /**
       * 行尾与下行首都在已知空白外框上，可以连通。图外下标读出 undefined，
       * 不满足未访问的 0 标记，队列最多占用一帧大小。
       */
      if (labels[q] === 0 && contrast[q] < cutoff) {
        labels[q] = 1;
        queue[end++] = q;
      }
    }
  }

  return labels;
}

/**
 * 仅接受原生端下采样后的行优先 RGB 图像。连通区域过小、出框、
 * 轮廓不清或完全没有可信物体时返回 null，交由界面提示重拍。
 */
export function countObjects(width: number, height: number, rgb: Uint8Array): number | null {
  if (
    !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
    Math.min(width, height) < 16 || Math.max(width, height) > 640 ||
    rgb.length !== width * height * 3
  ) {
    return null;
  }

  const {
    contrast, cutoff
  } = segment(width, height, rgb);

  const offsets = [
    -1,
    1,
    -width,
    width,
    -width - 1,
    -width + 1,
    width - 1,
    width + 1
  ];

  const queue = new Int32Array(contrast.length);

  const labels = traceBackground(contrast, cutoff, offsets, queue);

  const minimum = Math.max(24, Math.ceil(contrast.length * 0.0006));

  const regions = [];

  let largest = 0;

  for (let seed = 0; seed < labels.length; seed++) {
    if (labels[seed] !== 0) {
      continue;
    }

    /**
     * 复用背景队列，改走八连通，避免把斜边断开。每个像素最多入队一次。
     */
    labels[seed] = 2;
    queue[0] = seed;
    let area = 1;

    let clipped = false;

    let edges = 0;

    let sharp = 0;

    for (let start = 0; start < area; start++) {
      const p = queue[start];

      const x = p % width;

      if (p < width * 2 || p >= (height - 2) * width || x <= 1 || x >= width - 2) {
        clipped = true;
      }

      for (let i = 0; i < 8; i++) {
        const q = p + offsets[i];

        if (labels[q] === 0) {
          labels[q] = 2;
          queue[area++] = q;
        } else if (i < 4 && labels[q] === 1) {

          /**
           * 沿外轮廓测量单位像素色差跃变，按当前分割阈值归一化，
           * 避免用画面内部的纹理或背景噪声替代边缘清晰度。
           */
          edges++;

          sharp += contrast[p] - contrast[q] >= cutoff * 0.4 ? 1 : 0;
        }
      }
    }

    if (area >= minimum) {
      largest = Math.max(largest, area);
      regions.push({
        area,
        uncertain: clipped || sharp < edges * 0.2
      });
    }
  }

  /**
   * 只拍一类物品时，远小于主体的碎屑按噪声处理。
   * 其余区域只要有一个不确定就不报部分总数。
   */
  let count = 0;

  for (const region of regions) {
    if (region.area * 30 < largest) {
      continue;
    }

    if (region.uncertain) {
      return null;
    }

    count++;
  }

  return count || null;
}
