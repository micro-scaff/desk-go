/**
 * 保留 RN 默认解析规则，鸿蒙平台启用 RNOH 组件及资源解析。
 */
const {
  getDefaultConfig, mergeConfig
} = require("@react-native/metro-config");
const {
  createHarmonyMetroConfig
} = require("@react-native-oh/react-native-harmony/metro.config");

const defaults = getDefaultConfig(__dirname);
const harmony = createHarmonyMetroConfig({
  reactNativeHarmonyPackageName: "@react-native-oh/react-native-harmony"
});

/**
 * 保留两个模板的排除项。Metro 会合并正则，额外排除原生依赖时必须沿用相同的标志。
 */
module.exports = mergeConfig(defaults, harmony, {
  resolver: {
    blockList: [
      defaults.resolver.blockList,
      ...harmony.resolver.blockList,
      new RegExp(String.raw`[/\\](?:oh_modules|Pods|\.agents)[/\\]`, defaults.resolver.blockList.flags)
    ]
  }
});
