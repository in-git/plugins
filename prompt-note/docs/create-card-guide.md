# 创建卡片功能说明

> **用途**：说明「创作新提示词卡片」页面的完整功能行为，便于复用或交接。
> **对应源码**：`src/pages/CreatePromptPage.tsx`、`src/components/create/StylePicker.tsx`、`src/components/cards/QuoteCover.tsx`、`src/context/PromptContext.tsx`、`src/utils/promptVariables.ts`、`src/utils/cardColors.ts`、`src/components/modal/PromptDetailModal.tsx`、`src/hooks/useCopyToClipboard.ts`
> **范围说明**：第 9 节描述当前「核心内容 + 高级选项」形态（**已实现，以第 9 节为准**）；第 1–7 节记录改造前的完整字段表单，供历史参考；第 8 节配色方案已落地实现。

---

## 1. 功能概述与入口

用户可以自己制作一张提示词便签卡片：选视觉风格、填金句与完整提示词，右侧实时预览发布后的效果，发布后卡片出现在首页瀑布流的最前面。

- **路由**：`/create`
- **入口**：顶部导航栏右侧蓝色「新建卡片」按钮（`Navbar`）；创作页面面包屑「返回」可回到首页
- **布局**：`max-w-[1200px]`，`lg:grid-cols-12` 两栏 —— 左侧表单占 7 列，右侧预览占 5 列并 `sticky top-24`
- **页面标题**：「创作新提示词卡片」，副标题说明「自定义便签视觉风格与高亮关键词，右侧可实时预览首页瀑布流展示效果」

---

## 2. 表单字段详解

左侧是单个 `<form>`，白色圆角卡片 `rounded-[24px] p-6 sm:p-8`。字段分 5 组：

| 组 | 字段 | 控件 | 默认值 | 规则 / 限制 |
| --- | --- | --- | --- | --- |
| 1 | 封面视觉风格 | `StylePicker` 网格（2 列，sm 起 3 列） | `lemon-note` | 单选；6 套预设；选中态蓝边 + 对勾 |
| 2 | 卡片比例高度 | 分段按钮组 | `standard` | 紧凑 / 标准 / 修长 三选一 |
| 2 | 所属分类 | 多选标签按钮 | `['写作创作']` | 可多选；**至少保留 1 个**，最后一个不允许取消 |
| 3 | 封面核心金句 | `textarea`（3 行） | `刚刚在地铁上看到了非常令人窒息的一幕。。。` | 必填 |
| 3 | 荧光笔高亮关键词 | `input` | `窒息` | 选填；必须是金句中的原文片段才会生效 |
| 4 | 卡片标题 | `input` | 空 | 必填；`maxLength=60` |
| 4 | 描述信息 | `textarea`（2 行） | 空 | 必填；`maxLength=140` |
| 5 | 完整提示词模板 | `textarea`（6 行） | 空 | 必填；支持 `{{变量名}}` 占位符 |

**可选分类（6 个）**：写作创作、编程开发、效率办公、产品设计、视觉绘画、学习研究。

**风格选择器的缩略图**：每个选项内嵌一个 miniature 便签 —— 用 `bgColor` / `borderColor` 做底和边框，`accentColor` 画引号与右下短线，`highlightColor` 画一条高亮示意条；下方显示风格名与副标题。

---

## 3. 校验规则与错误提示

提交时按以下顺序逐项校验，任一不通过即 `toast.error` 并中断提交：

| 顺序 | 字段 | 判断条件 | 提示文案 |
| --- | --- | --- | --- |
| 1 | 标题 | `title.trim()` 为空 | `请填写卡片标题` |
| 2 | 描述 | `description.trim()` 为空 | `请填写描述信息` |
| 3 | 封面金句 | `coverQuote.trim()` 为空 | `请填写封面金句内容` |
| 4 | 提示词内容 | `promptContent.trim()` 为空 | `请填写完整提示词内容` |

高亮关键词不做必填校验：`highlightText.trim()` 为空时传 `undefined`。

---

## 4. 实时预览机制

右侧预览区始终跟随表单状态变化：

