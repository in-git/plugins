# 便签卡片设计样式说明

> **用途**：复用文龙提示词编辑器便签卡片的视觉样式与组件结构。
> **对应源码**：`src/constants/cardStyles.ts`、`src/components/cards/QuoteCover.tsx`、`src/components/cards/PromptMasonryCard.tsx`、`src/components/masonry/MasonryGrid.tsx`、`src/index.css`
> **范围说明**：第 1–7 节是**现有实现的准确还原**；第 8 节是**扩展配色机制的设计方案**（尚未实现，本次未改动代码）。

---

## 1. 设计语言总览

整体是「Apple 极简 + 小红书瀑布流」：浅灰页面底色上排布彩色便签，卡片只露封面金句与简短信息，完整提示词收在弹窗里。

| 项目 | 取值 |
| --- | --- |
| 页面底色 | `#F5F5F7` |
| 主文字色 | `#1D1D1F` |
| 次级文字色 | `#6E6E73` |
| 强调蓝（按钮/选中态） | `#0071E3`，hover `#0077ED` |
| 正文 sans 字体栈 | `-apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif` |
| 等宽字体栈 | `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` |
| 抗锯齿 | `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale` |
| 滚动条 | 宽 6px，滑块 `rgba(0,0,0,0.14)`，hover `rgba(0,0,0,0.25)`，圆角 9999px |

---

## 2. 卡片的三层结构

```
motion.article            外层卡片容器（白色、22px 圆角、轻阴影）
└── QuoteCover            彩色便签封面（18px 圆角、配色由 styleId 决定）
    ├── 左上引号 SVG
    ├── 卡片标题（14px/半粗，位于封面内金句上方，带下分隔线）
    ├── 中部金句（可高亮关键词）
    └── 右下短横线
└── 信息区
    ├── 左下角：分类标签（最多 2 个 pill，超出显示 +N）
    └── 右下角：复制 / 收藏按钮
    （不显示描述文字）
```

> **最新调整**：标题已移入彩色封面内部、位于金句上方（眉题形式，带下分隔线）；复制与收藏按钮从封面右上角移到信息区右下角；信息区左下角新增分类标签；**色卡下方的描述文字已去掉**，信息区只保留标签与按钮。下方第 3、6 节与《创建卡片功能说明》第 4 节已同步该布局。

**外层容器**（`PromptMasonryCard`）
- `rounded-[22px] bg-white p-2.5`
- 默认阴影 `0 2px 12px rgba(0,0,0,0.035)`，hover `0 12px 28px rgba(0,0,0,0.08)`，过渡 300ms
- `cursor-pointer`，`tabIndex=0`，支持 Enter / Space 打开详情
- `focus-visible` 时 `ring-2 ring-[#0071E3]`
- 封面 hover 时 `scale-[1.01]`

**信息区**（`px-2 pt-3 pb-2`）
- 仅一行 `flex items-center justify-between`，**不再显示描述文字**
  - 左下标签：`categories.slice(0, 2)`，pill 样式 `bg-[#F5F5F7] text-[#86868B] text-[11px]`，超出数量显示 `+N`
  - 右下按钮：复制 / 收藏，`h-8 w-8 rounded-full`，白底 `border-black/[0.06]`，hover 变 `#F5F5F7`；按钮容器 `stopPropagation` 避免触发卡片点击
- 不展示作者、时间等元信息

---

## 3. 配色系统（6 套预设的精确色值）

所有预设定义在 `CARD_STYLES: Record<CardStyleId, CardStyleConfig>`，渲染时 `CARD_STYLES[styleId] ?? CARD_STYLES['lemon-note']`（未知 id 回退到暖柠便签）。

| styleId | 名称 | 副标题 | 背景 bgColor | 边框 borderColor | 正文 textColor | 强调 accentColor | 高亮 highlightColor | isDark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lemon-note` | 暖柠便签 | 经典奶油黄 · 天蓝标记 | `#FCF9D2` | `#EDE8B4` | `#3D3B35` | `#EDE080` | `#84D2F6` | — |
| `apple-frost` | 极简瓷白 | Apple 洁净白 · 晴空蓝 | `#FFFFFF` | `#E5E5EA` | `#1D1D1F` | `#D1D1D6` | `#A5D8FF` | — |
| `matcha-mist` | 青岚抹茶 | 柔和鼠尾草 · 暖杏标记 | `#EAF4EC` | `#D1E5D5` | `#1E3326` | `#9FD0AC` | `#FDE08D` | — |
| `lavender-ink` | 暮色丁香 | 淡雅紫雾 · 樱粉标记 | `#F3EEFF` | `#E2D8FA` | `#2B2244` | `#C5B3F7` | `#F9B8D9` | — |
| `peach-paper` | 蜜桃浅纸 | 温润珊瑚 · 湖水青标记 | `#FFF1EA` | `#F5DCD0` | `#3B2821` | `#F5BA9C` | `#9AE6F5` | — |
| `obsidian-pro` | 深空曜石 | Pro 深色模式 · 电光蓝 | `#1C1C1E` | `#2C2C2E` | `#F5F5F7` | `#48484A` | `rgba(10, 132, 255, 0.55)` | `true` |

