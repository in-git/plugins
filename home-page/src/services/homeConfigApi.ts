import type { ThemePreset } from '../data/themePresets';
import type {
  AppSettings,
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  VirtualScreen,
} from '../types';
import { ApiError, apiRequest } from './authApi';
import type { TrashBookmarkEntry } from './browserBookmarks';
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
  revision?: number;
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
  bookmarkFolders?: BookmarkFolderEntry[];
  trashEntries?: TrashBookmarkEntry[];
  schemaVersion: number;
  clientUpdatedAt: number;
  revision: number;
  versionLabel?: string;
}

export type HomeConfigSaveResult =
  | { status: 'saved'; config: RemoteHomeConfig }
  | { status: 'conflict'; remote: RemoteHomeConfig };

export function fetchHomeConfig(token: string): Promise<RemoteHomeConfig> {
  return apiRequest<RemoteHomeConfig>('/site-admin/public/home-config', {}, token);
}

export async function saveHomeConfig(
  token: string,
  payload: HomeConfigPayload
): Promise<HomeConfigSaveResult> {
  try {
    const config = await apiRequest<RemoteHomeConfig>(
      '/site-admin/public/home-config',
      { method: 'PUT', body: JSON.stringify({ config: JSON.stringify(payload) }) },
      token
    );
    return { status: 'saved', config };
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 409) {
      const remote = (cause.data as { remote?: RemoteHomeConfig } | null)?.remote;
      if (remote) return { status: 'conflict', remote };
    }
    throw cause;
  }
}

export function deleteHomeConfig(token: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/site-admin/public/home-config', { method: 'DELETE' }, token);
}
