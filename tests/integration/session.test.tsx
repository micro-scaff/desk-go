/**
 * 用可控相机驱动真实的单图会话和连通域计数，逐步推进拍照与解码回调。
 */
import React, {
  act,
  StrictMode,
  useEffect
} from "react";
import {
  create
} from "react-test-renderer";
import type {
  ReactTestRenderer
} from "react-test-renderer";

import type {
  ICamera
} from "../../src/platform/files/camera";
import {
  useCountSession
} from "../../src/modules/object-count/hooks/useCountSession";

/**
 * 只观察 Hook 公开状态，避免依赖内部的任务和引用结构。
 */
type TSession = ReturnType<typeof useCountSession>;

/**
 * 测试样本遵循与原生解码器一致的像素格式。
 */
type TFrame = Awaited<ReturnType<ICamera["readPixels"]>>;

const report = jest.fn<undefined, [TSession]>();

const camera: jest.Mocked<ICamera> = {
  capture: jest.fn(),
  readPixels: jest.fn(),
  release: jest.fn()
};

/**
 * 在提交完成后发布状态，严格模式会重放初次挂载的 Effect。
 */
function Probe(): null {
  const session = useCountSession(camera);

  useEffect(() => {
    report(session);
  }, [
    session
  ]);

  return null;
}

/**
 * 读取最近一次 React 提交后的页面状态。
 */
function current(): TSession {
  return report.mock.calls[report.mock.calls.length - 1][0];
}

/**
 * 生成黑底上的独立方块，零个方块用于验证空白画面。
 */
function sample(count: number): TFrame {
  const width = 120;

  const height = 48;

  const rgb = new Uint8Array(width * height * 3);

  for (let i = 0; i < count; i++) {
    for (let y = 16; y < 32; y++) {
      const start = (width * y + 6 + i * 22) * 3;

      rgb.fill(236, start, start + 48);
    }
  }

  return {
    width,
    height,
    rgb
  };
}

/**
 * 可手动交付的相机结果，便于验证不同异步完成顺序。
 */
interface IPending<T> {

  /**
   * 交给相机的挂起操作。
   */
  promise: Promise<T>;

  /**
   * 在 React 测试事务内让结果生效。
   */
  deliver(): Promise<void>;
}

/**
 * 由用例决定何时交付系统相机或解码器的结果，不依赖计时器。
 */
function pending<T>(result: T): IPending<T> {
  let send!: () => void;

  const promise = new Promise<T>(resolve => {
    send = () => {
      return resolve(result);
    };
  });

  return {
    promise,
    async deliver() {
      await act(async () => {
        send();
        await promise;
      });
    }
  };
}