**每个色位的用途**

- `bgColor`：封面背景
- `borderColor`：封面 1px 边框
- `textColor`：金句文字颜色，同时用于封面内标题文字
- `accentColor`：左上引号 SVG 填充、右下短横线、风格选择器缩略图中的引号与短横线
- `highlightColor`：金句中被标记词组的荧光笔底色
- `isDark`：仅 `obsidian-pro` 为 `true`（供主题判断使用；按钮已移出封面，不再按此字段切换样式）

**快捷按钮样式（统一）**

按钮位于白色信息区右下角，不再随封面深浅变化：

| 状态 | 样式 |
| --- | --- |
| 默认 | `bg-white border-black/[0.06] text-[#6E6E73]` |
| hover | `bg-[#F5F5F7]` |
| 已复制 | 图标变 `text-[#34C759]` 对勾 |
| 已收藏 | 爱心 `fill-[#FF3B30] text-[#FF3B30]` |

---

## 4. 尺寸与排版规范

### 4.1 高度预设

定义在 `HEIGHT_PRESET_LABELS`，同时被封面最小高度和瀑布流列高估算使用；网页与 Edge 扩展使用不同的高度。

| preset | 名称 | 网页最小高度 | 扩展最小高度 |
| --- | --- | --- | --- |
| `compact` | 紧凑卡片 | `min-h-[200px]` / 200px | `min-h-[148px]` / 148px |
| `standard` | 标准卡片 | `min-h-[360px]` / 360px | `min-h-[264px]` / 264px |
| `tall` | 修长卡片 | `min-h-[560px]` / 560px | `min-h-[480px]` / 480px |

### 4.2 三种展示场景

`QuoteCover` 的 `size` 参数决定字号与最小高度：

| size | 最小高度 | 金句字号 | 使用场景 |
| --- | --- | --- | --- |
| `feed` | 由 `heightPreset` 与环境决定 | 网页 `18px`（sm 起 `32px`）；扩展 `21px`（sm 起 `24px`） | 首页 / 收藏页瀑布流 |
| `modal` | `min-h-[340px]`，sm 起 `400px` | `22px`（sm 起 `24px`） | 点击卡片后的详情弹窗（忽略 heightPreset） |
| `preview` | 由 `heightPreset` 与环境决定 | 网页 `18px`（sm 起 `32px`）；扩展 `21px`（sm 起 `24px`） | 创建页右侧实时预览 |

所有卡片的详情弹窗最小高度：网页 520px、Edge 扩展 360px。弹窗使用纵向弹性布局，内容区 `flex-1` 撑满，左右列随高度拉伸、底部操作区贴底。

### 4.3 排版细节

- 封面容器：`w-full rounded-[18px] border p-6 flex flex-col justify-between select-none`，`transition-colors duration-300`
- 金句区块：`my-auto py-5`，`font-medium / line-height 1.65 / letter-spacing -0.01em / break-words`
- 引号 SVG：`width=32 height=24 viewBox="0 0 36 28"`，`fill=accentColor`，左上 `mt-0.5`
- 右下短横线：`w-5 h-[4px] rounded-[1px]`，颜色 `accentColor`
- 瀑布流布局与列高分配见下方 4.4 节

### 4.4 瀑布流的实现算法（`MasonryGrid.tsx`）

核心思路：**不用 CSS `columns`**，而是用 JS 把卡片逐张放进「当前最矮的那一列」，从而保证卡片顺序稳定、列高相对均衡，也便于配合动画库做增删动画。

**实现步骤**

