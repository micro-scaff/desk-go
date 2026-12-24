# 鸿蒙开发规范（RNOH）

本规范适用于 `apps/harmony/` 及其与共享代码的集成。三端启动步骤见 [项目 README](../../README.md)，鸿蒙目录说明见 [鸿蒙工程 README](../../apps/harmony/README.md)。

## 工程边界

- `apps/harmony/` 是独立的 RNOH 应用；`apps/harmony/harmony/` 是 DevEco Studio 原生工程。
- Expo 端使用 `src/app/` 管理路由，跨端页面放在 `src/screens/`。鸿蒙入口是 `apps/harmony/index.ts`。
- 鸿蒙使用独立的 `package.json`、锁文件和 `node_modules`。不要将其依赖提升到根目录或混用两套 React / RN。
- RN、React、RNOH 和 RNOH CLI 的版本以鸿蒙 `package.json` 为准，升级前核对版本匹配关系和第三方库适配情况。
- 共享代码不得直接依赖未适配的 Expo 原生模块；平台能力通过独立实现接入。
- 新增共享目录时，同步维护鸿蒙 Metro 的 `watchFolders` 和 TypeScript 的 `include`。

## 代码约定

- 使用 TypeScript。入口使用 `.ts`，Node ESM 脚本使用 `.mts`，CommonJS 配置使用 `.cts`。
- 使用 Node.js 24.3 或以上版本；页面、配置和工具脚本统一纳入 `apps/harmony/tsconfig.json` 检查。
- 文件职责和实现说明写在 README，不在代码中添加说明性注释；保留上游版权声明。
- `node-compat.cts` 用于兼容 RNOH CLI 的 `Dirent.path` 调用，不直接修改 `node_modules`。
- ArkTS 和 C++ 保持平台要求的文件格式，使用 DevEco 工具链检查。

## 运行与构建

在仓库根目录使用以下两个鸿蒙命令，不额外添加 setup、doctor 等命令入口：

```bash
npm run harmony
npm run build:harmony
```

- 开发命令自动准备依赖和本机配置、检查类型与设备连接、启动 Metro，并编译运行应用。
- 构建命令自动生成生产 JS bundle、同步 ohpm 依赖，并调用 Hvigor 构建 Release HAP。
- 首次可先执行开发命令以准备依赖和本机配置。随后在 DevEco Studio 中通过 Open 打开 `apps/harmony/harmony/` 工程目录，等待同步，启动模拟器或连接真机后重新运行开发命令。
- 鸿蒙 Metro 固定使用 8082；Expo 通常使用 8081。RNOH CLI 负责设备端口转发，原生构建插件不重复转发。
- DevEco 使用默认安装路径时自动检测 SDK；自定义路径通过 `DEVECO_SDK_HOME` 指向 `Contents/sdk`。
- 构建脚本使用 DevEco 自带 JBR，或已有的 `JAVA_HOME`；Hvigor 禁用守护进程以使用当前环境，并启用构建脚本类型检查。

## 原生配置与产物

- `build-profile.template.json5` 是可提交模板；本机 `build-profile.json5` 缺失时自动复制，禁止覆盖已有签名配置。
- 签名在 DevEco Signing Configs 中配置，不提交证书、密码或本机路径。
- `oh_modules/`、`build/`、`.cxx/` 和代码生成结果不提交；原生依赖由 ohpm 管理，提交对应锁文件。
- 缺失的包注册文件、桥接头文件和 `autolinking.cmake` 应通过同步和构建生成，不手写占位文件或关闭诊断。
- C++ 编辑器配置使用实际生成的 `compile_commands.json`，不要用宿主 macOS 的默认头文件路径替代鸿蒙编译参数。
- JS bundle 输出到 `entry/src/main/resources/rawfile/bundle.harmony.js`。修改入口或输出名时，同时更新 Hvigor 配置和 ArkTS 加载路径。
- HAP 输出到 `apps/harmony/harmony/entry/build/default/outputs/default/`。未配置签名时生成未签名包。

## 验证要求

- 修改鸿蒙代码后运行鸿蒙 TypeScript 检查、仓库类型检查和 lint；修改原生或构建配置后执行 `npm run build:harmony`。
- 修改共享页面后回归 iOS / Android，确认 Expo 与鸿蒙的依赖解析互不影响。
- 设备验收包括页面显示、修改后刷新和离线 bundle 启动。未连接设备时如实说明，不能将构建通过视为设备验证通过。
- 区分应用错误、上游库警告与环境缺项，不通过忽略错误或强制覆盖不兼容依赖来获得通过结果。
