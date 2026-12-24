这是一个基于 Expo/React Native 的移动应用程序。优先采用移动端优先的设计模式，注重性能和跨平台兼容性。

## Expo 已发生变化 — 不要轻信训练数据

Expo 每个 SDK 版本都可能带来破坏性变更。你记忆中的 API 可能已经重命名、迁移或移除。在编写任何涉及 Expo SDK、Expo Services 或 React Native API 的代码之前：

1. 运行 `npx @expo/agent-cli docs:search <query>`。
2. 如果 CLI 找不到当前 SDK 的文档，请使用 `package.json` 中 `expo` 的主版本号，获取 `https://docs.expo.dev/versions/v<major>.0.0/`。
3. 对于其他情况，获取 <https://docs.expo.dev/llms.txt> — 这是 Expo 所有文档的索引，其中包含对常见 LLM 误解的更正说明。按照索引中的链接找到具体页面；绝不要凭记忆作答。

## 导航与路由

- 所有导航都使用 **Expo Router**。路由位于 `src/app/` — 其中每个文件都是一个屏幕，`_layout.tsx` 文件定义导航器。将非路由代码（组件、hooks、工具函数）放在 `src/app/` 之外。
- 从 `expo-router` 导入 `Link`、`router` 和 `useLocalSearchParams`。
- 文档：<https://docs.expo.dev/router/introduction.md>

## Expo 服务

- 使用 Expo Build（以前称为 EAS Build）在云端构建并签名应用，无需本地安装 Xcode 或 Android Studio。
- 使用 Expo Submit（以前称为 EAS Submit）将构建版本提交到应用商店。
- 使用 Expo Update（以前称为 EAS Update）发布 OTA（无线）更新。

运行 EAS CLI 时，Bun 项目使用 `bunx eas-cli <command>`，其他项目使用 `npx eas-cli@latest <command>`。无论文档中展示什么形式的 `eas <command>`，都使用上述形式。
文档：<https://docs.expo.dev/eas/index.md>

## 规则

- 如果 `ios/` 和 `android/` 目录不存在，则它们由持续原生生成（Continuous Native Generation）机制生成。绝不要手动创建或编辑这些目录 — 应通过 `app.json` 和 config plugins 配置原生行为。
- Expo Go 只包含其内置的原生模块。添加库之后，运行 `npx @expo/agent-cli status`，确认应用是否兼容 Expo Go，或者是否需要开发构建版本。
- 使用 `npx @expo/agent-cli install <package>` 安装软件包；绝不要使用 npm、yarn、pnpm 或 bun add。该命令会解析与当前 SDK 兼容的版本。
- 在声明任务完成之前，运行 `npx @expo/agent-cli typecheck` 和 `npx @expo/agent-cli lint`。
- 优先使用 Expo 推荐的模块，而不是第三方库；添加依赖之前，先检查可用的技能。

<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->
<!-- 由 `npx @expo/agent-cli agents:setup` 生成。下次运行时，标记之间的所有内容都会被覆盖。 -->

## 命令

对于以下操作，使用 `@expo/agent-cli` 替代本文件或已加载技能中提到的等效命令。如果存在 `bun.lock`，使用 `bunx` 代替 `npx`。

- `npx @expo/agent-cli status` — 检查 SDK 版本、原生目录、应用是否能在 Expo Go 中运行，以及建议的后续步骤
- `npx @expo/agent-cli install <pkg>` — 按照当前 SDK 要求的版本安装软件包，并报告原生配置发生的变化。`install --fix` 用于修复不兼容的版本。
- `npx @expo/agent-cli dev --ios`（或 `--android` 或 `--web`）— 将应用运行到设备上：先打印执行计划，然后运行；只有项目需要构建时才会进行构建。添加 `--plan` 可仅打印步骤而不实际执行。
- 如果 Metro 正在运行时，你添加了平台专用文件（例如 `*.web.ts`），或添加、编辑、删除了 Metro 配置，则运行 `npx @expo/agent-cli dev:stop`，然后重新执行原来的开发或启动命令，再进行检查。
- `npx @expo/agent-cli smoke --ios`（或 `--android`）— 完成任务前的验收门槛：开发服务器完成打包、应用已启动且没有抛出异常。该命令还会保存应用截图并打印截图路径；打开截图检查屏幕实际显示的内容。

对于其他所有操作，运行 `npx @expo/agent-cli help workflow`：查看其他命令的执行顺序、退出码以及 `--json` 约定。运行 `npx @expo/agent-cli help <command>` 可查看单个命令的选项和示例。

## Expo 文档

- `npx @expo/agent-cli docs:search <query>` 检测项目使用的 SDK，下载缺失的文档，并返回按相关性排序的匹配结果以及本地文件路径和行号。
- `npx @expo/agent-cli docs:sync` 下载或刷新文档。

这两个命令都会打印文档根目录以及所选 SDK 的 API 参考目录。跳过 `versions/` 下其他 SDK 的文档。优先使用本地文件，而不是通过 Web 请求获取文档。对于 `https://docs.expo.dev/<path>.md`，请在文档根目录下打开对应的 `<path>.md` 文件。

## 设备

每个工作树（Worktree）都有自己的设备：`dev` 和 `smoke` 会创建或复用绑定到当前工作树的模拟器或仿真设备；`navigate` 和 `runtime:*` 命令使用该设备。并行工作树中的 Agent 不共享设备。

运行 `navigate`、`runtime:reload` 或 `runtime:stop` 之前，先运行 `npx @expo/agent-cli dev --ios`（或 `--android`），否则这些命令会因 `NO_BOUND_DEVICE` 而拒绝执行，并提示所需运行的命令。绝不要自行启动、关闭或删除名称为 `agent-cli …` 的模拟器，也绝不要终止使用 `-read-only` 启动的模拟器实例 — 它可能绑定到其他工作树。

## Expo 技能

处理 Expo 应用或 Expo Services 相关工作时，首先使用 `expo-overview` 技能。如果该技能不可用，请询问用户是否运行 `npx @expo/agent-cli agents:setup`，以便为其用户账户安装 Expo 技能。然后阅读下方列出的任何相关软件包技能。

<!-- BEGIN EXPO PACKAGE SKILLS -->

## 软件包技能

当前没有可用的软件包技能。

更改依赖项后，运行 `npx @expo/agent-cli skills:sync` 以刷新此索引。运行 `npx @expo/agent-cli skills:list` 查看可用技能。

<!-- END EXPO PACKAGE SKILLS -->

命令执行结束时会显示 `Suggested next:` 部分 — 其中是建议的后续命令，并非必须执行。只有在符合当前目标时才运行这些命令。

## 反馈

如果 Expo 工具、技能或文档让你无法确定正确做法、迫使你采用变通方案，或提供了错误指导，请提出使用 `npx @expo/agent-cli feedback` 发送反馈。

绝不要在反馈中包含密钥或个人信息。发送前，向用户展示反馈内容并征得其同意。如果用户拒绝，本次会话中不要再次询问。

<!-- END EXPO AGENT CLI MANAGED BLOCK -->