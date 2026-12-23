/**
 * 快门按钮只响应明确的用户操作，相机未返回时给出文字和禁用反馈。
 */
import {
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  sizes,
  usePalette
} from "../../../theme/countTheme";

const styles = StyleSheet.create({
  button: {
    minHeight: sizes.action,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: sizes.gap,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12
  },
  disabled: {
    opacity: 0.5
  },
  label: {
    fontSize: sizes.button,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center"
  },
  camera: {
    width: 24,
    height: 18,
    borderRadius: 5,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 3
  },
  top: {
    position: "absolute",
    width: 12,
    height: 5,
    top: -6,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderWidth: 2,
    borderBottomWidth: 0
  },
  lens: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2
  }
});

/**
 * 当前打开状态、是否已有照片和用户触发的拍摄动作。
 */
interface IShutterProps {

  /**
   * 等待相机权限或系统拍摄结果。
   */
  opening: boolean;

  /**
   * 已有照片时按钮说明将重新拍摄。
   */
  retake: boolean;

  /**
   * 打开原生相机。
   */
  onPress(): void;
}

/**
 * 使用原生描边绘制相机轮廓，文字提供读屏名称。
 */
export function Shutter({
  opening, retake, onPress
}: IShutterProps): React.JSX.Element {
  const colors = usePalette();

  const label = retake ? "重新拍照" : "拍照计数";

  const stroke = {
    borderColor: colors.onAction
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        busy: opening,
        disabled: opening
      }}
      disabled={opening}
      onPress={onPress}
      style={({
        pressed
      }) => {
        return [
          styles.button,
          {
            backgroundColor: pressed ? colors.pressed : colors.action
          },
          opening && styles.disabled
        ];
      }}>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.camera,
          stroke
        ]}>
        <View style={[
          styles.top,
          stroke
        ]} />

        <View style={[
          styles.lens,
          stroke
        ]} />
      </View>

      <Text style={[
        styles.label,
        {
          color: colors.onAction
        }
      ]}>
        {opening ? "正在打开相机…" : label}
      </Text>
    </Pressable>
  );
}
