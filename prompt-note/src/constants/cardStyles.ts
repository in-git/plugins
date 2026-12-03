import { CardHeightPreset, CardStyleConfig, CardStyleId, PromptCategory } from '../types/prompt';
import { isExtensionPage } from '../utils/runtime';

export const PROMPT_CATEGORIES: PromptCategory[] = [
  '写作创作',
  '编程开发',
  '效率办公',
  '产品设计',
  '视觉绘画',
  '学习研究',
];

export const CARD_STYLES: Record<CardStyleId, CardStyleConfig> = {
  'lemon-note': {
    id: 'lemon-note',
    name: '暖柠便签',
    subtitle: '经典奶油黄 · 天蓝标记',
    bgColor: '#FCF9D2',
    borderColor: '#EDE8B4',
    textColor: '#3D3B35',
    accentColor: '#EDE080',
    highlightColor: '#84D2F6',
  },
  'apple-frost': {
    id: 'apple-frost',
    name: '极简瓷白',
    subtitle: 'Apple 洁净白 · 晴空蓝',
    bgColor: '#FFFFFF',
    borderColor: '#E5E5EA',
    textColor: '#1D1D1F',
    accentColor: '#D1D1D6',
    highlightColor: '#A5D8FF',
  },
  'matcha-mist': {
    id: 'matcha-mist',
    name: '青岚抹茶',
    subtitle: '柔和鼠尾草 · 暖杏标记',
    bgColor: '#EAF4EC',
    borderColor: '#D1E5D5',
    textColor: '#1E3326',
    accentColor: '#9FD0AC',
    highlightColor: '#FDE08D',
  },
  'lavender-ink': {
    id: 'lavender-ink',
    name: '暮色丁香',
    subtitle: '淡雅紫雾 · 樱粉标记',
    bgColor: '#F3EEFF',
    borderColor: '#E2D8FA',
    textColor: '#2B2244',
    accentColor: '#C5B3F7',
    highlightColor: '#F9B8D9',
  },
  'peach-paper': {
    id: 'peach-paper',
    name: '蜜桃浅纸',
    subtitle: '温润珊瑚 · 湖水青标记',
    bgColor: '#FFF1EA',
    borderColor: '#F5DCD0',
    textColor: '#3B2821',
    accentColor: '#F5BA9C',
    highlightColor: '#9AE6F5',
  },
  'obsidian-pro': {
    id: 'obsidian-pro',
    name: '深空曜石',
    subtitle: 'Pro 深色模式 · 电光蓝',
    bgColor: '#1C1C1E',
    borderColor: '#2C2C2E',
    textColor: '#F5F5F7',
    accentColor: '#48484A',
    highlightColor: 'rgba(10, 132, 255, 0.55)',
    isDark: true,
  },
};

export const CARD_STYLE_LIST: CardStyleConfig[] = Object.values(CARD_STYLES);

export const HEIGHT_PRESET_LABELS: Record<
  CardHeightPreset,
  { label: string; minHeightClass: string; extensionMinHeightClass: string }
> = {
  compact: {
    label: '小卡片',
    minHeightClass: 'min-h-[200px]',
    extensionMinHeightClass: 'min-h-[148px]',
  },
  standard: {
    label: '标准卡片',
    minHeightClass: 'min-h-[360px]',
    extensionMinHeightClass: 'min-h-[264px]',
  },
  tall: {
    label: '大卡片',
    minHeightClass: 'min-h-[560px]',
    extensionMinHeightClass: 'min-h-[480px]',
  },
};

/** 网页与扩展使用不同的封面最小高度 */
export function getCardMinHeightClass(preset: CardHeightPreset): string {
  const config = HEIGHT_PRESET_LABELS[preset];
  return isExtensionPage() ? config.extensionMinHeightClass : config.minHeightClass;
}

const HEIGHT_WEIGHT: Record<CardHeightPreset, number> = {
  compact: 200,
  standard: 360,
  tall: 560,
};

const EXTENSION_HEIGHT_WEIGHT: Record<CardHeightPreset, number> = {
  compact: 148,
  standard: 264,
  tall: 480,
};

/** 瀑布流列高估算权重，与两端封面高度保持一致 */
export function getCardHeightWeight(preset: CardHeightPreset): number {
  return isExtensionPage() ? EXTENSION_HEIGHT_WEIGHT[preset] : HEIGHT_WEIGHT[preset];
}
