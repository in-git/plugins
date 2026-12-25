import type { BackgroundType, WallpaperOption } from '../types';

export type AppFontFamily = 'default' | 'geometric' | 'serif' | 'mono';

export interface ThemePreset {
  id: string;
  name: string;
  wallpaperId: string;
  wallpaperName: string;
  wallpaperSubtitle: string;
  wallpaperUrl: string;
  backgroundType: BackgroundType;
  videoCoverUrl: string;
  videoUrl: string;
  accentColor: string;
  secondaryColor: string;
  fontFamily: AppFontFamily;
  fontUrl: string;
  searchSurface: string;
  screenBarSurface: string;
  orderNum?: number;
}

export const REMOTE_FONT_FAMILY = 'AppThemeFont';

export const FONT_STACKS: Record<AppFontFamily, string> = {
  default:
    '"Plus Jakarta Sans", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif',
  geometric:
    '"Bahnschrift", "Avenir Next", "Century Gothic", "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: '"Georgia", "Songti SC", "Noto Serif SC", "SimSun", serif',
  mono: '"JetBrains Mono", "Cascadia Code", "Consolas", "Courier New", monospace',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'alpine-blue',
    name: 'Nord 冰蓝',
    wallpaperId: 'alpine-mist',
    wallpaperName: '晨雾山脊',
    wallpaperSubtitle: '冷调阿尔卑斯山峦',
    wallpaperUrl: 'https://picsum.photos/id/1036/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#5e81ac',
    secondaryColor: '#88c0d0',
    fontFamily: 'default',
    fontUrl: '',
    searchSurface: 'rgba(46, 52, 64, 0.68)',
    screenBarSurface: 'rgba(59, 66, 82, 0.52)',
  },
  {
    id: 'obsidian-violet',
    name: 'Dracula 莓紫',
    wallpaperId: 'obsidian-waves',
    wallpaperName: '曜石丝绸',
    wallpaperSubtitle: '深邃暗调等高线',
    wallpaperUrl: 'https://picsum.photos/id/384/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#8b5cf6',
    secondaryColor: '#d8b4fe',
    fontFamily: 'geometric',
    fontUrl: '',
    searchSurface: 'rgba(54, 40, 76, 0.68)',
    screenBarSurface: 'rgba(74, 56, 102, 0.52)',
  },
  {
    id: 'coastal-teal',
    name: 'Solarized 深海',
    wallpaperId: 'coastal-horizon',
    wallpaperName: '静谧海平线',
    wallpaperSubtitle: '北欧暮色微光',
    wallpaperUrl: 'https://picsum.photos/id/447/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#0f766e',
    secondaryColor: '#5eead4',
    fontFamily: 'serif',
    fontUrl: '',
    searchSurface: 'rgba(10, 56, 58, 0.68)',
    screenBarSurface: 'rgba(18, 74, 76, 0.52)',
  },
  {
    id: 'architectural-amber',
    name: 'Gruvbox 暖木',
    wallpaperId: 'architectural-light',
    wallpaperName: '建筑晨光',
    wallpaperSubtitle: '浅灰清水混凝土与洞石',
    wallpaperUrl: 'https://picsum.photos/id/1076/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#d97706',
    secondaryColor: '#fbbf24',
    fontFamily: 'default',
    fontUrl: '',
    searchSurface: 'rgba(60, 40, 26, 0.68)',
    screenBarSurface: 'rgba(82, 56, 36, 0.52)',
  },
  {
    id: 'slate-steel',
    name: 'Primer 赤红',
    wallpaperId: 'pure-slate',
    wallpaperName: '极简深灰',
    wallpaperSubtitle: '无干扰纯净暗面',
    wallpaperUrl: 'radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 55%, #090d16 100%)',
    backgroundType: 'gradient',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#d32f3f',
    secondaryColor: '#ff8a80',
    fontFamily: 'mono',
    fontUrl: '',
    searchSurface: 'rgba(64, 30, 34, 0.68)',
    screenBarSurface: 'rgba(88, 42, 48, 0.52)',
  },
  {
    id: 'paper-rose',
    name: 'Catppuccin 玫瑰',
    wallpaperId: 'warm-paper',
    wallpaperName: '素净纸白',
    wallpaperSubtitle: '柔和浅调工作台',
    wallpaperUrl: 'radial-gradient(circle at 80% 15%, #f8fafc 0%, #eef2f6 55%, #e2e8f0 100%)',
    backgroundType: 'gradient',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#c83e6d',
    secondaryColor: '#f9a8d4',
    fontFamily: 'serif',
    fontUrl: '',
    searchSurface: 'rgba(62, 34, 50, 0.68)',
    screenBarSurface: 'rgba(86, 48, 68, 0.52)',
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night 森绿',
    wallpaperId: 'obsidian-waves',
    wallpaperName: '曜石丝绸',
    wallpaperSubtitle: '深邃暗调等高线',
    wallpaperUrl: 'https://picsum.photos/id/384/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#15803d',
    secondaryColor: '#7ee787',
    fontFamily: 'mono',
    fontUrl: '',
    searchSurface: 'rgba(22, 52, 38, 0.68)',
    screenBarSurface: 'rgba(32, 74, 54, 0.52)',
  },
  {
    id: 'material-you',
    name: 'Material 3 琥珀',
    wallpaperId: 'alpine-mist',
    wallpaperName: '晨雾山脊',
    wallpaperSubtitle: '冷调阿尔卑斯山峦',
    wallpaperUrl: 'https://picsum.photos/id/1036/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#b8860b',
    secondaryColor: '#f7dc6f',
    fontFamily: 'default',
    fontUrl: '',
    searchSurface: 'rgba(56, 48, 24, 0.68)',
    screenBarSurface: 'rgba(76, 66, 34, 0.52)',
  },
  {
    id: 'ant-design',
    name: 'Ant Design 青柠',
    wallpaperId: 'pure-slate',
    wallpaperName: '极简深灰',
    wallpaperSubtitle: '无干扰纯净暗面',
    wallpaperUrl: 'radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 55%, #090d16 100%)',
    backgroundType: 'gradient',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#4d7c0f',
    secondaryColor: '#bef264',
    fontFamily: 'default',
    fontUrl: '',
    searchSurface: 'rgba(38, 52, 24, 0.68)',
    screenBarSurface: 'rgba(54, 74, 34, 0.52)',
  },
  {
    id: 'catppuccin-macchiato',
    name: 'Catppuccin 焦糖',
    wallpaperId: 'warm-paper',
    wallpaperName: '素净纸白',
    wallpaperSubtitle: '柔和浅调工作台',
    wallpaperUrl: 'radial-gradient(circle at 80% 15%, #f8fafc 0%, #eef2f6 55%, #e2e8f0 100%)',
    backgroundType: 'gradient',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#9e5137',
    secondaryColor: '#d9a58c',
    fontFamily: 'serif',
    fontUrl: '',
    searchSurface: 'rgba(54, 40, 32, 0.68)',
    screenBarSurface: 'rgba(74, 56, 44, 0.52)',
  },
  {
    id: 'one-dark',
    name: 'One Dark 洋红',
    wallpaperId: 'alpine-mist',
    wallpaperName: '晨雾山脊',
    wallpaperSubtitle: '冷调阿尔卑斯山峦',
    wallpaperUrl: 'https://picsum.photos/id/1036/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#b026c9',
    secondaryColor: '#f0abfc',
    fontFamily: 'mono',
    fontUrl: '',
    searchSurface: 'rgba(58, 30, 66, 0.68)',
    screenBarSurface: 'rgba(80, 42, 90, 0.52)',
  },
  {
    id: 'shadcn-slate',
    name: 'shadcn 石板',
    wallpaperId: 'coastal-horizon',
    wallpaperName: '静谧海平线',
    wallpaperSubtitle: '北欧暮色微光',
    wallpaperUrl: 'https://picsum.photos/id/447/1920/1080',
    backgroundType: 'image',
    videoCoverUrl: '',
    videoUrl: '',
    accentColor: '#52525b',
    secondaryColor: '#e4e4e7',
    fontFamily: 'geometric',
    fontUrl: '',
    searchSurface: 'rgba(30, 30, 34, 0.68)',
    screenBarSurface: 'rgba(45, 45, 50, 0.52)',
  },
];

export const DEFAULT_THEME_PRESET = THEME_PRESETS[0];

export function getThemePreset(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((preset) => preset.id === id);
}

export function getWallpapersFromPresets(presets: ThemePreset[]): WallpaperOption[] {
  const seen = new Set<string>();
  const wallpapers: WallpaperOption[] = [];
  for (const preset of presets) {
    if (seen.has(preset.wallpaperId)) continue;
    seen.add(preset.wallpaperId);
    wallpapers.push({
      id: preset.wallpaperId,
      name: preset.wallpaperName || preset.name,
      subtitle: preset.wallpaperSubtitle,
      kind: preset.backgroundType === 'gradient' ? 'gradient' : 'image',
      src: preset.wallpaperUrl,
    });
  }
  return wallpapers;
}

export const BUILT_IN_WALLPAPERS = getWallpapersFromPresets(THEME_PRESETS);

export function mergeThemePresets(base: ThemePreset[], extra: ThemePreset[]): ThemePreset[] {
  const merged = new Map<string, ThemePreset>();
  for (const preset of base) merged.set(preset.id, preset);
  for (const preset of extra) merged.set(preset.id, preset);
  return [...merged.values()];
}
