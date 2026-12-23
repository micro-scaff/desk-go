/**
 * 生成应用侧 RNOH 桥接代码，不向已安装的 HAR 目录写入文件。
 */
import { hapTasks } from '@ohos/hvigor-ohos-plugin';
import { createRNOHModulePlugin } from '@rnoh/hvigor-plugin';

export default {
  system: hapTasks,
  plugins: [
    createRNOHModulePlugin({
      codegen: {
        etsOutputPath: './entry/src/main/ets/codegen'
      }
    })
  ]
};
