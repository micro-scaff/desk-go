# DeskGo

随身办公工具箱。当前按[首期排期](docs/排期.md)实现 **离线拍照计数**。启动后直接进入计数页，点击“拍照计数”，在系统相机确认一张照片后自动显示总数。无需联网、配置密钥或逐个点选。

选用与物品反差大的纯色背景，一次平铺同类物品，彼此留空、四边留白。金属件尽量避开强反光，拍包装箱时注意胶带与台面的色差。无法确定数量时会提示重拍。取消重拍保留原结果，确认新照片或点“结束本次”会清理上次照片和结果。没有相册导入、历史、数据库或上传流程。

**Android arm64 Release 已构建并验签，iOS 和鸿蒙原生构建以及三端真机验收仍待完成。** 已执行的检查、工具链限制及实拍记录见[首期验收](docs/首期验收.md)。[工具迁移清单](docs/工具迁移清单.md)与[技术方案](docs/技术方案.md)保留完整首版规划。

## 运行环境

共享层使用 Node 24.20.0、pnpm 11.25.0、React 19.2.3、React Native 0.86.3、RNOH 0.86.1、TypeScript 5.9.3。以下命令从仓库根目录运行，开发模式先在独立终端运行 `pnpm start`。实拍验收使用内置 JS 的 Release 包，关闭 Metro 并开启飞行模式。

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm bundle:all
```

`pnpm bundle:all` 生成 iOS 与 Android 的 JS 到 `build/metro/`，鸿蒙生成 `harmony/entry/src/main/resources/rawfile/bundle.harmony.js`。这些文件用于校验打包，安装到手机还需对应的原生构建。

### iOS

目标 iOS 15.1 及以上、arm64 手机。需完整 Xcode（RN 要求至少 16.1）、Bundler、CocoaPods 和本机签名配置。用 Xcode 打开 `ios/DeskGo.xcworkspace` 选择开发团队及设备。模拟器不能验收相机。

```sh
bundle config set --local path vendor/bundle
bundle install
(cd ios && bundle exec pod install)
pnpm ios --device
xcodebuild -workspace ios/DeskGo.xcworkspace -scheme DeskGo -configuration Release -destination 'generic/platform=iOS' build
```

只有 Apple 命令行工具时，可运行 `pnpm test:imageio`，在 macOS 上编译并测试共用的照片文件与缩略图代码。

### Android

目标 Android 7.0（API 24）及以上，实拍优先 arm64-v8a。准备 JDK 17、Android SDK 36、Build Tools 36.0.0、NDK 27.1.12297006、CMake 和 adb。工程使用 Gradle Wrapper 9.3.1。

```sh
pnpm android
(cd android && ./gradlew :app:connectedDebugAndroidTest)
(cd android && ./gradlew :app:assembleRelease -PdeskgoLocalSigning=true)
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

`deskgoLocalSigning=true` 仅用于本机验收，使用本机调试签名。默认 Release 产物不带签名，仓库不保存签名文件。

### 鸿蒙

目标 HarmonyOS 5.0.0（API 12）及以上手机，工程目标 SDK 26.0.0。准备 DevEco Studio、对应 SDK、ohpm、Hvigor 和 hdc。首次检出时从模板生成本机配置，已有配置会保留。在 DevEco Studio 打开 `harmony/` 选择本机签名和运行设备。

```sh
cp -n harmony/build-profile.template.json5 harmony/build-profile.json5
pnpm codegen:harmony
(cd harmony && ohpm install --all)
pnpm bundle:harmony
(cd harmony && hvigorw --mode module -p module=entry@default -p buildMode=release assembleHap)
```

调试时在 DevEco Studio 运行 `entry`，设备测试在 `entry/src/ohosTest`。若命令行未配置 `hvigorw`，可使用 DevEco Studio 的 Hvigor 工具窗口执行对应构建任务。

#### VS Code 原生头文件

用 VS Code 打开仓库根目录。完成上面的代码生成和 ohpm 安装后，C/C++ 扩展可通过 `.vscode/c_cpp_properties.json` 解析 RNOH 和应用头文件。ArkUI、N-API 等系统头文件需要鸿蒙 Native SDK，glog 的配置头由 CMake 生成。

