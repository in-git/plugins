import {
  type AppFontFamily,
  type SurfaceMode,
  type ThemePreset,
} from '../data/themePresets';
import type { BackgroundType, WallpaperOption } from '../types';
import { STRAPI_ORIGIN } from './authApi';
const PUBLIC_THEMES_PATH = '/site-admin/public/themes';
const PUBLIC_WALLPAPERS_PATH = '/site-admin/public/wallpapers';
const DEFAULT_WALLPAPER_CATEGORY = '默认';
const WALLPAPERS_CACHE_KEY = 'wenlong_home_default_wallpapers_v2';
const DYNAMIC_WALLPAPERS_CACHE_KEY = 'wenlong_home_dynamic_wallpapers_v1';
const WALLPAPERS_CACHE_TTL = 6 * 60 * 60 * 1000;
export const WALLPAPER_PAGE_SIZE = 15;
const MINIO_HOST = 'a75a497797d64d90f.app.workbuddy.host';
const MINIO_SHARE_CODE = '267RZL5VS3';

interface BackendTheme {
  id?: string | number | null;
  documentId?: string | null;
  wallpaperId?: string | null;
  wallpaperName?: string | null;
  wallpaperSubtitle?: string | null;
  wallpaperUrl?: string | null;
  wallpaperBrightness?: number | null;
  backgroundType?: string | null;
  videoCoverUrl?: string | null;
  videoUrl?: string | null;
  accentColor?: string | null;
  secondaryColor?: string | null;
  fontFamily?: string | null;
  fontUrl?: string | null;
  searchSurface?: string | null;
  screenBarSurface?: string | null;
  surfaceMode?: string | null;
  surfaceTextColor?: string | null;
  orderNum?: number | null;
}

interface PublicThemesResponse {
  results?: BackendTheme[];
}

interface BackendWallpaper {
  documentId?: string | null;
  title?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  thumbUrl?: string | null;
  mime?: string | null;
  type?: string | null;
  width?: number | null;
  height?: number | null;
}

interface PublicWallpapersResponse {
  results?: BackendWallpaper[];
  pagination?: {
    page?: number;
    pageSize?: number;
    total?: number;
    pageCount?: number;
  };
}

const cleanText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export const resolveMediaUrl = (value: string): string => {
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

const normalizeSurfaceMode = (mode: string | null | undefined): SurfaceMode =>
  mode === 'light' ? 'light' : 'dark';

const normalizeBrightness = (value: number | null | undefined): number => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return 100;
  return Math.min(100, Math.max(50, Math.round(Number(value))));
};

export const normalizeSurfaceTextColor = (
  color: string | null | undefined,
  mode: SurfaceMode
): string => {
  const canonical = mode === 'light' ? '#000000' : '#ffffff';
  const text = cleanText(color).toLowerCase();
  return text === canonical ? text : canonical;
};

export function normalizeThemePreset(raw: unknown): ThemePreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as BackendTheme;
  const id = cleanText(item.documentId) || cleanText(item.id);
  if (!id) return null;
  const searchSurface = cleanText(item.searchSurface) || 'rgba(15, 23, 42, 0.55)';
  const surfaceMode = normalizeSurfaceMode(item.surfaceMode);
  const surfaceTextColor = normalizeSurfaceTextColor(item.surfaceTextColor, surfaceMode);

  return {
    id,
    wallpaperId: cleanText(item.wallpaperId) || id,
    wallpaperName: cleanText(item.wallpaperName) || id,
    wallpaperSubtitle: cleanText(item.wallpaperSubtitle),
    wallpaperUrl: resolveMediaUrl(cleanText(item.wallpaperUrl)),
    wallpaperBrightness: normalizeBrightness(item.wallpaperBrightness),
    backgroundType: normalizeBackgroundType(item.backgroundType),
    videoCoverUrl: resolveMediaUrl(cleanText(item.videoCoverUrl)),
    videoUrl: resolveMediaUrl(cleanText(item.videoUrl)),
    accentColor: cleanText(item.accentColor) || '#3b82f6',
    secondaryColor: cleanText(item.secondaryColor) || '#38bdf8',
    fontFamily: normalizeFontFamily(item.fontFamily),
    fontUrl: resolveMediaUrl(cleanText(item.fontUrl)),
    searchSurface,
    screenBarSurface: cleanText(item.screenBarSurface) || 'rgba(2, 6, 23, 0.40)',
    surfaceMode,
    surfaceTextColor,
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
    (a, b) => (a.orderNum ?? 0) - (b.orderNum ?? 0) || a.id.localeCompare(b.id)
  );
}

export interface WallpaperPage {
  items: WallpaperOption[];
  page: number;
  pageCount: number;
  total: number;
}

export interface DefaultWallpapersCache extends WallpaperPage {
  updatedAt: number;
  fresh: boolean;
}

