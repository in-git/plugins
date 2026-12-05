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
  isVisible?: boolean;
}
