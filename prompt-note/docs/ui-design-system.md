# UI 设计规范（macOS / Apple HIG 风格）

> 来源：用户提供的《长文本-1796374768035.txt》，整理为项目设计文档。
> 定位：后续界面改造的目标规范；当前提示词卡片的具体实现见 `card-style-guide.md`。
> 技术栈：React + Tailwind CSS v4。颜色、圆角、阴影等以 CSS 变量落地，明暗主题通过 `.dark` 切换。

---

## 1. 设计基调

- **风格**：macOS / Apple HIG 观感——克制、干净、信息密度高、圆润几何、细边框、低对比阴影、局部毛玻璃。
- **关键质感**：半透明背景 + `backdrop-blur`、1px 极浅边框、用背景色差而不是粗分割线做分层、数字统一等宽对齐。
- **避免**：大色块、粗描边、强渐变、夸张弹性动画、拟物高光。

---

## 2. 设计令牌

### 2.1 字体

| 用途 | 字体 |
| --- | --- |
| 标题 | Plus Jakarta Sans（`font-heading`） |
| 正文 | DM Sans（`font-sans`），回退 `-apple-system, BlinkMacSystemFont, sans-serif` |
| 数字 / 代码 | JetBrains Mono（`font-mono`），数字一律 `tabular-nums` |

- 字号刻度：`10 / 11 / 12 / 13 / 14 / 16 / 20px`。正文以 `12~13px` 为主，标题 `16~20px`。
- 字重：正文 `400`，强调 `500`，标题 `600`；标题带轻微 `tracking-tight`。

### 2.2 颜色（CSS 变量，双主题）

- 主色：`#007AFF`（浅） / `#0A84FF`（深），主色前景 `#fff`。
- 语义色：`success #34C759`、`warning #FF9500`、`danger #FF3B30`（深 `#FF453A`）、`purple #AF52DE`、`indigo #5856D6`、`pink #FF2D55`、`brown #A2845E`。
- 交互叠层统一使用主色透明度：`8% / 10% / 12% / 20% / 60% / 70%`。

**浅色主题**

| 变量 | 值 |
| --- | --- |
| `background` | `#fff` |
| `foreground` | `#1d1d1f` |
| `card` | `#fff` |
| `popover` | `rgba(255,255,255,.94)` |
| `secondary` | `#f2f2f7` |
| `muted` | `#f5f5f7` |
| `muted-foreground` | `#6e6e73` |
| `accent` | `#e8f1ff` |
| `accent-foreground` | `#0066d6` |
| `border` | `rgba(0,0,0,.08)` |
| `input` | `rgba(0,0,0,.1)` |
| `ring` | `#007AFF` |
| `sidebar` | `#f5f5f7` |
| `sidebar-accent` | `rgba(0,0,0,.055)` |
| `sidebar-border` | `rgba(0,0,0,.08)` |

**深色主题**

| 变量 | 值 |
| --- | --- |
| `background` | `#1c1c1e` |
| `foreground` | `#f5f5f7` |
| `card` | `#242426` |
| `popover` | `rgba(38,38,42,.95)` |
| `secondary` | `#2c2c2e` |
| `muted` | `#2c2c2e` |
| `muted-foreground` | `#98989d` |
| `accent` | `rgba(10,132,255,.18)` |
| `accent-foreground` | `#64b5ff` |
| `border` | `rgba(255,255,255,.1)` |
| `input` | `rgba(255,255,255,.12)` |
| `sidebar` | `#222224` |
| `sidebar-accent` | `rgba(255,255,255,.08)` |

> 深色主题中未单独列出的变量（如 `ring`、`sidebar-border`）随主色或沿用浅色定义。

### 2.3 圆角 / 阴影 / 间距 / 边框

- 圆角：`--radius: 10px`；派生 `sm 6px`、`md 8px`、`lg 10px`、`xl 14px`、`2xl 18px`；大容器 / 弹窗可到 `24~28px`。
- 阴影层级：
  - 轻：`0 2px 8px rgba(0,0,0,.06)`
  - 中：`0 8px 24px rgba(0,0,0,.1)`
  - 重：`0 24px 80px rgba(0,0,0,.18)`
  - 菜单额外使用 `shadow-xl`。
- 间距刻度：`4 / 8 / 12 / 16 / 20 / 24px`；紧凑控件内部 `4~8px`，区块之间 `16~24px`。
- 边框一律 `1px`、`border-border`；卡片内分隔用 `border-border/10` 或 `divide-y divide-border`。

### 2.4 滚动条与动效

- 滚动条宽 `7px`，轨道透明，滑块 `rgba(128,128,134,.28)`，hover `.45`，圆角 `9999px`。
- 过渡：颜色 `150ms`、布局 `300ms`、弹窗 `100ms`；hover 轻微 `scale(1.02~1.03)`；`_DISABLED_` 表示无动画。

---

## 3. 布局模式

### 3.1 全屏应用骨架

