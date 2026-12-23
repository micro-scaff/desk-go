/**
 * 应用唯一入口。空态说明摆放方法，确认照片后原位切换为本次结果。
 */
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from "react-native";

import type {
  ICamera
} from "../../../platform/files/camera";
import {
  dark,
  sizes,
  usePalette
} from "../../../theme/countTheme";
import {
  CountResult
} from "../components/CountResult";
import {
  PlacementGuide
} from "../components/PlacementGuide";
import {
  Shutter
} from "../components/Shutter";
import {
  useCountSession
} from "../hooks/useCountSession";

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1
  },
  page: {
    flexGrow: 1,
    width: "100%",
    maxWidth: sizes.maxWidth,
    alignSelf: "center",
    paddingTop: 8,
    paddingBottom: sizes.gutter,
    gap: sizes.gutter
  },
  header: {
    minHeight: sizes.touch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8
  },
  brand: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.6,
    flexShrink: 1
  },
  secondary: {
    fontSize: sizes.body,
    fontWeight: "600"
  },
  finish: {
    minHeight: sizes.touch,
    minWidth: sizes.touch,
    maxWidth: "100%",
    justifyContent: "center"
  },
  faded: {
    opacity: 0.5
  },
  local: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  dot: {
    height: 8,
    width: 8,
    borderRadius: 4
  },
  small: {
    fontSize: sizes.small,
    lineHeight: 22,
    textAlign: "center"
  },
  instructions: {
    gap: sizes.gap
  },
  heading: {
    fontSize: sizes.heading,
    fontWeight: "700"
  },
  intro: {
    fontSize: sizes.body,
    lineHeight: 25,
    marginTop: -8
  },
  tip: {
    fontSize: sizes.body,
    lineHeight: 26
  },
  notice: {
    fontSize: sizes.body,
    lineHeight: 24,
    textAlign: "center"
  },
  controls: {
    gap: 12,
    marginTop: "auto"
  }
});

/**
 * iOS 交由滚动容器处理安全区，Android 和鸿蒙由原生宿主避让系统栏。
 * 仅在确认不同照片或结束时重置滚动位置，取消拍摄保留原有阅读位置。
 */
export function CountScreen({
  camera
}: {camera: ICamera}): React.JSX.Element {
  const colors = usePalette();

  const {
    width
  } = useWindowDimensions();

  const {
    photo, opening, notice, capture, finish
  } = useCountSession(camera);

  const ink = {
    color: colors.ink
  };

  const muted = {
    color: colors.muted
  };

  return (
    <ScrollView
      key={photo?.uri ?? "empty"}
      style={{
        backgroundColor: colors.page
      }}
      contentInsetAdjustmentBehavior="always"
      contentContainerStyle={styles.scroll}>
      <StatusBar barStyle={colors === dark ? "light-content" : "dark-content"} />

      <View style={[
        styles.page,
        {
          paddingHorizontal: width >= 600 ? sizes.wideGutter : sizes.gutter
        }
      ]}>
        <View style={styles.header}>
          <Text style={[
            styles.brand,
            ink
          ]}>
            DeskGo
          </Text>

          {photo ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="结束本次"
              accessibilityHint="清除本次照片与结果"
              disabled={opening}
              accessibilityState={{
                disabled: opening
              }}
              onPress={finish}
              style={({
                pressed
              }) => {
                return [
                  styles.finish,
                  (pressed || opening) && styles.faded
                ];
              }}>
              <Text style={[
                styles.secondary,
                {
                  color: colors.accent
                }
              ]}>
                结束本次
              </Text>
            </Pressable>
          ) : (
            <View style={styles.local}>
              <View style={[
                styles.dot,
                {
                  backgroundColor: colors.accent
                }
              ]} />

              <Text style={[
                styles.small,
                {
                  color: colors.accent
                }
              ]}>
                离线可用
              </Text>
            </View>
          )}
        </View>

        {photo ? (
          <CountResult photo={photo} />
        ) : (
          <View style={styles.instructions}>
            <Text
              accessibilityRole="header"
              style={[
                styles.heading,
                ink
              ]}>
              拍照计数
            </Text>

            <Text style={[
              styles.intro,
              muted
            ]}>
              拍一张照片，自动数出零件或包装箱的数量。
            </Text>

            <PlacementGuide />

            <Text style={[
              styles.tip,
              ink
            ]}>
              用与物品反差大的纯色背景，避开强反光。一次只拍一类，平铺留空，完整入镜。
            </Text>
          </View>
        )}

        <View style={styles.controls}>
          {notice ? (
            <Text
              accessibilityRole="alert"
              style={[
                styles.notice,
                ink
              ]}>
              {notice}
            </Text>
          ) : null}

          <Shutter
            opening={opening}
            retake={!!photo}
            onPress={capture} />

          <Text style={[
            styles.small,
            muted
          ]}>
            照片仅供本次计数，替换或退出时清除
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
