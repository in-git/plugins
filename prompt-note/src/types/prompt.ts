export type CardStyleId =
  | 'lemon-note'
  | 'apple-frost'
  | 'matcha-mist'
  | 'lavender-ink'
  | 'peach-paper'
  | 'obsidian-pro';

export type CardHeightPreset = 'compact' | 'standard' | 'tall';

/** 分类名称；内置 6 项见 PROMPT_CATEGORIES，后台可新增任意名称 */
export type PromptCategory = string;

/** 用户自定义分类，仅创建者可见 */
export interface UserCategoryItem {
  id: string;
  name: string;
  sortOrder: number;
  usageCount: number;
}

export interface CardStyleConfig {
  id: string;
  name: string;
  subtitle?: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  highlightColor: string;
  isDark?: boolean;
  source?: 'preset' | 'custom' | 'random';
  seedColor?: string;
}

export interface PromptCard {
  id: string;
  title: string;
  description: string;
  coverQuote: string;
  highlightText?: string;
  promptContent: string;
  categories: PromptCategory[];
  styleId: CardStyleId;
  heightPreset: CardHeightPreset;
  createdAt: number;
  updatedAt: number;
  isVisible: boolean;
  isCustom?: boolean;
  /** 后端卡片的归属用户 ID；为空表示管理员创建的广场卡片 */
  ownerId?: string | null;
  /** 自定义/随机配色的完整色值；有值时优先于 styleId */
  styleConfig?: CardStyleConfig;
  /** {{变量名}} 的默认值，详情页填空时预填 */
  variableDefaults?: Record<string, string>;
  /** 封面底图：前端压缩后的 WebP data URL（base64） */
  coverImage?: string;
  /** 封面明暗：light 用深字，dark 用浅字；旧卡片缺省时渲染端取样 */
  coverTone?: 'light' | 'dark';
  /** 卡片级首页推荐开关：与 isVisible 独立，仅影响首页板块内优先展示 */
  isRecommended: boolean;
}

/** 首页栏目配置：绑定一组标签（专题），展示这些标签下的代表卡片 */
export interface HomeSection {
  id: string;
  name: string;
  /** 兼容字段，等于 categories 的首元素，供旧版接口读取 */
  category: PromptCategory;
  /** 栏目包含的标签名列表；一个标签只能归属一个栏目 */
  categories: PromptCategory[];
  sortOrder: number;
  createdAt?: number;
}

export interface CreatePromptPayload {
  title: string;
  description: string;
  coverQuote: string;
  highlightText?: string;
  promptContent: string;
  categories: PromptCategory[];
  styleId: CardStyleId;
  heightPreset: CardHeightPreset;
  styleConfig?: CardStyleConfig;
  variableDefaults?: Record<string, string>;
  /** 图片模式下的封面底图（WebP data URL） */
  coverImage?: string;
  /** 图片明暗，自动决定标题文字颜色 */
  coverTone?: 'light' | 'dark';
  isVisible?: boolean;
  isRecommended?: boolean;
}
