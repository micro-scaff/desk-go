/**
 * 让测试经过与应用相同的 RN 转换及 mt-kit 移动端入口。
 */
module.exports = {
  preset: "@react-native/jest-preset",
  roots: [
    "<rootDir>/tests"
  ],
  transform: {
    "^.+\\.mjs$": "babel-jest"
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|@mt-kit)/)"
  ]
};
