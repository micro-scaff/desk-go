/**
 * 本地计数页的语义色与排版尺度，系统字体随用户的无障碍设置缩放。
 */
import {
  useColorScheme
} from "react-native";

/**
 * 在浅色台面上用深青色突出数量与快门，图示使用单独的前景与边线。
 */
export const light = {
  page: "#F7FAF9",
  ink: "#112F30",
  muted: "#476265",
  accent: "#006B61",
  action: "#006B61",
  pressed: "#00534C",
  onAction: "#FFFFFF",
  danger: "#A63822",
  stage: "#DDF3ED",
  guide: "#58958D",
  metal: "#FBFFFE",
  rim: "#69AFA4",
  photo: "#E2EBE9"
};

/**
 * 深色外观独立配对明暗关系，保持照片本身的颜色。
 */
export const dark: typeof light = {
  page: "#0D1D20",
  ink: "#F0FAF8",
  muted: "#AAC5C3",
  accent: "#7CE1CC",
  action: "#7CE1CC",
  pressed: "#59CDB9",
  onAction: "#082927",
  danger: "#FFAB91",
  stage: "#163A3A",
  guide: "#70A8A0",
  metal: "#B4E7DE",
  rim: "#427F79",
  photo: "#081315"
};

/**
 * 主要操作的最小高度同时满足三端的触控要求。
 */
export const sizes = {
  small: 14,
  body: 16,
  button: 18,
  heading: 32,
  quantity: 64,
  touch: 48,
  action: 60,
  radius: 20,
  gap: 16,
  gutter: 24,
  wideGutter: 40,
  maxWidth: 600
};

/**
 * 未上报系统主题时回退浅色。
 */
export function usePalette(): typeof light {
  return useColorScheme() === "dark" ? dark : light;
}
