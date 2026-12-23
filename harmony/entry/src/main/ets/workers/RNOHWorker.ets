/**
 * Copyright (c) 2025 Huawei Technologies Co., Ltd.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * 工作线程只注册自动链接的通用包，避免在没有 UIAbility 的环境加载相机和页面组件。
 * 按 RNOH 模板直接引用工作线程入口，避免根导出引入 UI 线程专有模块。
 */
import { setupRNOHWorker } from '@rnoh/react-native-openharmony/src/main/ets/setupRNOHWorker';
import { createRNOHPackages } from '../RNOHPackagesFactory';

setupRNOHWorker({
  /**
   * 每个工作线程实例分别创建可在后台使用的依赖。
   */
  createWorkerRNInstanceConfig: () => {
    return { thirdPartyPackagesFactory: createRNOHPackages }
  }
});

