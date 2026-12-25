import { AppSettings, DesktopItem, SearchEngineId, SystemActionItem } from '../types';
import { DEFAULT_THEME_PRESET } from './themePresets';

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { name: string; placeholder: string; buildUrl: (q: string) => string }
> = {
  bing: {
    name: 'Bing',
    placeholder: '使用 Bing 搜索网页，或输入网址直接访问...',
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  google: {
    name: 'Google',
    placeholder: '使用 Google 搜索网页，或输入网址...',
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  baidu: {
    name: '百度',
    placeholder: '使用百度搜索，或输入网址...',
    buildUrl: (q) => `https://www.baidu.com/s?wd=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    name: 'DuckDuckGo',
    placeholder: '使用 DuckDuckGo 隐私搜索...',
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  wallpaperId: DEFAULT_THEME_PRESET.wallpaperId,
  customWallpaperUrl: '',
  wallpaperBlur: 0,
  wallpaperDim: 22,
  showClock: true,
  showSearchBar: true,
  searchEngine: 'bing',
  openInNewTab: true,
  gridDensity: 'comfortable',
  tileSize: 72,
  themePresetId: DEFAULT_THEME_PRESET.id,
  accentColor: DEFAULT_THEME_PRESET.accentColor,
  secondaryColor: DEFAULT_THEME_PRESET.secondaryColor,
  fontFamily: DEFAULT_THEME_PRESET.fontFamily,
  fontUrl: DEFAULT_THEME_PRESET.fontUrl,
  searchSurface: DEFAULT_THEME_PRESET.searchSurface,
  screenBarSurface: DEFAULT_THEME_PRESET.screenBarSurface,
  backgroundType: DEFAULT_THEME_PRESET.backgroundType,
  wallpaperUrl: DEFAULT_THEME_PRESET.wallpaperUrl,
  videoCoverUrl: DEFAULT_THEME_PRESET.videoCoverUrl,
  videoUrl: DEFAULT_THEME_PRESET.videoUrl,
};

export const DEFAULT_SYSTEM_ACTIONS: SystemActionItem[] = [
  {
    id: 'action-favorites',
    type: 'action',
    action: 'favorites',
    title: '收藏夹',
    createdAt: 1700000000100,
  },
  {
    id: 'action-toolbox',
    type: 'action',
    action: 'toolbox',
    title: '文龙工具箱',
    createdAt: 1700000000250,
  },
  {
    id: 'action-wallpaper',
    type: 'action',
    action: 'wallpaper',
    title: '壁纸',
    createdAt: 1700000000400,
  },
  {
    id: 'action-profile',
    type: 'action',
    action: 'profile',
    title: '个人中心',
    createdAt: 1700000000450,
  },
  {
    id: 'action-settings',
    type: 'action',
    action: 'settings',
    title: '桌面设置',
    createdAt: 1700000000500,
  },
];

export const INITIAL_DESKTOP_ITEMS: DesktopItem[] = [
  ...DEFAULT_SYSTEM_ACTIONS,
];