在 DevEco Studio 构建一次 `entry`，然后在仓库根目录执行以下命令，找到包含应用源文件的编译数据库。

```sh
find "$PWD/harmony/entry" -name compile_commands.json -exec grep -l 'PackageProvider.cpp' {} +
```

在 VS Code 本机设置中，将 `C_Cpp.default.compileCommands` 指向当前构建模式和目标架构对应的文件。这样扩展可以直接读取鸿蒙编译器、SDK 和生成目录的路径。若仍显示旧诊断，执行 `C/C++: Reset IntelliSense Database` 并重新打开 `PackageProvider.cpp`。

## GitHub Releases 手动发布

[发布工作流](.github/workflows/release.yml) 仅接受 `main` 分支的手动运行。提交、推送标签和创建 Release 都不会触发构建。发布前先将应用工程与工作流合入默认分支。

### 首次配置

在 GitHub 仓库的 Settings → Environments 创建 `release`，限制到 `main`，建议启用人工审批。签名机仅供受信任的发布工作流使用，限制运行器组的访问范围。不要把签名文件、密码或本机配置提交到仓库。

| 平台    | 构建机                                 | 所需配置                                                                                                                                                                                                                                                                                                    |
| ------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Android | GitHub 托管的 Ubuntu 24.04             | 在 `release` 的 Secrets 中设置 `ANDROID_KEYSTORE_BASE64`、`ANDROID_STORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`。第一项为正式 keystore 的单行 Base64，后续升级沿用同一签名。                                                                                                                |
| iOS     | 默认 GitHub 托管的 macOS 15            | 默认生成未签名 IPA。需要签名时，在仓库级 Variables 设置 `IOS_TEAM_ID`，改用带 `deskgo-ios` 标签的自托管 macOS。安装 Xcode、Ruby 和 Bundler，为 `com.deskgo.app` 配置可非交互使用的证书、私钥和描述文件。运行器环境变量 `DESKGO_IOS_EXPORT_OPTIONS` 指向已验证的 ExportOptions.plist 绝对路径。              |
| 鸿蒙    | 带 `deskgo-harmony` 标签的自托管 macOS | 安装上文的鸿蒙工具链和 Java，确保运行器能调用 `ohpm`、`hvigorw` 和 `java`。默认生成未签名 HAP。需要签名时，运行器环境变量 `DESKGO_HARMONY_PROFILE` 指向根据模板配置了 default 正式签名的完整 build-profile.json5，`DESKGO_HAP_SIGN_TOOL` 指向 hap-sign-tool.jar。文件和签名材料使用工作目录之外的绝对路径。 |

文件名包含 `unsigned` 的 IPA 和 HAP 需要自行签名后安装。已配置签名时，签名失败会停止发布。两项自托管任务可以使用同一台带两个标签的 Mac，按顺序执行。先在运行器账号下确认签名及导出成功。IPA 和 HAP 的可安装设备取决于签名和分发方式，发布附件不会解除平台限制。发布前应确认描述文件适合向仓库读者分发。

### 发起与重试

1. 更新 `package.json` 的 `version`，使用高于已发布版本的三段数字，例如 `0.1.1`。三端使用同一版本，构建号为工作流运行编号加一。已有其他分发渠道时，先核对该编号高于旧包的构建号。
2. 进入 Actions → 🚀 DeskGo → Run workflow，选择 `main`，可填写多行更新说明。共享检查通过后构建三端，签名或附件检查失败会阻止公开。
3. 在 Releases 检查 APK、IPA、HAP 和 `SHA256SUMS.txt`。下载到同一目录后可执行 `shasum -a 256 -c SHA256SUMS.txt`。标签使用 `build-运行编号-提交前八位`，只有仍对应 main 最新提交时才标为 Latest。
4. 上传中断后在原运行中选择 Re-run jobs，复用同一提交和版本的草稿。临时产物保留两天，过期后重新运行全部任务。若改用新运行，先检查旧的同版本草稿，避免重复发行。
