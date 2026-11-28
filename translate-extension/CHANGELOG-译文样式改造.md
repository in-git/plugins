# 极简翻译 · 译文呈现与交互改造说明

> **变更日期**：2026-11-28
> **当前版本**：0.1.7
> **涉及模块**：整页翻译（`src/content/page-translate.js`）、译文弹窗（`Panel.jsx` / `panel.css`）、选区触发（`src/content/index.jsx`）、全局样式（`shared/ui.css` / `popup.css` / `options.css`）、打包链路（根目录 `build.mjs` / `pack.mjs` / `bump-version.mjs`）
>
> **项目结构对齐**：项目目录由「极简翻译」改为 `translate-extension`（package name 同步），目录布局、构建脚本命名与打包产物路径均与仓库其它扩展统一；manifest 与图标、HTML 入口从 `public/` 与根目录移入 `src/`，构建脚本从 `scripts/` 提升到根目录。扩展显示名仍为「极简翻译」。

---

## 0. 反馈交流模块（v0.1.7）

- 设置面板新增「反馈交流」卡片，含「关注B站」入口，点击新窗口打开作者 B 站空间 `https://space.bilibili.com/3706965849016893`（与仓库其它扩展的反馈链接一致）。
- 改动文件：`src/options/App.jsx`、`src/options/options.css`。

---

## 1. 变更概述

本次改造围绕「译文如何呈现、如何触发、如何打包」展开，最终方案如下：

| 维度 | 改造前 | 最终状态 |
|---|---|---|
| 选区翻译触发 | 选中文字即自动弹出 | 选中后按 `Alt+T` 才弹出，再按一次关闭 |
| 整页译文插入 | 悬浮层（`position:absolute`），遮挡后续内容 | 文档流内插入，占空间、不遮挡 |
| 普通段落译文 | 悬浮 / 竖排 | 原文正下方独占一行，字号跟随原文 |
| 按钮 / 链接译文 | 悬浮，密集区互相压盖 | 直接替换原文文字，关闭时还原 |
| placeholder | 不翻译 | 一并翻译，关闭时还原 |
| 译文颜色 | `color: inherit`，不响应设置 | 跟随设置项，默认 `#5A77ED` |
| 前置标记 | 左侧 2px 竖线 → 14×3px 小圆角矩形 | 已移除，纯文本呈现 |
| 找不到译文 | 按钮原文被清空 | 一律保留原文（v0.1.4 修复） |
| 卡片圆角 | 16/22px 等多种裸值混用 | 统一令牌体系，卡片统一 24px |
| 主色 | 设置页残留蓝色 `#2f6bff` | 全项目统一紫色 `#7c5cfc` |
| 打包 | PowerShell `Compress-Archive`（反斜杠路径，Edge 报图标加载失败） | Python zipfile 正斜杠路径 + 自动版本递增 |

---

## 2. 决策演进

改造过程根据用户反馈逐轮收敛，关键决策记录如下：

1. **悬浮方案失败**：绝对定位不占空间，必然盖住后续内容；大标题译文按原文字号（约 48px）一行吃掉 60px，直接压住下方数行小字；多个悬浮块无碰撞避让，彼此重叠。
2. **文档流方案**：普通段落译文改文档流插入，遮挡根治。但按钮译文插入 flex 容器后成为 flex item，被横向挤压、竖排截断。
3. **wrapper 与绝对定位的反复**：曾尝试把「原文+译文」包成纵向单元（wrapper），以及绝对定位贴下方 5px、宽度跟随容器。前者改变 DOM 层级、需复杂还原，后者遮挡问题回归。
4. **最终方案**：不再另起一行显示按钮译文，而是**直接替换按钮/链接的文字**；普通段落保持文档流独占一行。既满足正下方、完整显示，又不破坏按钮布局。
5. **无结果保留原文**：早期按钮无译文时传空串清空原文，批次部分成功时不会回滚，导致原文永久消失。v0.1.4 把「无有效译文」判断提前到所有分支之前，三类元素一律不动原文。
6. **触发方式**：取消划词自动翻译，改为 `Alt+T` 开关——减少误触，把翻译变成明确的用户意图。

---

## 3. 核心改动明细

### 3.1 整页译文渲染（`page-translate.js`）

- `renderTranslation` 首先判断 `hasResult`（译文非空且不等于原文），无有效译文直接返回 `false`，三类元素都保留原文。
- **普通段落**：`display:block` + `width:100%` 文档流插入原文容器末尾，独占一行、不遮挡后续内容；字号/字体/行高/字重通过 `getComputedStyle` 读取原文，完全同款。
- **按钮 / 链接**：`INTERACTIVE_SELECTOR`（`a[href], button, [role=button], [role=tab], [role=menuitem]`）命中的元素，把译文写入第一个文本节点、其余清空，原文以 JSON 存入 `data-et-page-replaced`，关闭时还原。
- **placeholder**：`input[placeholder]` / `textarea[placeholder]` 的占位文本写回属性，原文存 `data-et-page-placeholder`。
- **宽度自适应**：容器有固定宽度或有界 `max-width` 时，临时改为 `width:auto` + `max-width:none`，原样式存 `data-et-page-width`，恢复时原样写回。

