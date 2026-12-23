/**
 * RN 组件交互测试，覆盖空态、系统拍照、结果播报、重拍和退出。
 */
import {
  act
} from "react";
import {
  AccessibilityInfo,
  useColorScheme,
  Dimensions,
  Image,
  StyleSheet
} from "react-native";
import {
  create
} from "react-test-renderer";
import type {
  ReactTestInstance,
  ReactTestRenderer
} from "react-test-renderer";

import {
  CountScreen
} from "../../src/modules/object-count";
import type {
  ICamera
} from "../../src/platform/files/camera";
import {
  dark,
  light,
  sizes
} from "../../src/theme/countTheme";

/**
 * 将颜色转换为相对亮度，用实际主题变量计算前景与背景对比度。
 */
function luminance(color: string): number {
  const values = [
    1,
    3,
    5
  ].map(index => {
    const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}

test.each([
  light,
  dark
])("主题 $page 的文本和快门对比度符合要求", theme => {
  for (const [
    text,
    background
  ] of [
      [
        theme.ink,
        theme.page
      ],
      [
        theme.muted,
        theme.page
      ],
      [
        theme.accent,
        theme.page
      ],
      [
        theme.danger,
        theme.page
      ],
      [
        theme.onAction,
        theme.action
      ],
      [
        theme.onAction,
        theme.pressed
      ]
    ]) {
    const a = luminance(text);

    const b = luminance(background);

    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
  }

  expect(sizes.touch).toBeGreaterThanOrEqual(48);
  expect(sizes.action).toBeGreaterThanOrEqual(48);
});

test("入口只有拍照操作，无法确定数量时不报零，确认新图后只显示新数量", async () => {
  const camera: jest.Mocked<ICamera> = {
    capture: jest.fn(),
    readPixels: jest.fn(),
    release: jest.fn()
  };

  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {
    return undefined;
  });

  let screen!: ReactTestRenderer;

  /**
   * 查找对外暴露操作的节点，不依赖 RN 内部的 memo 包装层。
   */
  function buttons(): ReactTestInstance[] {
    return screen.root.findAllByProps({
      accessibilityRole: "button"
    }, {
      deep: false
    });
  }

  /**
   * 从读屏操作对应的按钮触发点击。
   */
  async function press(label: string): Promise<void> {
    const button = buttons().find(item => {
      return item.props.accessibilityLabel === label;
    });

    expect(button).toBeDefined();
    await act(async () => {
      await button?.props.onPress();
    });
  }

  try {
    await act(() => {
      screen = create(<CountScreen camera={camera} />);
    });
    expect(camera.capture).not.toHaveBeenCalled();
    expect(buttons()).toHaveLength(1);
    expect(screen.root.findAllByType(Image)).toHaveLength(0);
    const rgb = new Uint8Array(48 * 48 * 3);

    camera.capture.mockResolvedValueOnce("file:///blank.jpg");
    camera.readPixels.mockResolvedValueOnce({
      width: 48,
      height: 48,
      rgb
    });
    await press("拍照计数");
    expect(announce).toHaveBeenLastCalledWith("无法确定数量，请将物品分开放好后重新拍照");

    for (let y = 12; y < 36; y++) {
      rgb.fill(255, (48 * y + 12) * 3, (48 * y + 36) * 3);
    }

    camera.capture.mockResolvedValueOnce("file:///box.jpg");
    camera.readPixels.mockResolvedValueOnce({
      width: 48,
      height: 48,
      rgb
    });
    await press("重新拍照");
    expect(announce).toHaveBeenLastCalledWith("本次数量，1 个");
    expect(screen.root.findByType(Image).props.source.uri).toBe("file:///box.jpg");
    expect(camera.release).toHaveBeenCalledWith("file:///blank.jpg");
    await press("结束本次");
    expect(camera.release).toHaveBeenLastCalledWith("file:///box.jpg");
    expect(screen.root.findAllByType(Image)).toHaveLength(0);
    expect(buttons()).toHaveLength(1);
  } finally {
    await act(() => {
      return screen.unmount();
    });
    announce.mockRestore();
  }
});

test.each([
  [
    375,
    667,
    1,
    "light"
  ],
  [
    667,
    375,
    2,
    "dark"
  ],
  [
    430,
    932,
    3,
    "dark"
  ],
  [
    768,
    1024,
    2,
    "light"
  ],
  [
    1024,
    768,
    1,
    "dark"
  ]
] as const)("模拟 %i × %i、字体倍率 %i、%s 外观时仍可操作快门", async (width, height, fontScale, scheme) => {
  const previous = {
    window: Dimensions.get("window"),
    screen: Dimensions.get("screen")
  };

  const appearance = jest.mocked(useColorScheme).mockReturnValue(scheme);

  const camera: jest.Mocked<ICamera> = {
    capture: jest.fn(),
    readPixels: jest.fn(),
    release: jest.fn()
  };

  let cancel!: () => void;

  camera.capture.mockReturnValueOnce(new Promise<null>(resolve => {
    cancel = () => {
      resolve(null);
    };
  }));
  let screen!: ReactTestRenderer;

  /**
   * 检查组件向原生视图传递的语义和样式，不假定模拟器能测得实际几何尺寸。
   */
  function shutter(): ReactTestInstance {
    return screen.root.findAllByProps({
      accessibilityLabel: "拍照计数"
    }, {
      deep: false
    })[0];
  }

  try {
    Dimensions.set({
      window: {
        width,
        height,
        fontScale,
        scale: 2
      }
    });
    await act(() => {
      screen = create(<CountScreen camera={camera} />);
    });
    const background = (scheme === "dark" ? dark : light).page;

    const padding = width < 600 ? sizes.gutter : sizes.wideGutter;

    const [
      scroll
    ] = screen.root.findAllByProps({
      contentInsetAdjustmentBehavior: "always"
    }, {
      deep: false
    });

    expect(StyleSheet.flatten(scroll.props.style).backgroundColor).toBe(background);
    expect(screen.root.findAll(item => {
      return StyleSheet.flatten(item.props.style)?.paddingHorizontal === padding;
    }).length).toBeGreaterThan(0);
    expect(shutter().props.disabled).toBe(false);
    await act(() => {
      void shutter().props.onPress();
    });
    expect(shutter().props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true
    });
    await act(async () => {
      cancel();
      await Promise.resolve();
    });
    expect(shutter().props.disabled).toBe(false);
    expect(camera.readPixels).not.toHaveBeenCalled();
  } finally {
    await act(() => {
      screen.unmount();
    });
    Dimensions.set(previous);
    appearance.mockReturnValue("light");
  }
});
