/**
 * 用可复现的合成 RGB 图覆盖离线计数。样本无需相机、网络和照片文件。
 */
import {
  countObjects
} from "../../src/modules/object-count/analysis/countObjects";

const width = 320;

const height = 240;

/**
 * 由场景给出灰度或三个颜色通道，排列与手机缩略图相同。
 */
function frame(pixel: (x: number, y: number) => number | number[]): Uint8Array {
  const rgb = new Uint8Array(width * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = pixel(x, y);

      const offset = (y * width + x) * 3;

      if (typeof value === "number") {
        rgb.fill(value, offset, offset + 3);
      } else {
        rgb.set(value, offset);
      }
    }
  }

  return rgb;
}

/**
 * 在渐变照明下按四列平铺垫圈，并加入固定位置的传感器噪点及碎屑。
 */
function washers(total: number): Uint8Array {
  return frame((x, y) => {
    const index = Math.floor(y / 80) * 4 + Math.floor(x / 80);

    const distance = Math.hypot((x % 80) - 40, (y % 80) - 40);

    const ring = index < total && distance >= 15 && distance <= 27;

    const speck = (x * 97 + y * 53) % 293 === 0 || (x < 7 && x > 3 && y < 8 && y > 4);

    return ring || speck ? 30 : 168 + x / 6 + y / 9;
  });
}

test.each([
  1,
  5,
  12
])("平铺 %i 个垫圈，孔洞和零星噪点不增加数量", total => {
  expect(countObjects(width, height, washers(total))).toBe(total);
});

test("金属表面的明暗变化和浅阴影不把同一垫圈拆成两块", () => {
  const rgb = frame((x, y) => {
    const dx = (x % 80) - 40;

    const dy = (y % 80) - 40;

    const ring = Math.abs(Math.hypot(dx, dy) - 22) < 6;

    const shadow = Math.abs(Math.hypot(dx - 4, dy - 5) - 22) < 8;

    const metal = 110 + 50 * Math.sin(2 * Math.atan2(dy, dx));

    return ring ? metal : 240 - (shadow ? 46 : 0);
  });

  expect(countObjects(width, height, rgb)).toBe(12);
});

test("深色台面上三个带封箱胶带的包装箱，重复执行互不累积且输入不变", () => {
  const rgb = frame((x, y) => {
    const u = (x - 10) % 100;

    if (u < 10 || u > 90 || y < 70 || y > 170) {
      return [
        14,
        25,
        30
      ];
    }

    return Math.abs(u - 50) < 6 ? [
      255,
      248,
      220
    ] : [
      187,
      133,
      94
    ];
  });

  const original = new Uint8Array(rgb);

  expect(countObjects(width, height, washers(5))).toBe(5);
  expect(countObjects(width, height, rgb)).toBe(3);
  expect(countObjects(width, height, rgb)).toBe(3);
  expect(rgb.every((value, i) => {
    return value === original[i];
  })).toBe(true);
});

test("孔内还有反光小岛时也只统计外轮廓", () => {
  const rgb = frame((x, y) => {
    const radius = Math.hypot(x - 160, y - 120);

    return radius < 16 || (radius >= 44 && radius < 68) ? 30 : 219;
  });

  expect(countObjects(width, height, rgb)).toBe(1);
});

test("缩略图上仍可见的窄背景缝隙不会因降噪而消失", () => {
  const rgb = frame((x, y) => {
    return x >= 60 && x < 260 && x !== 160 && y >= 60 && y < 180 ? 240 : 0;
  });

  expect(countObjects(width, height, rgb)).toBe(2);
});

test("长边 640 的竖图按实际行宽读取，主体旁的小碎屑不单计", () => {
  const rgb = new Uint8Array(width * 640 * 3);

  for (let y = 0; y < 640; y++) {
    const row = y * width;

    if (y % 200 >= 60 && y % 200 < 172) {
      rgb.fill(244, (row + 104) * 3, (row + 216) * 3);
    }

    if (y >= 200 && y < 214) {
      rgb.fill(244, (row + 20) * 3, (row + 34) * 3);
    }
  }

  expect(countObjects(width, 640, rgb)).toBe(3);
});

test("亮度相近但色相不同的物体也可分离", () => {
  const rgb = frame((x, y) => {
    return (Math.hypot(x - 160, y - 120) < 44 ? [
      216,
      70,
      70
    ] : [
      70,
      113,
      70
    ]);
  });

  expect(countObjects(width, height, rgb)).toBe(1);
});

test("空白画面、光照渐变与低对比度均不返回数量", () => {
  expect(countObjects(width, height, new Uint8Array(width * height * 3))).toBeNull();
  expect(countObjects(width, height, washers(0))).toBeNull();
  const faint = frame((x, y) => {
    return Math.hypot(x - 90, y - 70) < 30 ? 129 : 108;
  });

  expect(countObjects(width, height, faint)).toBeNull();
});

test("严重失焦导致边缘平缓时提示重拍", () => {
  const rgb = frame((x, y) => {
    const distance = Math.hypot(x - 160, y - 120);

    return Math.min(235, Math.max(25, (distance - 22) * 7));
  });

  expect(countObjects(width, height, rgb)).toBeNull();
});

test("同时出现清晰物体和出框物体时不显示部分总数", () => {
  const rgb = frame((x, y) => {
    const inside = Math.hypot(x - 170, y - 120) <= 44 || Math.hypot(x - 9, y - 110) <= 40;

    return inside ? [
      52,
      32,
      20
    ] : [
      229,
      229,
      229
    ];
  });

  expect(countObjects(width, height, rgb)).toBeNull();
});

test("长度、尺寸或像素格式不符时终止分析", () => {
  const rgb = washers(1);

  expect(countObjects(width, height, rgb.subarray(0, - 1))).toBeNull();
  expect(countObjects(width / 2, height + 0.5, rgb)).toBeNull();
  expect(countObjects(0, 0, new Uint8Array())).toBeNull();
  expect(countObjects(641, 128, new Uint8Array(641 * 128 * 3))).toBeNull();
});
