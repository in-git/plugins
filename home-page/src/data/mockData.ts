import {
  AppSettings,
  DesktopItem,
  SearchEngineId,
  SystemActionItem,
  WallpaperOption,
} from '../types';

export const BUILT_IN_WALLPAPERS: WallpaperOption[] = [
  {
    id: 'alpine-mist',
    name: '晨雾山脊',
    subtitle: '冷调阿尔卑斯山峦',
    kind: 'image',
    src: './assets/images/wallpaper_alpine_mist_1795852578493.jpg',
    recommendedTheme: 'dark',
  },
  {
    id: 'obsidian-waves',
    name: '曜石丝绸',
    subtitle: '深邃暗调等高线',
    kind: 'image',
    src: './assets/images/wallpaper_obsidian_waves_1795852578808.jpg',
    recommendedTheme: 'dark',
  },
  {
    id: 'coastal-horizon',
    name: '静谧海平线',
    subtitle: '北欧暮色微光',
    kind: 'image',
    src: './assets/images/wallpaper_coastal_horizon_1795852579274.jpg',
    recommendedTheme: 'dark',
  },
  {
    id: 'architectural-light',
    name: '建筑晨光',
    subtitle: '浅灰清水混凝土与洞石',
    kind: 'image',
    src: './assets/images/wallpaper_architectural_light_1795852578754.jpg',
    recommendedTheme: 'light',
  },
  {
    id: 'pure-slate',
    name: '极简深灰',
    subtitle: '无干扰纯净暗面',
    kind: 'gradient',
    src: 'radial-gradient(circle at 20% 20%, #1e293b 0%, #0f172a 55%, #090d16 100%)',
    recommendedTheme: 'dark',
  },
  {
    id: 'warm-paper',
    name: '素净纸白',
    subtitle: '柔和浅调工作台',
    kind: 'gradient',
    src: 'radial-gradient(circle at 80% 15%, #f8fafc 0%, #eef2f6 55%, #e2e8f0 100%)',
    recommendedTheme: 'light',
  },
];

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
  wallpaperId: 'alpine-mist',
  customWallpaperUrl: '',
  wallpaperBlur: 0,
  wallpaperDim: 22,
  showClock: true,
  showSearchBar: true,
  searchEngine: 'bing',
  openInNewTab: true,
  gridDensity: 'comfortable',
  tileSize: 72,
  surfaceTheme: 'auto',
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
