import type { AppSettings, BookmarkEntry, VirtualScreen } from '../types';
import { apiRequest } from './authApi';
import type { BrowserBookmarkTreeNode } from './browserBookmarks';

export const MAX_SYNC_VERSIONS = 20;

export interface CloudBookmarksData {
  bookmarks: BookmarkEntry[];
  tree: BrowserBookmarkTreeNode[];
}

export interface SyncSnapshot {
  screens: VirtualScreen[];
  activeScreenId: string;
  settings: AppSettings;
}

export interface SyncVersion {
  id: string;
  label: string;
  createdAt: number;
  snapshot: SyncSnapshot;
  osType?: string | null;
  browserType?: string | null;
  bookmarks?: CloudBookmarksData | null;
}

export interface SyncHistory {
  versions: SyncVersion[];
  pointer: number;
}

export interface SyncHistoryApi {
  fetchHistory(token: string): Promise<SyncHistory>;
  appendVersion(
    token: string,
    snapshot: SyncSnapshot,
    label: string,
    clientMeta: { osType: string; browserType: string },
    bookmarks?: CloudBookmarksData
  ): Promise<SyncHistory>;
  rollbackTo(token: string, versionId: string): Promise<SyncHistory>;
  deleteVersion(token: string, versionId: string): Promise<SyncHistory>;
}

const HISTORY_PATH = '/site-admin/public/home-config/history';

export const syncHistoryApi: SyncHistoryApi = {
  fetchHistory(token) {
    return apiRequest<SyncHistory>(HISTORY_PATH, {}, token);
  },
  appendVersion(token, snapshot, label, clientMeta, bookmarks) {
    return apiRequest<SyncHistory>(
      HISTORY_PATH,
      {
        method: 'POST',
        body: JSON.stringify({ snapshot, label, ...clientMeta, ...(bookmarks ? { bookmarks } : {}) }),
      },
      token
    );
  },
  rollbackTo(token, versionId) {
    return apiRequest<SyncHistory>(
      HISTORY_PATH,
      { method: 'PUT', body: JSON.stringify({ action: 'rollback', versionId }) },
      token
    );
  },
  deleteVersion(token, versionId) {
    return apiRequest<SyncHistory>(
      HISTORY_PATH,
      { method: 'PUT', body: JSON.stringify({ action: 'delete', versionId }) },
      token
    );
  },
};
