/**
 * 首期只有本地拍照计数，直接装配相机并展示工具页。
 */
import {
  CountScreen
} from "./src/modules/object-count";
import {
  deviceCamera
} from "./src/platform/files/camera";

/**
 * 应用启动不读取照片、不请求权限。
 */
export default function App(): React.JSX.Element {
  return <CountScreen camera={deviceCamera} />;
}