1. **决定列数**：默认列数由环境决定——网页 5 列，浏览器扩展（含 Edge）2 列；`getColumnCount(window.innerWidth)` 在网页上按 ≥1280px 为 5 列、≥960px 为 3 列、≥600px 为 2 列、否则 1 列，在扩展中固定 2 列。初始化时做 `typeof window !== 'undefined'` 判断，兼容非浏览器环境。列数分段控件网页提供 1–6 列，扩展提供 1–5 列。
2. **响应窗口变化**：`useEffect` 注册 `resize` 监听，窗口变化时重新计算列数并重新分配卡片。
3. **分配卡片**（`useMemo`，依赖 `items` 与 `columnCount`）：
   - `cols = Array.from({ length: columnCount }, () => [])` 按列数建空数组；
   - `colHeights = new Array(columnCount).fill(0)` 记录每列累计高度；
   - 遍历每张卡片，先线性扫描找到 `colHeights` 最小的列，把卡片 `push` 进去，再估算该卡高度并累加。
4. **高度估算公式**：`getCardHeightWeight(heightPreset) + 84 + Math.min(description.length, 80) * 0.4`
   - 权重与两端高度预设一致：网页 compact 200 / standard 360 / tall 560，扩展 compact 148 / standard 264 / tall 480；
   - `84` 是卡片信息区（标题两行 + 描述 + 内边距）的基础高度；
   - 描述按每字符 `0.4px` 估算，且最多计 80 个字符，避免超长文本把估算撑爆。
5. **渲染结构**：外层 `flex items-start gap-4 sm:gap-5`，每列 `flex-1 min-w-0 flex flex-col gap-4 sm:gap-5`；用 `AnimatePresence mode="popLayout"` 接管筛选、删除时的进出场动画。
6. **动画错峰**：传给卡片的 `index = colIdx + itemIdx * columnCount`，让入场动画按视觉阅读顺序依次触发（每张延迟 `min(index * 0.03, 0.24)` 秒）。

**关键代码（简化）**

```ts
function getDefaultColumnCount(): number {
  return isExtensionPage() ? 2 : 5;
}

function getColumnCount(width: number): number {
  if (isExtensionPage()) return 2;
  if (width >= 1280) return 5;
  if (width >= 960) return 3;
  if (width >= 600) return 2;
  return 1;
}

function getCardHeightWeight(preset: CardHeightPreset): number {
  const web = { compact: 200, standard: 360, tall: 560 };
  const extension = { compact: 148, standard: 264, tall: 480 };
  return isExtensionPage() ? extension[preset] : web[preset];
}

const columns = useMemo(() => {
  const cols = Array.from({ length: columnCount }, () => [] as PromptCard[]);
  const colHeights = new Array(columnCount).fill(0);

  items.forEach((item) => {
    let shortest = 0;
    for (let i = 1; i < columnCount; i++) {
      if (colHeights[i] < colHeights[shortest]) shortest = i;
    }
    cols[shortest].push(item);
    colHeights[shortest] += getCardHeightWeight(item.heightPreset)
      + 84 + Math.min(item.description.length, 80) * 0.4;
  });
  return cols;
}, [items, columnCount]);
```

**为什么这样设计 / 边界情况**

- 列高是**估算值**而非真实 DOM 测量：计算轻量、不触发重排，代价是列高不会绝对均衡。
- 描述长度封顶 80 字符，防止极端长文本导致某一列被高估。
- 窗口 `resize` 会重新分配卡片，可能出现跨列重排，动画由 `AnimatePresence` 接管。
- 新创建的卡片位于列表最前，会被分配到当时的最矮列，通常出现在顶部。

---

## 5. 金句高亮的实现逻辑（文字色块标注）

`highlightText` 是可选参数。实现方式**不是**给文字加 `background-color`，而是在文字下方垫一条绝对定位的色条，模拟荧光笔划过的效果。整段逻辑在 `QuoteCover.tsx` 中用 `useMemo` 缓存，依赖 `quote`、`highlightText`、`style.highlightColor`。

**处理流程**

1. 对 `highlightText` 做 `trim()`；为空则整句原样显示。
2. 用 `quote.indexOf(trimmedHighlight)` 查找，**只处理第一次出现**；返回 `-1` 则整句原样显示。
3. 用 `slice` 把金句拆成「前文 / 匹配词 / 后文」三段。
4. 匹配词外包一层 `span.relative.inline-block.z-0.px-[1px]`，内部再放两层：
   - 文字层 `span.relative.z-10` —— 保证文字压在色条之上；
   - 色条层 `span.absolute`，带 `aria-hidden="true"` —— 只负责装饰，不参与无障碍朗读。

**色条参数**

