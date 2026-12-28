import type { AppFontFamily, SurfaceMode } from './data/themePresets';

export type SystemActionKind =
  | 'favorites'
  | 'cloud-favorites'
  | 'toolbox'
  | 'settings'
  | 'wallpaper'
  | 'profile';

export interface WebSiteItem {
  id: string;
  type: 'site';
  title: string;
  url: string;
  accentColor?: string;
  createdAt: number;
}

export interface FolderItem {
  id: string;
  type: 'folder';
  name: string;
  items: Array<WebSiteItem | FolderItem>;
  createdAt: number;
  sourceFolderId?: string;
}

export interface SystemActionItem {
  id: string;
  type: 'action';
  action: SystemActionKind;
  title: string;
  createdAt: number;
}

export type DesktopItem = WebSiteItem | FolderItem | SystemActionItem;

export interface VirtualScreen {
  id: string;
  title: string;
  icon: string;
  tint?: string;
  items: DesktopItem[];
  createdAt: number;
}

export interface BookmarkEntry {
  id: string;
  title: string;
  url: string;
  category: string;
  addedAt: string;
  description: string;
  parentId?: string;
  path?: string[];
  source?: 'browser' | 'local';
}

export interface BookmarkFolderEntry {
  id: string;
  name: string;
  path: string[];
  parentId?: string;
}

export interface WallpaperOption {
  id: string;
  name: string;
  subtitle: string;
  kind: 'image' | 'gradient' | 'video';
  src: string;
  thumbSrc?: string;
  videoUrl?: string;
}

export type SearchEngineId = 'bing' | 'google' | 'baidu' | 'duckduckgo';

export type GridDensity = 'compact' | 'comfortable' | 'spacious';

export type BackgroundType = 'image' | 'gradient' | 'video';

export interface AppSettings {
  wallpaperId: string;
  customWallpaperUrl: string;
  wallpaperBlur: number;
  wallpaperDim: number;
  wallpaperBrightness: number;
  wallpaperGrayscale: number;
  showClock: boolean;
  showSearchBar: boolean;
  searchEngine: SearchEngineId;
  openInNewTab: boolean;
  gridDensity: GridDensity;
  tileSize: number;
  fontSize: number;
  themePresetId: string;
  accentColor: string;
  secondaryColor: string;
  fontFamily: AppFontFamily;
  fontUrl: string;
  searchSurface: string;
  screenBarSurface: string;
  surfaceMode: SurfaceMode;
  surfaceTextColor: string;
  backgroundType: BackgroundType;
  wallpaperUrl: string;
  videoCoverUrl: string;
  videoUrl: string;
}
