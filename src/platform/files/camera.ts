/**
 * 三端相机契约与原生适配，文件所有权始终留在创建它的应用私有目录。
 */
import {
  TurboModuleRegistry
} from "react-native";
import type {
  TurboModule
} from "react-native";

import {
  toByteArray
} from "base64-js";

import {
  isObject
} from "../../shared/vendor/mtKit";

/**
 * 方向已校正的缩略图，行之间没有填充，长边最多 640 像素。
 */
interface IFrame<T> {

  /**
   * 实际解码像素宽度。
   */
  width: number;

  /**
   * 实际解码像素高度。
   */
  height: number;

  /**
   * 桥接层传 Base64，分析层只接收按行排列的 RGB888 字节。
   */
  rgb: T;
}

/**
 * 相机确认后才返回照片。取消由 null 表示，拒绝权限和设备故障抛错。
 */
export interface ICamera<T = Uint8Array> {

  /**
   * 每次成功拍摄都分配不同的临时文件。
   */
  capture(): Promise<string | null>;

  /**
   * 仅读取应用当前拥有的照片。
   */
  readPixels(uri: string): Promise<IFrame<T>>;

  /**
   * 按唯一引用幂等删除，禁止根据外部路径清理。
   */
  release(uri: string): Promise<void>;
}

/**
 * 延迟获取系统能力，缺少模块时页面仍可提供明确的错误提示。
 */
function nativeCamera(): ICamera<string> {
  const camera = TurboModuleRegistry.get<ICamera<string> & TurboModule>("DeskGoCamera");

  if (!camera) {
    throw new Error("unavailable");
  }

  return camera;
}

/**
 * 仅读取约定的错误码，不向界面或日志透传文件路径、系统异常。
 */
export function cameraFailure(error: unknown): string {
  const code = isObject(error) ? error.code ?? error.message : error;

  switch (code) {
    case "permission": {
      return "未获得相机权限，请在系统设置中允许使用相机后重试。";
    }
    case "unavailable": {
      return "相机暂时不可用，请检查设备后重试。";
    }
    case "storage": {
      return "无法保存临时照片，请检查可用空间后重试。";
    }
    default: {
      return "拍照未完成，请重试。";
    }
  }
}

/**
 * 解码前检查尺寸和载荷长度，避免损坏的桥接数据触发大块内存分配。
 */
export const deviceCamera: ICamera = {
  capture() {
    return nativeCamera().capture();
  },
  async readPixels(uri) {
    const {
      width, height, rgb
    } = await nativeCamera().readPixels(uri);

    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      Math.min(width, height) < 1 || Math.max(width, height) > 640 ||
      typeof rgb !== "string" || rgb.length !== width * height * 4 || (/[^a-zA-Z0-9+/]/u).test(rgb)) {
      throw new Error("decode");
    }

    return {
      width,
      height,
      rgb: toByteArray(rgb)
    };
  },
  release(uri) {
    return nativeCamera().release(uri);
  }
};