| 参数 | 取值 | 作用 |
| --- | --- | --- |
| `left` / `right` | `-2px` | 左右各溢出 2px，视觉上包住文字 |
| `bottom` | `2px` | 贴着文字底部 |
| `height` | `38%` | 只覆盖文字下半部分，像马克笔划痕 |
| `border-radius` | `2px` | 轻微圆角，避免生硬 |
| `z-index` | 文字 `z-10` / 色条 `-z-0` | 保证文字在上、色条在下 |
| `transition` | `transition-colors duration-200` | 切换配色时颜色平滑过渡 |
| 颜色来源 | `style.highlightColor` | 每套预设各不相同（见第 3 节配色表） |

**关键代码（简化）**

```tsx
const trimmedHighlight = highlightText?.trim();
if (!trimmedHighlight) return quote;

const index = quote.indexOf(trimmedHighlight);
if (index === -1) return quote;

const before = quote.slice(0, index);
const match = quote.slice(index, index + trimmedHighlight.length);
const after = quote.slice(index + trimmedHighlight.length);

return (
  <>
    {before}
    <span className="relative inline-block z-0 px-[1px]">
      <span className="relative z-10">{match}</span>
      <span
        aria-hidden="true"
        className="absolute left-[-2px] right-[-2px] bottom-[2px] h-[38%] -z-0 rounded-[2px] transition-colors duration-200"
        style={{ backgroundColor: style.highlightColor }}
      />
    </span>
    {after}
  </>
);
```

**复用要点 / 边界情况**

- 高亮词必须**完全包含**在金句里才生效；大小写敏感；多处出现只标记第一处。
- 空字符串或纯空格视为不高亮。
- 色条用 `aria-hidden="true"` 标记为装饰元素，屏幕阅读器只朗读金句本身。
- 深色配色（深空曜石）的 `highlightColor` 是半透明蓝 `rgba(10,132,255,0.55)`，在深底上依然可见。
- 这套实现不依赖额外库；迁移到其他 React 项目只需带上 Tailwind 类名与 `highlightColor` 色值。

---

## 6. 交互与动效

| 对象 | 行为 |
| --- | --- |
| 卡片入场 | `opacity 0→1`、`y 16→0`、`duration 0.35s`、`delay = min(index * 0.03, 0.24)s`、缓动 `[0.16, 1, 0.3, 1]` |
| 卡片退场 | `opacity 0`、`scale 0.96` |
| 卡片 hover | 阴影加深；封面 `scale-[1.01]`，300ms，缓动 `cubic-bezier(0.16,1,0.3,1)` |
| 快捷按钮显隐 | 手机端常显 `opacity-90`；sm 及以上默认隐藏，hover 或键盘聚焦时显示；已收藏 / 已复制时保持常亮 |
| 复制按钮 | `whileTap scale 0.88`，成功后显示绿色对勾 `text-[#34C759]` |
| 收藏按钮 | 收藏时播放 `scale [1, 1.18, 1]`（250ms），爱心填充 `#FF3B30` |
| 配色切换 | `transition-colors duration-300` |
| 键盘可达 | 卡片可 Tab 聚焦，Enter / Space 打开详情，焦点环 `ring-2 #0071E3` |

---

## 7. 组件接口与复用示例

### QuoteCover props

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `quote` | `string` | 必填 | 封面金句 |
| `highlightText` | `string?` | — | 要高亮的词组 |
| `styleId` | `CardStyleId` | 必填 | 预设配色 id |
| `heightPreset` | `'compact'｜'standard'｜'tall'` | `'standard'` | 卡片高度 |
| `size` | `'feed'｜'modal'｜'preview'` | `'feed'` | 展示场景 |
| `children` | `ReactNode` | — | 叠加在封面右上角的内容（快捷按钮） |

```tsx
<QuoteCover
  quote="把一句平淡的日常感慨，改写成让人忍不住停下来点赞的瞬间。"
  highlightText="忍不住停下来"
  styleId="lemon-note"
  heightPreset="standard"
  size="feed"
/>
```

### StylePicker props

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `value` | `CardStyleId` | 当前选中的风格 id |
| `onChange` | `(styleId: CardStyleId) => void` | 选中回调 |

缩略图用 2/3 列网格（sm 起 3 列）；选中态为 `border-[#0071E3] ring-2 ring-[#0071E3]/20`，并显示蓝色对勾圆标。

