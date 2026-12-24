# DeskGo

基于 Expo / React Native 的跨端应用，支持 iOS、Android 和使用 RNOH 的鸿蒙端。

## 目录结构

```text
desk-go/
├── src/
│   ├── app/                    # Expo 路由和导航
│   └── screens/                # 各端共享页面
├── apps/harmony/               # 独立的 RNOH 应用
│   ├── scripts/                # 鸿蒙开发与构建脚本
│   └── harmony/                # DevEco Studio 原生工程
├── assets/                     # 图片、图标等静态资源
├── docs/agents/                # 开发规范和平台约定
├── .vscode/                    # 编辑器配置
├── AGENTS.md                   # 开发规范入口
├── app.json                    # Expo 应用配置
└── package.json                # Expo 依赖和三端命令
```

## 环境准备

使用 Node.js 24.3 或以上版本，在仓库根目录安装依赖：

```bash
npx @expo/agent-cli install
```

## 启动 iOS

安装 Xcode 和所需的 iOS Simulator runtime，然后在仓库根目录执行：

```bash
npm run ios
```

## 启动 Android

安装 Android Studio，在 Device Manager 中启动 Android 模拟器，然后执行：

```bash
npm run android
```

## 启动鸿蒙

1. 安装 DevEco Studio 和对应的 HarmonyOS SDK。
2. 在仓库根目录执行，首次会自动准备鸿蒙依赖和本机配置：

   ```bash
   npm run harmony
   ```

3. 在 DevEco Studio 中选择 **Open**，打开 [apps/harmony/harmony/](apps/harmony/harmony/) 工程目录，其中包含 `build-profile.json5`。
4. 等待工程同步完成，在 Device Manager 中启动鸿蒙模拟器，或连接真机。真机安装前在 Signing Configs 中配置签名。

如果第 2 步提示“未连接鸿蒙设备”，完成第 3、4 步后重新运行 `npm run harmony`。命令会启动 8082 Metro，并编译运行应用。保持终端打开，按 Ctrl+C 停止。

构建鸿蒙 Release HAP：

```bash
npm run build:harmony
```

产物位于 `apps/harmony/harmony/entry/build/default/outputs/default/`；配置签名后可生成签名包。
