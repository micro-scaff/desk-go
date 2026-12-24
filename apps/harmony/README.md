# 鸿蒙工程（RNOH）

本目录是独立的鸿蒙应用，与 Expo 端共享根目录的 `src/screens/` 页面。

## 目录结构

```text
apps/harmony/
├── index.ts                    # 鸿蒙 RN 入口
├── scripts/                    # 开发、构建和 Node 兼容处理
├── harmony/                    # DevEco Studio 原生工程
│   ├── AppScope/               # 应用名称、版本和图标
│   ├── entry/src/main/
│   │   ├── ets/                # ArkTS 入口及 RN 容器
│   │   ├── cpp/                # RNOH 原生接入
│   │   └── resources/          # 原生资源与生成的 JS bundle
│   ├── entry/src/ohosTest/      # 原生测试
│   └── hvigor/                 # 鸿蒙构建工具配置
├── package.json                # 独立依赖和 dev/build 命令
├── tsconfig.json               # 页面、配置和脚本的类型检查
├── metro.config.cts            # 鸿蒙打包及共享源码解析
├── babel.config.cts            # RN 源码转换
└── react-native.config.ts      # RN CLI 配置
```

## 启动与构建

安装 Node.js 24.3 或以上版本、DevEco Studio 和对应 SDK。在仓库根目录运行，首次会自动准备依赖与本机配置：

```bash
npm run harmony
```

在 DevEco Studio 的 Open 中选择 **本目录下的 `harmony/` 工程目录**，即仓库中的 `apps/harmony/harmony/`。等待同步完成，在 Device Manager 中启动模拟器或连接真机。

若首次命令提示“未连接鸿蒙设备”，完成上述操作后重新运行。开发命令会检查设备、启动 8082 Metro 并编译运行应用，按 Ctrl+C 停止。

构建 Release HAP：

```bash
npm run build:harmony
```

产物位于 `harmony/entry/build/default/outputs/default/`。真机安装和签名包需要先在 DevEco Signing Configs 中配置签名。

## 构建警告

原生依赖直接引用 `node_modules/@react-native-oh/react-native-harmony/react_native_openharmony.har`，不修改依赖源码或维护补丁。

本工程将编译选项与链接选项分开配置，保留栈保护和链接加固；关闭未使用的 gflags 探测，以及与当前源码不匹配的预采集 PGO 数据。常规编译优化继续保留。

RNOH 内部的资源重复、ArkTS 兼容性、弃用 API 和 C++ 源码警告交由后续兼容版本升级处理。未配置签名时生成未签名包，首次安装前停止不存在的应用可能打印提示。这些输出不通过全局关闭警告来隐藏。

开发规范见 [鸿蒙开发规范](../../docs/agents/harmony.md)，其他平台的启动方式见 [项目 README](../../README.md)。