### PromptMasonryCard props

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `prompt` | `PromptCard` | 卡片数据 |
| `isFavorited` | `boolean` | 是否已收藏 |
| `isCopied` | `boolean` | 是否处于刚复制状态 |
| `onSelect` | `(prompt) => void` | 点击卡片打开详情 |
| `onCopy` | `(prompt, event) => void` | 快捷复制 |
| `onToggleFavorite` | `(id, event) => void` | 快捷收藏 |
| `index` | `number` | 用于入场动画错峰 |

---

## 8. 扩展配色机制设计方案（自选主色 + 随机配色）

> 本节是**设计方案**，尚未实现。目标是解决「只有 6 套预设、颜色不够用」的问题，同时保持现有视觉规范不变。

### 8.1 三种取色模式

| 模式 | 用户操作 | 系统行为 |
| --- | --- | --- |
| 预设 | 从现有 6 套中选 | 直接使用 `CARD_STYLES` 中的色值（行为不变） |
| 自选主色（推荐方案） | 用取色器选**一个**主色 | 按下方算法自动推导出背景/边框/正文/强调/高亮五色，并校验对比度 |
| 系统随机 | 点击「随机配色」 | 随机生成主色后套用同一套推导算法；提供「换一个」重抽 |

只让用户选一个主色，是为了避免「五色都要调」的高门槛，同时由算法保证可读性。

### 8.2 主色推导算法（建议基于 HSL）

设主色色相为 `H`（0–360）、饱和度 `S`、明度 `L`。推导分为浅色与深色两套：

| 色位 | 浅色模式推导 | 深色模式推导 |
| --- | --- | --- |
| `bgColor` | `hsl(H, 55%, 94%)` | `hsl(H, 22%, 13%)` |
| `borderColor` | `hsl(H, 40%, 86%)` | `hsl(H, 18%, 20%)` |
| `textColor` | `hsl(H, 25%, 18%)` | `hsl(H, 15%, 95%)` |
| `accentColor` | `hsl(H, 50%, 72%)` | `hsl(H, 45%, 55%)` |
| `highlightColor` | `hsl((H+180)%360, 75%, 78%)`（互补色） | `hsla((H+180)%360, 70%, 55%, 0.55)` |
| `isDark` | `false` | `true` |

**可读性校验**：计算 `textColor` 与 `bgColor` 的 WCAG 对比度，要求 ≥ 4.5:1；不达标时逐步调暗正文（浅色模式）或调亮正文（深色模式），最多迭代若干次。对比度计算用相对亮度公式 `0.2126R + 0.7152G + 0.0722B`（通道先做 sRGB 线性化），比值 `(L1+0.05)/(L2+0.05)`。

### 8.3 随机生成策略

- 主色色相从预设色相池中随机（建议 `15 / 50 / 150 / 200 / 265 / 320`，分别对应橙、黄、绿、蓝、紫、粉），比全 0–360 随机更容易出好看结果。
- 每套随机配色同时随机决定浅色/深色模式，但深色模式下必须通过上述对比度校验。
- 「换一个」直接重抽主色；可考虑把随机种子写进配置，便于复现同一套颜色。

### 8.4 数据结构调整建议

```ts
interface CardStyleConfig {
  id: string;                  // 预设沿用原 id；自定义用 custom-xxx，随通用 random-xxx
  name: string;
  subtitle?: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  highlightColor: string;
  isDark?: boolean;
  source?: 'preset' | 'custom' | 'random';  // 新增：来源标记
  seedColor?: string;          // 新增：用户选的主色，便于二次编辑
}
```

渲染优先级建议：

1. 卡片若带完整 `styleConfig` 对象，优先使用它；
2. 否则按 `styleId` 从 `CARD_STYLES` 查表；
3. 查不到回退 `lemon-note`（保持现有容错行为）。

这样旧卡片（只有 `styleId`）无需迁移即可继续正常显示。

### 8.5 UI 入口建议

在 `StylePicker` 的风格网格末尾追加两个入口卡片：「自定义颜色」（打开主色取色器）和「随机配色」（一键生成 + 换一个）。选中后与预设风格一样显示蓝色选中环，并把生成的完整配色对象传给预览组件实时渲染。

### 8.6 边界情况

- 用户选接近纯白/纯黑的主色时，推导出的背景可能与页面底色 `#F5F5F7` 太接近——需给封面保留 `borderColor` 以维持边界。
- 深色配色的快捷按钮继续沿用 `isDark` 分支的半透明白样式。
- 自定义/随机配色写入 localStorage 时保存完整色值对象，避免刷新后丢失。
