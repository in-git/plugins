import type { AppSettings, BackgroundType, WallpaperOption } from '../types';

export type AppFontFamily = 'default' | 'geometric' | 'serif' | 'mono';
export type SurfaceMode = 'light' | 'dark';

export interface ThemePreset {
  id: string;
  themeKey?: string;
  name: string;
  wallpaperId: string;
  wallpaperName: string;
  wallpaperSubtitle: string;
  wallpaperUrl: string;
  wallpaperBrightness: number;
  backgroundType: BackgroundType;
  videoCoverUrl: string;
  videoUrl: string;
  accentColor: string;
  secondaryColor: string;
  fontFamily: AppFontFamily;
  fontUrl: string;
  searchSurface: string;
  screenBarSurface: string;
  surfaceMode: SurfaceMode;
  surfaceTextColor: string;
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

export const FONT_SIZE_ADJUST: Record<AppFontFamily, number> = {
  default: 0.52,
  geometric: 0.52,
  serif: 0.48,
  mono: 0.55,
};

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

export function mergeThemePresets(base: ThemePreset[], extra: ThemePreset[]): ThemePreset[] {
  const merged = new Map<string, ThemePreset>();
  for (const preset of base) merged.set(preset.id, preset);
  for (const preset of extra) merged.set(preset.id, preset);
  return [...merged.values()];
}

export function getDefaultThemePreset(presets: ThemePreset[]): ThemePreset | undefined {
  return [...presets].sort(
    (a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0) || a.name.localeCompare(b.name, 'zh-CN')
  )[0];
}

export function themePresetToSettings(preset: ThemePreset): Partial<AppSettings> {
  return {
    themePresetId: preset.id,
    wallpaperId: preset.wallpaperId,
    wallpaperUrl: preset.wallpaperUrl,
    wallpaperBrightness: preset.wallpaperBrightness,
    backgroundType: preset.backgroundType,
    videoCoverUrl: preset.videoCoverUrl,
    videoUrl: preset.videoUrl,
    accentColor: preset.accentColor,
    secondaryColor: preset.secondaryColor,
    fontFamily: preset.fontFamily,
    fontUrl: preset.fontUrl,
    searchSurface: preset.searchSurface,
    screenBarSurface: preset.screenBarSurface,
    surfaceMode: preset.surfaceMode,
    surfaceTextColor: preset.surfaceTextColor,
  };
}