- 根容器：`h-screen w-screen overflow-hidden flex`；桌面端为标题栏预留 `28px` 顶部空间。
- 三段式：左侧固定宽侧栏 + 可选 `3px` 拖拽分隔条 + 右侧 `flex-col` 主区。
- 主区高度分区固定：顶部工具栏 `48px`、内容区 `flex-1 min-h-0 overflow-auto`、底部状态栏 `32px`。

### 3.2 可拖拽侧边栏

- 默认 `240px`，范围 `180~420px`，宽度持久化；`shrink-0`、`select-none`。
- 分隔条：`w-[3px] cursor-col-resize`，默认透明，hover 主色 `40%`，拖拽中 `60%`。
- 侧栏内部：上部 `flex-1 overflow-y-auto`，下部固定底栏带 `border-t`。

### 3.3 顶部工具栏

- `h-12`，`px-3 sm:px-4`，`backdrop-blur-xl`，`border-b`，左右两端对齐。
- 左侧：一组 `icon-xs` ghost 按钮 + 面包屑导航；右侧：分段控件、下拉按钮、主操作按钮、搜索框，间距 `8px`。
- 小屏隐藏次要文字，仅保留图标。

### 3.4 内容画布（三种排布）

- **网格**：`p-4 grid gap-2 auto-fill minmax(可配置列宽, 1fr)`；卡片纵向排列、居中对齐。
- **列表**：表格布局，sticky 表头 + `backdrop-blur`，行高 `32px`，列宽按 `44 / 22 / 14 / 20%` 分配。
- **瀑布流**：`grid auto-fill` + `gridAutoRows 4px` + `dense`，列间距 `12px`，按内容高度自动跨行。
- **画布层叠**：拖拽框选矩形 `fixed z-50 pointer-events-none`，主色边框 `70%` + 填充 `12%`；拖入态 `absolute inset-3` 虚线主色描边 + `8%` 底色 + blur。

### 3.5 底部状态栏

- `h-8 px-4`，`bg-muted/40 border-t`，`11px muted`；左侧统计文字，右侧小型 `Slider`。

### 3.6 响应式

- 断点 `sm / md / lg`：逐级显示文字标签与面包屑；搜索框 `w-36 → w-48`；弹窗 `max-w` 随断点放大。

---

## 4. 组件规范

### 4.1 Button

- 基础：`inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium transition-all`；`focus-visible ring-3 ring-ring/50`；active 下移 `1px`；disabled `opacity-50 + pointer-events-none`；内部 svg 默认 `16px` 且不收缩。
- 变体：default 主色填充 / outline（`border-border + bg-background hover:bg-muted`）/ secondary / ghost（`hover:bg-muted`）/ destructive（主红 `10%` 底 + 红字）/ link（下划线）。
- 尺寸：`xs h-6 text-xs`、`sm h-7`、`default h-8`、`lg h-9`；icon 系列 `size-6/7/8/9`。

### 4.2 Input / Label / Textarea / Select

- Input：`h-9~10 rounded-lg(or xl) border-input bg-transparent px-3 text-sm`，focus 蓝 ring；可左侧内嵌 `16px` 图标（`pl-9`）与右侧清除按钮。
- Label：`12px font-medium`；Textarea 同边框、`rows` 可控；Select 触发器与 Input 等高，下拉面板 `rounded-xl shadow-lg`。

### 4.3 Switch / Checkbox / Slider

- Switch：主色开、灰底关，圆角胶囊。
- Checkbox：方形圆角 `4px`，选中主色填充 + 白色勾。
- Slider：轨道 `h-1 rounded-full bg-muted`，填充主色，滑块圆点带阴影。

### 4.4 Segmented Control / Tabs

- container：`inline-flex items-center p-0.5 rounded-lg bg-muted border border-border`。
- item：`px-2 py-1 rounded-md text-xs font-medium gap-1`；激活 `bg-background text-foreground shadow-xs`，非激活 muted hover foreground。

### 4.5 侧栏导航

- 分组标题：`11px font-semibold muted`，`px-2.5 mb-1.5`。
- 导航项：`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px]`；激活 `bg-sidebar-accent + font-medium`，默认 `opacity-85 hover:bg-sidebar-accent/70`。
- 树节点：缩进 `8 + depth×14px`，高亮态主色 `10%` 底 + 主色字 + 选中 ring。

### 4.6 Breadcrumb

- `flex items-center gap-1 text-xs`；分隔符 `14px muted/60`。
- 节点 `px-1.5 py-0.5 rounded-md max-w-[160px] truncate`；末级 `foreground font-medium cursor-default`，其余 `muted hover` 浅底。

### 4.7 Data Table

- `thead sticky top-0 z-10 bg-background/95 backdrop-blur-md`；表头按钮 `12px muted hover foreground`，排序箭头 `12px`。
- `tbody` 行 `cursor-default select-none transition-colors`；选中主色 `12%` 底 + 主色文字，hover 浅灰底；单元格 `py-1`，数字列右对齐 `mono tabular-nums`。

