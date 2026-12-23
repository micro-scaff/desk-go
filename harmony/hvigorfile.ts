/**
 * 发布构建沿用 RNOH 的 JS 打包任务，与入口加载的 bundle.harmony.js 保持一致。
 */
import { appTasks } from '@ohos/hvigor-ohos-plugin';
import { createRNOHProjectPlugin } from '@rnoh/hvigor-plugin';

export default {
  system: appTasks,
  plugins: [createRNOHProjectPlugin({ bundler: { dev: false, jsEngine: 'any' } })]
};
