export type SystemActionKind = 'favorites' | 'toolbox' | 'settings' | 'wallpaper' | 'profile';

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
  kind: 'image' | 'gradient';
  src: string;
  recommendedTheme: 'dark' | 'light';
}

export type SearchEngineId = 'bing' | 'google' | 'baidu' | 'duckduckgo';

export type GridDensity = 'compact' | 'comfortable' | 'spacious';

export interface AppSettings {
  wallpaperId: string;
  customWallpaperUrl: string;
  wallpaperBlur: number;
  wallpaperDim: number;
  showClock: boolean;
  showSearchBar: boolean;
  searchEngine: SearchEngineId;
  openInNewTab: boolean;
  gridDensity: GridDensity;
  tileSize: number;
  surfaceTheme: 'auto' | 'dark' | 'light';
}