- 文案提示：「实时效果预览」/「标题显示在彩色封面内，标签与操作按钮位于封面下方」
- 预览卡片外层：`max-w-[340px]`，白底 `rounded-[22px] p-2.5`，带投影
- 封面用 `<QuoteCover size="preview" />`，样式与首页卡片完全一致（见《便签卡片设计样式说明》）
- **标题通过 `title` 属性传入封面组件，渲染在彩色封面内的金句上方作为眉题**（14px/半粗、带下分隔线）；为空时占位显示 `未命名提示词卡片标题`
- **预览不显示描述文字**；封面下方左侧展示当前所选分类的前 2 个标签（超出显示 `+N`），右侧展示复制 / 收藏按钮的静态示意（仅预览，不可点击）
- 描述字段仍需在表单中填写并会保存到卡片数据，但不再展示在卡片上
- 预览**不显示**完整提示词

---

## 5. 提交流程

1. 对标题、描述、金句、提示词做 `trim()`；高亮词 `trim()` 后为空则置为 `undefined`
2. 调用 `addPrompt(payload)` 生成新卡片：
   - `id` = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
   - `createdAt` = `Date.now()`
   - `isCustom` = `true`
3. 新卡片插入到自定义卡片列表**最前面**（`[newCard, ...prev]`），因此首页瀑布流里排在最前
4. 弹出成功提示 `新提示词卡片已发布`
5. 跳转回首页 `/`

---

## 6. 数据存储

使用浏览器 `localStorage`，无需登录、无后端：

| storage key | 内容 | 默认值 |
| --- | --- | --- |
| `promptnote_custom_prompts_v1` | 用户创建的卡片数组 `PromptCard[]` | `[]` |
| `promptnote_favorites_v1` | 收藏的卡片 id 数组 `string[]` | `['prompt-1', 'prompt-2']` |

读取时用 `loadStoredJson` 包在 `try/catch` 中，数据损坏时回退默认值；写入时同样忽略配额异常。首页展示的列表 = 自定义卡片 + 12 张内置卡片（自定义在前）。

删除：自定义卡片可在详情弹窗中删除，删除时会同步移除其收藏记录，并提示 `已删除自定义卡片`。

---

## 7. 数据模型与详情页联动

### 7.1 提交数据结构

```ts
interface CreatePromptPayload {
  title: string;
  description: string;
  coverQuote: string;
  highlightText?: string;
  promptContent: string;
  categories: PromptCategory[];
  styleId: CardStyleId;
  heightPreset: CardHeightPreset;
}
```

完整卡片在此基础上增加 `id`、`createdAt`、`isCustom`。

### 7.2 `{{变量名}}` 的识别与填空

- 识别：正则 `/\{\{([^}]+)\}\}/g`，对变量名做 `trim()`，用 `Set` 去重，保持出现顺序
- 详情页弹窗打开时（监听 `prompt.id`）清空上一次填写的变量值
- 每个变量渲染一个填空输入框，标题为「快速填空变量（选填，复制时自动替换）」
- 替换：复制时用 `template.replace(/\{\{([^}]+)\}\}/g, ...)`，变量有填值（trim 后非空）则替换，**没填则保留原 `{{变量名}}` 占位符**
- 弹窗内实时显示替换后的完整提示词与字符数
- 复制走 `useCopyToClipboard`：优先 `navigator.clipboard`，非安全上下文回退 `document.execCommand('copy')`；成功 toast `已复制提示词到剪贴板`，`1800ms` 后恢复按钮状态；失败 toast `复制失败，请手动选中文本复制`

---

## 8. 扩展配色能力的交互设计方案（自选主色 + 随机配色）

> 本节是**设计方案**，尚未实现。目的：突破固定 6 套配色，同时保持「只做一个选择就能用好」的低门槛。配色推导算法与色值规范见《便签卡片设计样式说明》第 8 节。

### 8.1 交互入口

在 `StylePicker` 的 6 个风格卡片之后追加两个入口：

- **自定义颜色** —— 点击后展开取色器（`<input type="color">` 或调色面板），用户选一个主色
- **随机配色** —— 点击即生成一套配色；旁边提供「换一个」重抽

两者与预设风格互斥选中，选中态沿用蓝色边框 + 对勾，缩略图用生成出的实际色值实时渲染。

### 8.2 操作流程

**自选主色**
1. 用户打开取色器选主色（如 `#7C5CFC`）
2. 系统按 HSL 推导算法生成 5 个色位 + `isDark`
3. 校验正文与背景对比度 ≥ 4.5:1，不达标自动微调
4. 生成的配色立即同步到右侧预览卡片，用户可继续调整主色

