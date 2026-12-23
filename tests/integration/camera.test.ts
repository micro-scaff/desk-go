/**
 * 验证三端相机桥接数据的尺寸、字节顺序和安全边界，不依赖真实拍摄权限。
 */
import {
  TurboModuleRegistry
} from "react-native";

import {
  deviceCamera
} from "../../src/platform/files/camera";

/**
 * 使用真实的 TurboModuleRegistry 查询方式，替换唯一的相机模块。
 */
const camera = {
  capture: jest.fn(),
  readPixels: jest.fn(),
  release: jest.fn(),
  getConstants: jest.fn()
};

const uri = "file:///camera/sample.jpg";

beforeEach(() => {
  jest.spyOn(TurboModuleRegistry, "get").mockReturnValue(camera);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("按 RGB 顺序解码红色和绿色像素，只释放对应引用", async () => {
  camera.capture.mockResolvedValueOnce(uri);
  camera.readPixels.mockResolvedValueOnce({
    width: 2,
    height: 1,
    rgb: "/wAAAP8A"
  });
  expect(await deviceCamera.capture()).toBe(uri);
  expect(TurboModuleRegistry.get).toHaveBeenCalledWith("DeskGoCamera");
  const frame = await deviceCamera.readPixels(uri);

  expect(camera.readPixels).toHaveBeenCalledWith(uri);
  expect(frame.rgb).toEqual(Uint8Array.of(255, 0, 0, 0, 255, 0));
  await deviceCamera.release(uri);
  expect(camera.release).toHaveBeenCalledWith(uri);
});

test.each([
  [
    641,
    1,
    "AAAA"
  ],
  [
    1,
    1.5,
    "AAAAAA"
  ],
  [
    0,
    0,
    ""
  ],
  [
    2,
    1,
    "AAAA"
  ],
  [
    1,
    1,
    "!!!?"
  ]
])("拒绝尺寸或编码异常的缩略图 %i × %i", async (width, height, rgb) => {
  camera.readPixels.mockResolvedValueOnce({
    width,
    height,
    rgb
  });
  await expect(deviceCamera.readPixels(uri)).rejects.toThrow("decode");
});
