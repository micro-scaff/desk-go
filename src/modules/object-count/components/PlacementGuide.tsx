/**
 * 无照片时用原生几何图形示范同类物品分开平铺，图示不参与实际计数。
 */
import {
  StyleSheet,
  View
} from "react-native";

import {
  sizes,
  usePalette
} from "../../../theme/countTheme";

const styles = StyleSheet.create({
  frame: {
    aspectRatio: 1.65,
    maxHeight: 268,
    width: "100%",
    borderRadius: sizes.radius,
    alignItems: "center",
    justifyContent: "center"
  },
  tray: {
    width: "70%",
    maxWidth: 310,
    aspectRatio: 1.65,
    justifyContent: "space-between"
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    columnGap: "11%"
  },
  ring: {
    width: "26%",
    aspectRatio: 1,
    borderRadius: 100,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    alignItems: "center",
    justifyContent: "center"
  },
  hole: {
    width: "45%",
    aspectRatio: 1,
    borderRadius: 100,
    borderWidth: 1.5,
    borderTopWidth: 3
  },
  corner: {
    position: "absolute",
    width: 21,
    height: 21
  },
  topLeft: {
    left: 18,
    top: 18,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 6
  },
  topRight: {
    right: 18,
    top: 18,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 6
  },
  bottomLeft: {
    left: 18,
    bottom: 18,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 6
  },
  bottomRight: {
    right: 18,
    bottom: 18,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 6
  }
});

/**
 * 俯视垫圈的内外两条轮廓，用不同色阶区分孔、上表面和侧壁。
 */
function Washer(): React.JSX.Element {
  const colors = usePalette();

  return (
    <View style={[
      styles.ring,
      {
        backgroundColor: colors.metal,
        borderColor: colors.rim
      }
    ]}>
      <View style={[
        styles.hole,
        {
          backgroundColor: colors.stage,
          borderColor: colors.rim
        }
      ]} />
    </View>
  );
}

/**
 * 取景框四角标记安全留白，内侧用两排错位零件显示合理间距。
 */
export function PlacementGuide(): React.JSX.Element {
  const colors = usePalette();

  const corner = [
    styles.corner,
    {
      borderColor: colors.guide
    }
  ];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="摆放示例，同类垫圈平放在纯色背景上，互相留空，四周留边。"
      style={[
        styles.frame,
        {
          backgroundColor: colors.stage
        }
      ]}>
      <View style={[
        corner,
        styles.topLeft
      ]} />

      <View style={[
        corner,
        styles.topRight
      ]} />

      <View style={[
        corner,
        styles.bottomLeft
      ]} />

      <View style={[
        corner,
        styles.bottomRight
      ]} />

      <View style={styles.tray}>
        <View style={styles.row}>
          <Washer />
          <Washer />
          <Washer />
        </View>

        <View style={styles.row}>
          <Washer />
          <Washer />
        </View>
      </View>
    </View>
  );
}
