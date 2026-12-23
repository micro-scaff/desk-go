/**
 * 管理单图的短生命周期。原生相机是否打开和照片是否计数中相互独立。
 */
import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  useIsUnmounted
} from "../../../shared/vendor/mtKit";
import {
  cameraFailure
} from "../../../platform/files/camera";
import type {
  ICamera
} from "../../../platform/files/camera";
import {
  countObjects
} from "../analysis/countObjects";

/**
 * 无图使用 null。只有识别成功才存在正整数，不用 0 表示失败。
 */
export interface IPhoto {

  /**
   * 当前唯一的预览地址，同时用来检查迟到的任务。
   */
  uri: string;

  /**
   * undefined 表示仍在计算，null 表示无法确定。
   */
  count: number | null | undefined;
}

/**
 * 删除由原生端限制在专用目录内，系统暂时拒绝删除时由退出和下次启动兜底。
 */
async function discard(camera: ICamera, uri: string): Promise<void> {
  try {
    await camera.release(uri);
  } catch {

    /**
     * 不将清理异常混作新照片的计数失败，也不记录敏感路径。
     */
  }
}

/**
 * 页面只需要本次拍照的展示状态和操作，文件读写由 Hook 管理。
 */
interface ISession {

  /**
   * 本次照片与分析结果。
   */
  photo: IPhoto | null;

  /**
   * 相机尚未返回，禁止重复打开。
   */
  opening: boolean;

  /**
   * 取消或拍摄异常时显示的脱敏提示。
   */
  notice: string;

  /**
   * 拍一张新照片，确认后自动开始计数。
   */
  capture(): Promise<void>;

  /**
   * 结束当前会话，丢弃待返回的拍摄结果。
   */
  finish(): void;
}

/**
 * 只在确认新照片时交换文件引用。取消或拒绝授权不能中断先前照片的计数。
 */
export function useCountSession(camera: ICamera): ISession {
  const [
    photo,
    setPhoto
  ] = useState<IPhoto | null>(null);

  const [
    opening,
    setOpening
  ] = useState(false);

  const [
    notice,
    setNotice
  ] = useState("");

  const isUnmounted = useIsUnmounted();

  /**
   * 通过引用相等判断拍摄请求是否过期。只有结束或销毁会话才更换标记。
   */
  const sessionRef = useRef({});

  const activeRef = useRef<string | null>(null);

  const capturingRef = useRef(false);

  useEffect(() => {
    return () => {
      sessionRef.current = {};
      const uri = activeRef.current;

      activeRef.current = null;

      if (uri) {
        void discard(camera, uri);
      }
    };
  }, [
    camera
  ]);

  /**
   * 清空当前任务后，异步返回的旧像素不再参与计算。
   */
  function finish(): void {
    sessionRef.current = {};
    const uri = activeRef.current;

    activeRef.current = null;
    setPhoto(null);
    setNotice("");

    if (uri) {
      void discard(camera, uri);
    }
  }

  /**
   * 先发布预览状态，再在后台解码。只对仍处于当前会话的缩略图执行分析。
   */
  async function analyze(uri: string): Promise<void> {
    let count = null;

    try {
      const frame = await camera.readPixels(uri);

      if (activeRef.current !== uri || isUnmounted()) {
        return;
      }

      count = countObjects(frame.width, frame.height, frame.rgb);
    } catch {

      /**
       * 文件失效或解码异常同样需要重新拍摄。
       */
    }

    if (activeRef.current === uri && !isUnmounted()) {
      setPhoto({
        uri,
        count
      });
    }
  }

  /**
   * 同步加锁防止双击拉起两个系统相机。离页后才收到的照片也必须归还。
   */
  async function capture(): Promise<void> {
    if (capturingRef.current || isUnmounted()) {
      return;
    }

    const session = sessionRef.current;

    capturingRef.current = true;
    setOpening(true);
    setNotice("");

    try {
      const uri = await camera.capture();

      if (!uri) {
        if (session === sessionRef.current && !isUnmounted()) {
          setNotice(activeRef.current ? "已取消重拍，保留上次照片。" : "已取消拍照。");
        }

        return;
      }

      if (session !== sessionRef.current || isUnmounted()) {
        void discard(camera, uri);

        return;
      }

      const previous = activeRef.current;

      activeRef.current = uri;
      setPhoto({
        uri,
        count: undefined
      });

      if (previous) {
        void discard(camera, previous);
      }

      void analyze(uri);
    } catch (error) {
      if (session === sessionRef.current && !isUnmounted()) {
        setNotice(cameraFailure(error));
      }
    } finally {
      capturingRef.current = false;

      if (!isUnmounted()) {
        setOpening(false);
      }
    }
  }

  return {
    photo,
    opening,
    notice,
    capture,
    finish
  };
}