**随机配色**
1. 点击「随机配色」→ 从预设色相池随机取色相，随机决定浅/深模式
2. 走同一套推导与对比度校验
3. 预览刷新；不满意点「换一个」重抽；满意则保持选中

### 8.3 数据流变化

- 创作页 state 新增 `styleConfig: CardStyleConfig | null`
- `CreatePromptPayload` 增加可选字段 `styleConfig?: CardStyleConfig`
- `addPrompt` 原样透传并存入 localStorage；自定义/随机配色保存的是**完整色值对象**，刷新后不丢失
- 渲染优先级：卡片有 `styleConfig` 优先用它 → 否则按 `styleId` 查 `CARD_STYLES` → 查不到回退 `lemon-note`
- 旧卡片只有 `styleId`，无需迁移即可继续正常显示

### 8.4 需要注意的边界情况

- 用户选接近纯白/纯黑的主色时，推导背景可能与页面底色 `#F5F5F7` 过近，需保留边框区分
- 快捷按钮已移至白底信息区右下角，统一使用白底浅色样式，不再随封面深浅切换
- 高亮色是互补色，需确认与正文色有足够区分度；必要时降低饱和度
- 随机配色建议把主色/种子记入 `seedColor`，方便二次编辑时还原
- 「返回」取消创建的行为保持不变，未提交内容不保存

---

## 9. 当前实现：核心内容 + 高级选项（已实现）

> 本节是**当前生效**的形态。页面不再一屏铺开全部字段，而是「必填核心区 + 一个高级选项按钮」，点击按钮就地展开更多可选项，两种方式共用同一套 state 与提交逻辑，切换不丢数据。

### 9.1 页面结构

- 顶部返回链接与标题不变，副标题改为「填写核心内容即可快速发布，需要更多个性化设置时展开高级选项」。
- 左侧表单卡片分两段：**核心内容**（始终显示）与**高级选项**（默认收起，点击展开）。右侧实时预览始终显示。
- 核心区带「核心内容」标签与提示「标题、金句、分类与提示词为必填，其余可按需调整」。
- 布局顺序：封面视觉风格 → 卡片标题与荧光笔高亮关键词**并排两列** → 封面核心金句 → 所属分类 → 完整提示词模板（分类紧邻提示词上方）。
- 核心区封面视觉风格在打开页面时从 **6 套基础预设中随机分配一套**，只展示当前结果卡片并提供「换一个」按钮；六套手动选择、自选主色 / 随机配色都放在高级选项，避免核心区过长。荧光笔高亮关键词仍在核心区。

### 9.2 核心区字段（6 项）

| 序号 | 字段 | 控件 | 必填 | 说明 |
| --- | --- | --- | --- | --- |
| 1 | 封面视觉风格 | 随机结果卡片 +「换一个」按钮 | 否 | 置于最上方；打开即随机分配六色之一，`换一个` 从其余五套重抽并清除扩展配色；已选扩展配色时卡片标注「扩展配色」 |
| 2 | 标签分类 | 标签按钮，**可多选** | 是 | 位于第 2 位；点击标签切换选中，至少选 1 个，标签旁显示「已选 N 个」；**只渲染后台「分类管理」里的全局分类**（`GET /api/categories`，请求失败回退内置 6 项），不包含用户个人分类；提交时以数组传入 `categories`，实时预览封面下方展示全部已选标签 |
| 3 | 标题 | `input` | 是 | `maxLength=60` |
| 4 | 封面内容 | `textarea`（3 行） | 是 | 展示在彩色封面上的金句 |
| 5 | 提示词 | `textarea`（6 行） | 是 | 支持 `{{变量名}}` |

### 9.3 高级选项按钮与展开区

按钮文案「高级选项」，带滑杆图标与展开/收起箭头。展开后包含：

| 可选项 | 说明 |
| --- | --- |
| 基础六色风格 | 6 套预设完整选择（`StylePicker variant="presets"`），手动选中后覆盖核心区随机分配的风格 |
| 扩展配色 | **自选主色** + **随机配色**（`StylePicker variant="custom"`，见 9.5），与六色预设互斥 |
| 卡片比例高度 | 紧凑 / 标准 / 修长 |
| 荧光笔高亮关键词 | `input`，金句中的原文片段，实时反映在封面预览；无默认值（需匹配具体金句，无法预设） |
| 描述信息 | 选填，内容可不填，`maxLength=140` |
| 变量默认值 | 自动识别 `{{变量}}`，为每个变量渲染输入框；保存后详情页填空自动预填 |
| 创建后在前台显示 | 仅后台内嵌模式出现，默认勾选 |