### 4.8 Card / Grid Tile

- 卡片 `rounded-xl transition-colors duration-150 cursor-default select-none`；选中主色 `12%` 底（深 `22%`），hover `bg-muted/60`，`focus-visible ring-2` 主色 `60%`。
- 内部：图标区居中、名称 `12px font-medium line-clamp-2`、副信息 `10px muted mono`；角落操作按钮绝对定位，默认透明、hover 显现。

### 4.9 Media Masonry Tile

- `rounded-xl border bg-card overflow-hidden`；选中 `ring-2` 主色 + `border-transparent`，否则 `hover:shadow-lg`。
- 图片铺满，加载前 `aspect-[4/3] animate-pulse bg-muted`。
- 中心播放 / 尺寸徽章用黑色半透明 + blur；底部渐变遮罩 `from-black/80 to-transparent`，白色标题 `11px` + `10px` 副信息。

### 4.10 Empty State

- `max-w-md mx-auto py-16 px-6 text-center`；`56px rounded-2xl bg-muted border` 图标盒。
- 标题 `font-heading 16px semibold`；描述 `14px muted leading-relaxed`；主按钮 `mt-5`。

### 4.11 Loading / Skeleton

- Loader2 `24~28px animate-spin` 主色 + `12px muted` 文案。
- 骨架块 `animate-pulse bg-muted`，比例与内容一致。

### 4.12 Badge / Progress / Avatar

- Badge：`rounded-full bg-white/20` 或 `bg-muted`，`10px`；状态色点用语义色。
- Progress：`h-1~2 rounded-full bg-muted`，填充主色 / 语义色 + `transition-all duration-300`。
- Avatar：`size-6 rounded-full` 主色 `12%` 底 + `16px` 主色图标。

### 4.13 Dialog / Modal

- 遮罩 `bg-black/10 backdrop-blur-xs`；面板 `rounded-xl bg-popover ring-1 ring-foreground/10 p-4 text-sm`，fade + zoom-95。
- Header `flex-col gap-2`，标题 `font-heading text-base font-medium`，描述 `14px muted`。
- Footer `-mx-4 -mb-4 border-t bg-muted/50 p-4`，`flex-col-reverse sm:flex-row sm:justify-end gap-2`。
- 大号内容弹窗：`rounded-2xl shadow-2xl p-0 gap-0 flex-col overflow-hidden`，头部 `bg-muted/50 border-b px-4 py-3`，内容 `flex-1 min-h-0`。
- 右上角 ghost `icon-sm` 关闭按钮。

### 4.14 Context Menu / Dropdown Menu

- 面板 `w-48~w-60 rounded-xl shadow-xl backdrop-blur-xl`；子菜单 `w-40~w-48 rounded-xl`。
- 条目 `13px`、图标 `16px`、右侧快捷键浅灰、分隔线；危险项文字 danger；radio / checkbox 项带对勾。

### 4.15 Toast

- 固定右下角 `bottom-right`，主题感知，圆角卡片 + 轻阴影；success / error 用语义色图标。

### 4.16 Floating Dock / Capsule

- `fixed bottom-12 right-6 z-40`；`h-10 rounded-full` 主色填充 + 白色 `12px font-medium` + 主色投影；hover 加深。
- 展开面板 `width 340px max-w-[calc(100vw-2rem)] rounded-xl p-0`，头部 `border-b`，列表 `max-h-72 overflow-y-auto p-1`。

### 4.17 Tooltip

- 小圆角深色 / 高对比浮层，`10~11px` 文字，淡入 `100ms`。

### 4.18 Icon System

- 统一 `lucide-react` 线性图标；stroke `1.6~1.75`；尺寸 `12 / 14 / 16 / 20 / 24 / 28 / 40`；语义颜色按 2.2 取值。

---

## 5. 交互状态规则

| 状态 | 规则 |
| --- | --- |
| hover | 背景叠加 muted 或主色 `5~8%`，图标 / 文字提亮，卡片轻微放大或加深阴影 |
| selected | 主色 `10~22%` 背景 + 主色文字 + 可选 `ring-2` |
| focus-visible | `ring-2/3 ring-ring/50`，键盘可见、鼠标不显 |
| disabled | `opacity-50 + pointer-events-none`，禁用按钮不显示 hover 反馈 |
| destructive | danger `10%` 底 / danger 文字，hover 提到 `20%` |
| drag-over | 主色 `ring-2` + `12%` 底色；dragging 源 `opacity-50` |

---

## 6. 主题与可访问性

- 明暗两套变量通过 `.dark` 切换，**禁止硬编码背景色**；半透明层在暗色下适当提高不透明度。
- 所有可点击元素使用 `button` / `a` 并带 `aria-label` 或 `title`；表格 / 菜单使用语义 `role`。
- 文本对比度满足基本可读性，muted 文字不低于 `#6e6e73` / `#98989d`。
