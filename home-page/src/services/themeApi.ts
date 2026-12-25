import type { AppFontFamily, ThemePreset } from '../data/themePresets';
import type { BackgroundType } from '../types';

const STRAPI_ORIGIN = 'http://127.0.0.1:1337';
const PUBLIC_THEMES_PATH = '/site-admin/public/themes';
const MINIO_HOST = 'a75a497797d64d90f.app.workbuddy.host';
const MINIO_SHARE_CODE = '267RZL5VS3';

interface BackendTheme {
  id?: string | number | null;
  documentId?: string | null;
  name?: string | null;
  wallpaperId?: string | null;
  wallpaperName?: string | null;
  wallpaperSubtitle?: string | null;
  wallpaperUrl?: string | null;
  backgroundType?: string | null;
  videoCoverUrl?: string | null;
  videoUrl?: string | null;
  accentColor?: string | null;
  secondaryColor?: string | null;
  fontFamily?: string | null;
  fontUrl?: string | null;
  searchSurface?: string | null;
  screenBarSurface?: string | null;
  orderNum?: number | null;
}

interface PublicThemesResponse {
  results?: BackendTheme[];
}

const cleanText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const resolveMediaUrl = (value: string): string => {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.hostname === MINIO_HOST && !url.searchParams.has('sharecode')) {
      url.searchParams.set('sharecode', MINIO_SHARE_CODE);
    }
    return url.toString();
  } catch {
    return value;
  }
};

const normalizeBackgroundType = (value: unknown): BackgroundType =>
  value === 'video' || value === 'gradient' || value === 'image' ? value : 'image';

const normalizeFontFamily = (value: unknown): AppFontFamily =>
  value === 'geometric' || value === 'serif' || value === 'mono' ? value : 'default';

export function normalizeThemePreset(raw: unknown): ThemePreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as BackendTheme;
  const id = cleanText(item.documentId) || cleanText(item.id) || cleanText(item.name);
  const name = cleanText(item.name);
  if (!id || !name) return null;

  return {
    id,
    name,
    wallpaperId: cleanText(item.wallpaperId) || id,
    wallpaperName: cleanText(item.wallpaperName) || name,
    wallpaperSubtitle: cleanText(item.wallpaperSubtitle),
    wallpaperUrl: resolveMediaUrl(cleanText(item.wallpaperUrl)),
    backgroundType: normalizeBackgroundType(item.backgroundType),
    videoCoverUrl: resolveMediaUrl(cleanText(item.videoCoverUrl)),
    videoUrl: resolveMediaUrl(cleanText(item.videoUrl)),
    accentColor: cleanText(item.accentColor) || '#3b82f6',
    secondaryColor: cleanText(item.secondaryColor) || '#38bdf8',
    fontFamily: normalizeFontFamily(item.fontFamily),
    fontUrl: resolveMediaUrl(cleanText(item.fontUrl)),
    searchSurface: cleanText(item.searchSurface) || 'rgba(15, 23, 42, 0.55)',
    screenBarSurface: cleanText(item.screenBarSurface) || 'rgba(2, 6, 23, 0.40)',
    orderNum: Number(item.orderNum) || 0,
  };
}

export function normalizeThemePresets(raw: unknown): ThemePreset[] {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as PublicThemesResponse).results)
      ? ((raw as PublicThemesResponse).results as unknown[])
      : [];
  return list.map(normalizeThemePreset).filter((item): item is ThemePreset => item !== null);
}

export async function fetchRemoteThemes(signal?: AbortSignal): Promise<ThemePreset[]> {
  const base = import.meta.env.DEV
    ? PUBLIC_THEMES_PATH
    : `${STRAPI_ORIGIN}${PUBLIC_THEMES_PATH}`;
  const response = await fetch(base, { signal });
  if (!response.ok) throw new Error(`主题接口请求失败（${response.status}）`);
  const payload = (await response.json()) as unknown;
  return normalizeThemePresets(payload).sort(
    (a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0) || a.name.localeCompare(b.name, 'zh-CN')
  );
}