**切换行为**：核心区 5 项始终保留；展开/收起只控制高级区显隐，state 不清空，收起后再展开内容原样保留。`StylePicker` 通过 `variant` 控制显示范围（`presets` / `custom` / `all`）；高级区的两个实例与核心区随机结果共享同一组 value/customConfig，手动选择后核心区即时同步。

### 9.4 提交流程变更

- `CreatePromptPayload` 在原有字段基础上新增：`styleConfig?`（完整色值对象）、`variableDefaults?`（变量名→默认值）、`isVisible?`（后台新建默认显示与否）。
- 调用 `addPrompt(payload, { remote: embedded })`：前台 `remote=false`，卡片生成 `local-` 前缀 id 后写入浏览器 localStorage（`promptnote:local_cards`），**不请求后端**；后台内嵌模式 `remote=true` 仍走 `POST /api/prompts`。前台发布后跳首页，后台回调刷新列表。
- **数据可见范围**：`PromptContext` 暴露两个列表——`prompts`（本地卡片 + 后端卡片）供「我的提示词」使用，`discoverPrompts`（仅后端 `isVisible !== false` 的卡片）供前台首页与专题页展示。前台本地卡片不进入前台展示，只留在「我的提示词 > 我的创建」。本地卡片的收藏写 localStorage（`promptnote:local_favorites`），不调用后端收藏接口（后端会校验卡片必须存在于数据库）。
- 服务端 `prompts` 表新增 `style_config TEXT`、`variable_defaults TEXT` 两列并自动迁移；`rowToCard` 解析为对象返回，旧卡片为 `undefined` 不影响展示。

### 9.5 自选主色与随机配色（第 8 节方案已落地）

- 新增 `src/utils/cardColors.ts`：`hexToHsl`、`contrastRatio`（WCAG）、`buildStyleFromColor`（HSL 推导五色 + 正文对比度 ≥ 4.5:1 自动校正）、`randomStyleConfig`（从预设色相池取色，可指定「避开当前色」实现换一个）。
- `StylePicker` 在 6 套预设之后追加「自选主色」（取色器，实时推导预览）与「随机配色」（一键生成 / 换一个）两个入口，与预设互斥选中。
- `QuoteCover` 新增 `styleConfig` prop，渲染优先级：有 `styleConfig` → 用它；否则按 `styleId` 查 `CARD_STYLES`；再回退 `lemon-note`。瀑布流卡片、详情弹窗、创建页预览均已传入该字段。
- 自定义配色以完整色值对象落库，刷新后不丢失。

### 9.6 变量默认值联动

- 创建时用 `extractPromptVariables` 解析模板变量，高级区为每个变量填默认值。
- 详情页 `PromptDetailModal` 打开时以 `prompt.variableDefaults` 初始化 `variableValues`（替代原来每次清空），复制时 `interpolatePromptTemplate` 用这些值替换占位符。

### 9.7 后台复用

- `AdminPage` 的「新建卡片」仍复用 `CreatePromptPage` 的 `embedded` 模式，高级区多出「创建后在前台显示」开关。
- 后台编辑弹窗 `openEdit` / `handleSaveEdit` 透传 `styleConfig` 与 `variableDefaults`，避免编辑后丢失自定义配色与变量默认值。

---

## 10. 封面图片裁剪（已实现）

> 对应源码：`src/components/create/ImageCropper.tsx`、`src/utils/imageToWebp.ts`、`src/pages/CreatePromptPage.tsx`

### 10.1 入口与交互

- 裁剪入口位于「创建方式 = 图片添加」且已选图之后：封面缩略图右侧的「裁剪」按钮（与「更换」「移除」并列）。
- **不自动弹窗**：选图后只做 WebP 转换，需用户主动点「裁剪」才进入裁剪器。
- 裁剪弹窗能力：拖动取景、缩放滑块（1–3x）、「重置」、「取消」、「确认裁剪」；可选择 **16:9 横图 / 1:1 方形 / 9:16 竖图** 三种固定比例（默认 16:9），显示三分网格。
- 切换比例时会重置缩放与取景位置，并清空已算出的裁剪区域，待库重新计算完成后才允许确认，避免用旧比例坐标出图。
- 确认后立即写回封面（`coverImage` + `coverTone`），右侧实时预览同步更新。

