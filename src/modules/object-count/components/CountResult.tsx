/**
 * 只展示当前照片及对应数量。计数失败时保留照片并明确提示重拍。
 */
import {
  useEffect,
  useState
} from "react";
import {
  AccessibilityInfo,
  Image,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  sizes,
  usePalette
} from "../../../theme/countTheme";
import type {
  IPhoto
} from "../hooks/useCountSession";

const retry = "无法确定数量，请将物品分开放好后重新拍照";

const styles = StyleSheet.create({
  group: {
    gap: sizes.gap
  },
  summary: {
    alignItems: "center"
  },
  caption: {
    fontSize: sizes.body,
    fontWeight: "500"
  },
  quantity: {
    fontSize: sizes.quantity,
    fontWeight: "700",
    fontVariant: [
      "tabular-nums"
    ],
    textAlign: "center"
  },
  unit: {
    fontSize: 24,
    fontWeight: "600"
  },
  status: {
    fontSize: sizes.button,
    lineHeight: 28,
    textAlign: "center",
    fontWeight: "600"
  },
  preview: {
    width: "100%",
    aspectRatio: 1.04,
    maxHeight: 400,
    borderRadius: sizes.radius
  }
});

/**
 * 按照片地址重新挂载预览。只播报一次确定的结果，不抢走焦点。
 */
export function CountResult({
  photo
}: {photo: IPhoto}): React.JSX.Element {
  const colors = usePalette();

  const [
    missing,
    setMissing
  ] = useState(false);

  const {
    count, uri
  } = photo;

  const success = typeof count === "number";

  const message = success ? `本次数量，${count} 个` : retry;

  useEffect(() => {
    if (count !== undefined) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [
    count,
    message
  ]);

  return (
    <View style={styles.group}>
      {success ? (
        <View
          accessible
          accessibilityLabel={message}
          style={styles.summary}>
          <Text style={[
            styles.caption,
            {
              color: colors.muted
            }
          ]}>
            本次数量
          </Text>

          <Text style={[
            styles.quantity,
            {
              color: colors.accent
            }
          ]}>
            {count}
            <Text style={styles.unit}> 个</Text>
          </Text>
        </View>
      ) : (
        <Text
          accessibilityState={{
            busy: count === undefined
          }}
          style={[
            styles.status,
            {
              color: count === null ? colors.danger : colors.accent
            }
          ]}>
          {count === null ? retry : "正在本机计数…"}
        </Text>
      )}

      {missing ? (
        <Text
          accessibilityRole="alert"
          style={[
            styles.status,
            {
              color: colors.danger
            }
          ]}>
          照片预览不可用，请重新拍照。
        </Text>
      ) : (
        <Image
          accessible
          accessibilityLabel="本次拍摄的完整照片"
          source={{
            uri
          }}
          resizeMode="contain"
          onError={() => {
            return setMissing(true);
          }}
          style={[
            styles.preview,
            {
              backgroundColor: colors.photo
            }
          ]} />
      )}
    </View>
  );
}