function readCachedWallpapers(key: string): DefaultWallpapersCache | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      updatedAt?: unknown;
      items?: unknown;
      page?: unknown;
      pageCount?: unknown;
      total?: unknown;
    };
    if (typeof parsed.updatedAt !== 'number' || !Array.isArray(parsed.items)) return null;
    const items = parsed.items.filter(
      (item): item is WallpaperOption =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as WallpaperOption).id === 'string' &&
        typeof (item as WallpaperOption).src === 'string'
    );
    return {
      items,
      page: Math.max(1, Number(parsed.page) || 1),
      pageCount: Math.max(1, Number(parsed.pageCount) || 1),
      total: Number(parsed.total) || items.length,
      updatedAt: parsed.updatedAt,
      fresh: Date.now() - parsed.updatedAt < WALLPAPERS_CACHE_TTL,
    };
  } catch {
    return null;
  }
}

export const getCachedDefaultWallpapers = (): DefaultWallpapersCache | null =>
  readCachedWallpapers(WALLPAPERS_CACHE_KEY);

export const getCachedDynamicWallpapers = (): DefaultWallpapersCache | null =>
  readCachedWallpapers(DYNAMIC_WALLPAPERS_CACHE_KEY);

function saveCachedWallpapers(key: string, page: WallpaperPage): void {
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ ...page, updatedAt: Date.now() })
    );
  } catch {
    // 本地存储不可用时仅使用内存中的结果
  }
}

const VIDEO_URL_PATTERN = /\.(mp4|webm|mov|mkv|avi|m4v|mpeg|mpg|ogv|3gp|flv|wmv|ts)$/i;

const isVideoWallpaper = (item: BackendWallpaper): boolean =>
  cleanText(item.type).toLowerCase() === 'dynamic' ||
  cleanText(item.mime).toLowerCase().startsWith('video/') ||
  VIDEO_URL_PATTERN.test(cleanText(item.imageUrl).split(/[?#]/)[0]);

const requestWallpapers = async (
  params: URLSearchParams,
  signal?: AbortSignal,
  dynamic = false
): Promise<WallpaperPage> => {
  const base = import.meta.env.DEV
    ? PUBLIC_WALLPAPERS_PATH
    : `${STRAPI_ORIGIN}${PUBLIC_WALLPAPERS_PATH}`;
  const response = await fetch(`${base}?${params}`, { signal });
  if (!response.ok) throw new Error(`壁纸接口请求失败（${response.status}）`);
  const payload = (await response.json()) as PublicWallpapersResponse;
  const list = Array.isArray(payload.results) ? payload.results : [];
  const items = list
    .map((item): WallpaperOption | null => {
      const id = cleanText(item.documentId);
      if (!id) return null;
      const width = Number(item.width) || 0;
      const height = Number(item.height) || 0;
      const subtitle = width && height ? `${width}×${height}` : '';
      const name = cleanText(item.title) || '未命名壁纸';
      if (dynamic) {
        if (!isVideoWallpaper(item)) return null;
        const videoUrl = resolveMediaUrl(cleanText(item.imageUrl));
        const cover = resolveMediaUrl(cleanText(item.thumbUrl));
        if (!videoUrl) return null;
        return {
          id,
          name,
          subtitle,
          kind: 'video',
          src: cover,
          thumbSrc: cover || undefined,
          videoUrl,
        };
      }
      const src = resolveMediaUrl(cleanText(item.imageUrl));
      if (!src) return null;
      return {
        id,
        name,
        subtitle,
        kind: 'image',
        src,
        thumbSrc: resolveMediaUrl(cleanText(item.thumbUrl)) || undefined,
      };
    })
    .filter((item): item is WallpaperOption => item !== null);
  return {
    items,
    page: Math.max(1, Number(params.get('page')) || 1),
    pageCount: Math.max(1, Number(payload.pagination?.pageCount) || 1),
    total: Number(payload.pagination?.total) || items.length,
  };
};

export async function fetchRemoteWallpapers(
  page = 1,
  signal?: AbortSignal
): Promise<WallpaperPage> {
  const params = new URLSearchParams({
    category: DEFAULT_WALLPAPER_CATEGORY,
    page: String(page),
    pageSize: String(WALLPAPER_PAGE_SIZE),
  });
  const result = await requestWallpapers(params, signal);
  if (page === 1 && result.items.length > 0) saveCachedWallpapers(WALLPAPERS_CACHE_KEY, result);
  return result;
}

export async function fetchDynamicWallpapers(
  page = 1,
  signal?: AbortSignal
): Promise<WallpaperPage> {
  const params = new URLSearchParams({
    type: 'dynamic',
    page: String(page),
    pageSize: String(WALLPAPER_PAGE_SIZE),
  });
  const result = await requestWallpapers(params, signal, true);
  if (page === 1 && result.items.length > 0) {
    saveCachedWallpapers(DYNAMIC_WALLPAPERS_CACHE_KEY, result);
  }
  return result;
}