### 10.2 技术实现

- 使用 `react-easy-crop@6.2.5`，`cropShape="rect"`，`restrictPosition` 开启；`aspect` 由 `CROP_ASPECT_OPTIONS` 提供三档：`16:9`（`16/9`，默认）、`1:1`（`1`）、`9:16`（`9/16`），切换时库会自动 `computeSizes()` 重算裁剪框。
- 裁剪源与展示值分离：
  - `coverCropSource` —— 裁剪用的图片地址。选图时保存原始文件的 `blob:` URL；每次确认裁剪后，把裁剪画布转成 PNG `blob:` URL 作为新的裁剪源，因此**可以对同一张图反复微调取景**。
  - `coverImage` —— 最终保存的 WebP data URL（服务端强制要求 `data:image/webp;base64,` 前缀且 ≤ 1,500,000 字符）。
- `src/utils/imageToWebp.ts` 重构为三层：
  - `fileToWebpDataUrl(file)` —— 原图压缩入口（行为不变）。
  - `cropToCanvas(imageSrc, area)` —— 按裁剪像素区域截取并等比缩放到最长边 1600，返回画布。
  - `canvasToWebpDataUrl(canvas)` / `cropToWebpDataUrl(imageSrc, area)` —— 画布编码为 WebP data URL。
  - 压缩策略沿用原逻辑：最长边 1600，质量档 `[0.82, 0.7, 0.58, 0.46]`，尺寸档 `[1, 0.8, 0.64, 0.5, 0.4]`，逐级降级直到满足服务端长度上限。
- 所有 `blob:` URL 记录在 `objectUrlsRef`，组件卸载时统一 `revokeObjectURL`，避免内存泄漏。

---

## 11. 提示词 Markdown 支持（已实现）

> 对应源码：`src/utils/markdown.ts`、`src/components/markdown/MarkdownContent.tsx`、`src/pages/CreatePromptPage.tsx`、`src/components/modal/PromptDetailModal.tsx`、`src/index.css`

### 11.1 导入 Markdown 文件

- 提示词区标题行右侧新增「导入 Markdown」按钮（`FileText` 图标），`accept=".md,.markdown,text/markdown,text/plain"`。
- 文件大小上限 **200KB**，超出直接 toast 报错。
- 导入行为：
  - 提示词框**为空** → 直接写入。
  - 提示词框**已有内容** → 先弹确认弹窗「提示词框已有内容」，展示当前字数，提供「取消」/「替换内容」；确认后才覆盖。
- 导入的是**原文**，不做任何转换，便于用户导入后再手工编辑。

### 11.2 Markdown 写入规则提示

- 提示词输入框正下方新增可折叠的「Markdown 文件写入规则」面板（默认收起）。
- 展开后列出支持的语法：标题（`#`/`##`/`###`）、列表（`-` / `1.`）、强调（`**粗体**` / `*斜体*` / `~~删除线~~`）、代码块（``` ```js ```）、引用（`>`）、分割线（`---`）、表格、链接（`[文字](url)`）。
- 同时说明：变量占位符仍为 `{{变量名}}`，可与 Markdown 混用；详情页按 Markdown 渲染，复制到剪贴板的始终是原文。

### 11.3 详情页渲染

- `src/utils/markdown.ts`：
  - `renderMarkdown(source)` —— `marked`（`gfm: true`、`breaks: true`）解析后经 **DOMPurify** 净化（`USE_PROFILES: { html: true }`），阻断 `<script>`、`onerror` / `onclick` 事件属性、`javascript:` 协议等 XSS 注入。
  - `looksLikeMarkdown(source)` —— 判断内容是否含 Markdown 结构特征（标题 / 列表 / 引用 / 表格 / 代码块 / 删除线 / 加粗）。
- `PromptDetailModal` 的「完整提示词模板」区改为**默认渲染 + 可切源码**：
  - 含 Markdown 特征 → 默认渲染视图；纯文本 → 默认源码视图（避免 `<div>` 这类字面量被当作 HTML 解析）。
  - 右上角按钮在「源码」/「渲染视图」之间切换，切换结果在切换卡片时重置。
  - **复制按钮行为不变**：复制的是插值后的原始文本，而非渲染后的 HTML。
- Markdown 样式集中在 `src/index.css` 的 `.markdown-body` 类（标题、列表、代码块、引用、表格、分隔线、行内代码等）。
