import type { ThemePreset } from '../data/themePresets';
import type {
  AppSettings,
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  VirtualScreen,
} from '../types';
import { apiRequest } from './authApi';
import type { BrowserBookmarkTreeNode, TrashBookmarkEntry } from './browserBookmarks';
import type { SyncHistory } from './syncHistoryApi';

export interface RemoteHomeConfig {
  found: boolean;
  desktopItems?: DesktopItem[];
  screens?: VirtualScreen[];
  activeScreenId?: string;
  settings?: Partial<AppSettings>;
  themePresets?: ThemePreset[];
  bookmarks?: BookmarkEntry[];
  bookmarkFolders?: BookmarkFolderEntry[];
  trashEntries?: TrashBookmarkEntry[];
  schemaVersion?: number;
  clientUpdatedAt?: number;
  updatedAt?: string | null;
  history?: SyncHistory;
}

export interface HomeConfigPayload {
  desktopItems: DesktopItem[];
  screens?: VirtualScreen[];
  activeScreenId?: string;
  settings: AppSettings;
  themePresets?: ThemePreset[];
  bookmarks?: BookmarkEntry[];
  bookmarkTree?: BrowserBookmarkTreeNode[];
  bookmarkFolders?: BookmarkFolderEntry[];
  trashEntries?: TrashBookmarkEntry[];
  schemaVersion: number;
  clientUpdatedAt: number;
  osType: string;
  browserType: string;
  versionLabel?: string;
}

export function getClientMeta(): { osType: string; browserType: string } {
  const ua = navigator.userAgent.toLowerCase();
  const osType =
    ua.includes('windows') ? 'Windows'
    : ua.includes('iphone') || ua.includes('ipod') ? 'iOS'
    : ua.includes('ipad') ? 'iPadOS'
    : ua.includes('android') ? 'Android'
    : ua.includes('mac os') || ua.includes('macintosh') ? 'macOS'
    : ua.includes('linux') ? 'Linux'
    : (navigator.platform || 'Unknown');
  const browserType =
    ua.includes('edg/') ? 'Edge'
    : ua.includes('opr/') || ua.includes('opera') ? 'Opera'
    : ua.includes('chrome/') ? 'Chrome'
    : ua.includes('firefox/') ? 'Firefox'
    : ua.includes('safari/') ? 'Safari'
    : 'Unknown';
  return { osType: osType.slice(0, 100), browserType: browserType.slice(0, 100) };
}

export function fetchHomeConfig(token: string): Promise<RemoteHomeConfig> {
  return apiRequest<RemoteHomeConfig>('/site-admin/public/home-config', {}, token);
}

export function saveHomeConfig(
  token: string,
  payload: HomeConfigPayload
): Promise<RemoteHomeConfig> {
  return apiRequest<RemoteHomeConfig>(
    '/site-admin/public/home-config',
    { method: 'PUT', body: JSON.stringify({ config: JSON.stringify(payload) }) },
    token
  );
}

export function deleteHomeConfig(token: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/site-admin/public/home-config', { method: 'DELETE' }, token);
}