describe("单图计数会话", () => {
  let renderer: ReactTestRenderer;

  beforeEach(async () => {
    camera.capture.mockReset().mockResolvedValue("first");
    camera.readPixels.mockReset().mockResolvedValue(sample(5));
    camera.release.mockReset().mockResolvedValue(undefined);
    report.mockClear();
    await act(() => {
      renderer = create(<StrictMode>
        <Probe />
      </StrictMode>);
    });
  });

  afterEach(async () => {
    await act(() => {
      return renderer.unmount();
    });
  });

  test("严格模式重放不触发拍照，确认重拍后由 5 变为 3，退出只释放当前照片", async () => {
    expect(report).toHaveBeenCalledTimes(2);
    expect(camera.capture).not.toHaveBeenCalled();
    await act(current().capture);
    expect(current().photo).toEqual({
      uri: "first",
      count: 5
    });
    camera.capture.mockResolvedValueOnce("second");
    camera.readPixels.mockResolvedValueOnce(sample(3));
    await act(current().capture);
    expect(current().photo).toEqual({
      uri: "second",
      count: 3
    });
    expect(camera.release).toHaveBeenCalledTimes(1);
    expect(camera.release).toHaveBeenCalledWith("first");
    await act(() => {
      return renderer.unmount();
    });
    expect(camera.release).toHaveBeenCalledTimes(2);
    expect(camera.release).toHaveBeenLastCalledWith("second");
  });

  test("首次取消和拒绝权限均不解码，重新授权后仍可拍照", async () => {
    camera.capture.mockResolvedValueOnce(null).mockRejectedValueOnce({
      code: "permission"
    });
    await act(current().capture);
    expect(current().notice).toContain("取消拍照");
    await act(current().capture);
    expect(current().notice).toContain("权限");
    expect(current().photo).toBeNull();
    expect(camera.readPixels).not.toHaveBeenCalled();
    expect(camera.release).not.toHaveBeenCalled();
    await act(current().capture);
    expect(current().notice).toBe("");
    expect(current().photo?.count).toBe(5);
  });

  test("取消重拍和拒绝权限都保留原图、数量及文件", async () => {
    await act(current().capture);
    const previous = current().photo;

    camera.capture.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("permission"));
    await act(current().capture);
    expect(current().notice).toContain("取消重拍");
    expect(current().photo).toEqual(previous);
    await act(current().capture);
    expect(current().notice).toContain("权限");
    expect(current().photo).toEqual(previous);
    expect(camera.release).not.toHaveBeenCalled();
    expect(camera.readPixels).toHaveBeenCalledTimes(1);
  });

  test("重拍时临时空间不足，保留上次数量且不将原始异常路径显示给用户", async () => {
    await act(current().capture);
    camera.capture.mockRejectedValueOnce({
      code: "storage",
      message: "/private/photo"
    });
    await act(current().capture);
    expect(current().notice).toContain("空间");
    expect(current().notice).not.toContain("/private");
    expect(current().photo?.count).toBe(5);
    expect(current().opening).toBe(false);
    expect(camera.release).not.toHaveBeenCalled();
    expect(camera.readPixels).toHaveBeenCalledTimes(1);
  });

  test("相机未返回时连续点击，只产生一次拍摄和计数", async () => {
    const shot = pending("single");

    camera.capture.mockReturnValueOnce(shot.promise);
    await act(() => {
      void current().capture();
      void current().capture();
    });
    expect(current().opening).toBe(true);
    expect(camera.capture).toHaveBeenCalledTimes(1);
    await shot.deliver();
    expect(current().opening).toBe(false);
    expect(camera.readPixels).toHaveBeenCalledTimes(1);
    expect(camera.readPixels).toHaveBeenCalledWith("single");
    expect(current().photo?.count).toBe(5);
  });

  test("旧图解码迟到不能覆盖新图的数量", async () => {
    const old = pending(sample(5));

    camera.readPixels.mockReturnValueOnce(old.promise).mockResolvedValueOnce(sample(3));
    await act(current().capture);
    expect(current().photo).toStrictEqual({
      uri: "first",
      count: undefined
    });
    camera.capture.mockResolvedValueOnce("second");
    await act(current().capture);
    expect(camera.release).toHaveBeenCalledWith("first");
    await old.deliver();
    expect(current().photo).toEqual({
      uri: "second",
      count: 3
    });
  });

  test("解码中取消重拍，当前图仍可完成计数", async () => {
    const old = pending(sample(5));

    camera.readPixels.mockReturnValueOnce(old.promise);
    await act(current().capture);
    camera.capture.mockResolvedValueOnce(null);
    await act(current().capture);
    await old.deliver();
    expect(current().photo).toEqual({
      uri: "first",
      count: 5
    });
    expect(camera.release).not.toHaveBeenCalled();
  });

  test("解码中结束本次使用，迟到结果不恢复照片，重复结束只清理一次", async () => {
    const old = pending(sample(5));

    camera.readPixels.mockReturnValueOnce(old.promise);
    await act(current().capture);
    await act(current().finish);
    await act(current().finish);
    await old.deliver();
    expect(current().photo).toBeNull();
    expect(current().notice).toBe("");
    expect(camera.release).toHaveBeenCalledTimes(1);
    expect(camera.release).toHaveBeenCalledWith("first");
  });

  test("离页后拍摄才完成，直接释放临时照片", async () => {
    const shot = pending("late");

    camera.capture.mockReturnValueOnce(shot.promise);
    await act(() => {
      void current().capture();
    });
    await act(() => {
      return renderer.unmount();
    });
    await shot.deliver();
    expect(camera.readPixels).not.toHaveBeenCalled();
    expect(camera.release).toHaveBeenCalledTimes(1);
    expect(camera.release).toHaveBeenCalledWith("late");
  });

  test("解码未完成就离页，及时释放文件且不再发布结果", async () => {
    const old = pending(sample(5));

    camera.readPixels.mockReturnValueOnce(old.promise);
    await act(current().capture);
    const beforeExit = report.mock.calls.length;

    await act(() => {
      renderer.unmount();
    });
    expect(camera.release).toHaveBeenCalledWith("first");
    await old.deliver();
    expect(report).toHaveBeenCalledTimes(beforeExit);
    expect(camera.release).toHaveBeenCalledTimes(1);
  });

  test("结束会话后才确认的照片也应释放，不能重新显示结果", async () => {
    const shot = pending("late");

    camera.capture.mockReturnValueOnce(shot.promise);
    await act(() => {
      void current().capture();
    });
    await act(current().finish);
    await shot.deliver();
    expect(current().photo).toBeNull();
    expect(current().opening).toBe(false);
    expect(camera.readPixels).not.toHaveBeenCalled();
    expect(camera.release).toHaveBeenCalledWith("late");
  });

  test("空白或解码失败保留本次预览供重拍，不显示零，也不泄露路径", async () => {
    camera.readPixels.mockResolvedValueOnce(sample(0)).mockRejectedValueOnce(new Error("/private/photo"));
    await act(current().capture);
    expect(current().photo).toEqual({
      uri: "first",
      count: null
    });
    camera.capture.mockResolvedValueOnce("second");
    camera.release.mockRejectedValueOnce(new Error("/private/first"));
    await act(current().capture);
    expect(current().photo).toEqual({
      uri: "second",
      count: null
    });
    expect(current().notice).not.toContain("/private");
    camera.capture.mockResolvedValueOnce("third");
    await act(current().capture);
    expect(current().photo).toEqual({
      uri: "third",
      count: 5
    });
  });
});