### 3.2 还原与清理

- `hideTranslations()`：还原替换文本、placeholder、容器宽度，移除注入节点，兼容历史 wrapper / 浮层节点。
- `cleanupStaleArtifacts()`：扩展重载后清理异常退出遗留节点，并从 DOM 属性还原按钮 / placeholder / 宽度。
- 关闭整页翻译（`Alt+Shift+Z` 再按一次）后页面结构完全回到初始状态。

### 3.3 选区触发（`index.jsx`）

- 删除 `checkSelectionFromDom`、`frameId`、`handleKeyUp` 及 keyup 监听；`mouseup` 只负责点击面板外时关闭面板。
- `Alt+T` 消息处理：面板已打开则关闭；否则读取当前选区翻译。`selectionEnabled` 语义改为「是否允许 Alt+T 触发」。
- 相关文案同步：Popup / Options 开关改名「快捷键翻译」、弹窗副标题「Alt+T 翻译，点按复制」、manifest 描述、常量注释。

### 3.4 视觉规范统一

- **圆角令牌**（`shared/ui.css`）：`pill 999px / card 24px / field 16px / control 10px / round 50%`。设置页卡片、Popup 卡片、译文弹窗外框与内容区均为 24px。隔离作用域（Shadow DOM、注入样式表）就地声明同名令牌。
- **主色**：设置页残留蓝色 `#2f6bff` 全量替换为紫色 `#7c5cfc`。
- **译文弹窗**：按参考图重构——浅灰紫大圆角卡片、双色粗体标题、右上 CSS 星球装饰、浅紫内容区、底部胶囊按钮（关闭 / 复制）。辅助灰字对比度从 2.1–2.9:1 提升到 ≥4.55:1，过 WCAG AA。

### 3.5 打包链路（根目录脚本）

- `pack.mjs`：手写 zip，条目路径强制用 `/`，修复 Edge「Couldn't load icon icons/icon16.png」错误；产物为 `releases/translate-extension.zip` 与同名解压目录。
- `scripts/bump-version.mjs`：patch 版本 +1，同步 `package.json` 与 `src/manifest.json`。
- `build.mjs`：统一构建入口（内部按目标调用 Vite），复制 manifest 与 icons 到 `dist/`。
- `npm run pack` 一条命令完成「递增版本 → 构建 → 打包」，与仓库其它扩展约定一致。

---

## 4. 验证情况

- `npm run build` 四段构建全部通过，`postbuild` 同步到 Edge 加载目录。
- 产物校验：文档流样式、按钮替换标记与原文存储、placeholder 与宽度还原逻辑均已写入；绝对定位、浮层、蓝色竖条等旧代码无残留。
- zip 校验：17 个文件全部正斜杠路径、无反斜杠条目，manifest 版本 0.1.4，图标齐全；模拟 Edge 解压后各文件可按路径找到。
- 未做运行时截图（当前环境无浏览器控制工具），视觉部分以代码与设计令牌核对为准。

---

## 5. 已知限制与后续建议

- 绝对定位已弃用，当前文档流方案会改变页面布局（译文占位撑开），这是「不遮挡 + 完整显示」的必要代价。
- 复杂 flex/grid 站点可能出现排版差异，需实地验证。
- 免费翻译接口按 IP 计算额度，稳定性取决于第三方服务。
- 输入框 / iframe / PDF / Canvas / 代码块不翻译。

---

## 6. 影响范围与回滚

**改动文件**：`src/content/page-translate.js`、`src/content/index.jsx`、`src/content/Panel.jsx`、`src/content/panel.css`、`src/shared/ui.css`、`src/shared/constants.js`、`src/shared/storage.js`、`src/popup/App.jsx`、`src/popup/popup.css`、`src/options/App.jsx`、`src/options/options.css`、`src/manifest.json`、`package.json`、`build.mjs` / `pack.mjs` / `bump-version.mjs`（打包脚本）、`README.md`。

**不受影响**：翻译接口调用（suapi / MyMemory）、设置存储与迁移、站点黑名单、复制功能。

**回滚**：各版本改动集中在上述文件，可用 git 逐版本回退；需指定版本时手动改 `package.json` 与 `src/manifest.json` 的版本号后再 `npm run build && node pack.mjs`。
