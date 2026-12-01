# translate-extension（文龙翻译）

一个面向 Chromium 内核浏览器（Chrome / Edge）的翻译扩展，Manifest V3 架构。按 `Alt+Z` 进入审查元素模式，点击页面元素后翻译该元素；按 `Alt+Shift+Z` 一键翻译整页正文。项目结构与本仓库其它扩展一致：根目录构建脚本 + `src/` 源码与静态资源。

## 功能

- **审查元素翻译**：按 `Alt+Z` 进入审查模式，鼠标悬停高亮 DOM 元素，点击后在该元素旁弹出译文面板；再按一次 `Alt+Z` 或按 `Esc` 取消。审查期间顶部仅显示 `Alt+Z 取消`，无其他提示。
- **整页翻译**：按 `Alt+Shift+Z`，或点击划词面板底部的「整页翻译」按钮，翻译页面正文；译文显示在原文下方，再按一次取消。页面顶部仅显示 `Alt+Shift+Z 取消`，无其他状态提示。
  - 普通段落：译文以块级文本插在原文下方，独占一行。
  - 按钮 / 链接：译文直接替换原文文字，关闭时还原。
  - 输入框 / 文本域的 `placeholder` 一并翻译。
  - 找不到译文或翻译失败时保留原文，不会清空内容。
- **目标语言**：16 种（简体中文、英语、日语、韩语、法语、德语、西班牙语、俄语、葡萄牙语、意大利语、泰语、越南语、阿拉伯语、印尼语、马来语、印地语），源语言自动检测。
- **设置项**：Popup 提供快捷开关（Alt+Z 审查元素翻译启用、目标语言、译文颜色），Options 页提供完整说明与「反馈交流」入口（关注作者 B 站空间）。
- **站点黑名单**：邮箱、网银、电商、Notion/Figma 等内置域名不自动触发整页翻译，审查元素快捷键仍可用。

## 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Alt+Z` | 进入审查元素模式，点击元素后翻译；再按一次取消 |
| `Alt+Shift+Z` | 整页翻译 / 隐藏译文（恢复原文） |

快捷键可在 `edge://extensions/shortcuts`（Chrome 为 `chrome://extensions/shortcuts`）中重新绑定。

## 安装

### 从源码构建

```bash
npm install
npm run build      # 构建到 dist/
npm run pack       # 递增版本 + 构建 + 生成 releases/translate-extension.zip
```

`npm run pack` 会先执行 `scripts/bump-version.mjs` 自动递增 patch 版本，同步更新 `package.json` 与 `src/manifest.json`，再构建并打包。产物固定为 `releases/translate-extension.zip`（每次覆盖），同时生成可「加载已解压的扩展程序」的目录 `releases/translate-extension/`。打包脚本手写 zip 并强制正斜杠路径，规避 Edge 图标加载失败问题。

### 加载到浏览器

1. 在 `edge://extensions` / `chrome://extensions` 打开「开发人员模式」。
2. 选择「加载已解压的扩展程序」，选中 `dist/` 或 `releases/translate-extension/` 目录；或将 `releases/translate-extension.zip` 拖入扩展页面。
3. 到 `edge://extensions/shortcuts` 确认 `Alt+Z` 和 `Alt+Shift+Z` 已绑定。

## 翻译接口

- **主通道**：`suapi.net` 免费接口，无需密钥，自动检测源语言，支持批量请求。
- **兜底通道**：主通道失败时改用 `MyMemory`，按 500 字符智能分段重试。在设置中填写邮箱可把匿名额度从 5000 提升到 50000 字符/天。
- 请求失败时拆半重试，8 秒超时；会话内缓存译文，刷新页面即清空。

## 隐私说明

- 划词与整页翻译的文本会发送到上述两个第三方接口。
- 不保存翻译历史，不做本地持久化缓存；译文只在当前页面会话内复用。
- 权限仅申请 `storage`，不申请主机权限，无远程代码。

## 目录结构

```
build.mjs        # 统一构建入口（内部按目标调用 Vite）
pack.mjs         # 打包：生成 releases/translate-extension.zip 与解压目录
scripts/
  bump-version.mjs # 版本号 patch +1
sync-edge.mjs    # 可选：构建产物同步到本机 Edge 加载目录
vite.config.mjs  # Vite 多入口配置
src/
  manifest.json  # 扩展清单
  icons/         # 图标（含 dark/）
  popup.html / options.html  # 页面入口
  background/    # Service worker：消息路由、翻译请求、快捷键分发
  content/       # 选区面板、整页翻译 DOM 注入与还原
  options/       # 设置页（React）
  popup/         # 工具栏弹窗（React）
  shared/        # 常量、存储、共享样式
  _locales/      # 语言包（仅源码，不进 dist）
```

## 已知限制

- 仅适配 Chromium 内核浏览器，Manifest V3。
- 免费接口按 IP 计算额度，稳定性取决于第三方服务。
- 整页翻译会改变页面布局（译文占文档流空间），复杂 flex/grid 站点可能出现排版差异。
- 输入框 / iframe / PDF / Canvas / 代码块不翻译。
