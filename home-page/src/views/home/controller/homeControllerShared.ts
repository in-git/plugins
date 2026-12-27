import { MutableRefObject } from 'react';
import { DEFAULT_SYSTEM_ACTIONS, INITIAL_DESKTOP_ITEMS } from '../../../data/mockData';
import { ThemePreset } from '../../../data/themePresets';
import { RemoteHomeConfig } from '../../../services/homeConfigApi';
import { BrowserBookmarkTreeNode, TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { CloudBookmarksData, SyncHistory } from '../../../services/syncHistoryApi';
import {
  AppSettings,
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  FolderItem,
  VirtualScreen,
} from '../../../types';
import { createId } from '../../../utils/url';
import { DEFAULT_SCREEN_ICON, normalizeScreenIcon } from '../components/screenPresets';

export type SettingsTab = 'behavior' | 'about' | 'data';
export type HomeSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface HomeSyncController {
  status: HomeSyncStatus;
  error: string | null;
  history: SyncHistory;
  activeVersionId: string | null;
  cloudBookmarks: CloudBookmarksData | null;
  syncBookmarks: (bookmarks: CloudBookmarksData) => Promise<boolean>;
  selectVersion: (versionId: string) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
  recordVersion: (label?: string) => Promise<void>;
  refreshHistory: () => Promise<boolean>;
  retry: () => Promise<void>;
  upload: () => Promise<boolean>;
  download: () => Promise<boolean>;
}

export interface HomeLatestState {
  screens: VirtualScreen[];
  activeScreenId: string;
  settings: AppSettings;
  themePresets: ThemePreset[];
  bookmarks: BookmarkEntry[];
  browserBookmarkTree: BrowserBookmarkTreeNode[];
  bookmarkFolders: BookmarkFolderEntry[];
  trashEntries: TrashBookmarkEntry[];
  jwt: string | null;
  userId: number | null;
  loading: boolean;
}

export type HomeLatestRef = MutableRefObject<HomeLatestState>;

export const CONFIG_SCHEMA_VERSION = 1;
export const SYNC_DEBOUNCE_MS = 1500;

export const STORAGE_KEYS = {
  items: 'wenlong_home_items_v2',
  screens: 'wenlong_home_screens_v1',
  settings: 'wenlong_home_settings_v1',
  settingsUpdatedAt: 'wenlong_home_settings_updated_at_v1',
  syncedSnapshot: 'wenlong_home_synced_snapshot_v1',
};

export const DEFAULT_SCREEN_ID = 'screen-default';
export const DEFAULT_SCREEN_TITLE = '默认';
export const DEFAULT_SCREEN_CREATED_AT = 0;
export const MAX_SCREEN_ICON_LENGTH = 64 * 1024;

export const LEGACY_STORAGE_KEYS = ['wenlong_home_items_v1', 'wenlong_home_bookmarks_v1'];

const REMOVED_ACTION_KINDS = new Set<string>(['new-site', 'new-folder']);

export function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStored(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearStored(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function markSettingsUpdated() {
  saveStored(STORAGE_KEYS.settingsUpdatedAt, Date.now());
}

function filterRemovedActions(items: DesktopItem[]): DesktopItem[] {
  return items.filter(
    (item) => !(item.type === 'action' && REMOVED_ACTION_KINDS.has(item.action as string))
  );
}

function normalizeItemIds(items: DesktopItem[]): DesktopItem[] {
  const used = new Set<string>();
  return items.map((item) => {
    const originalId = typeof item.id === 'string' ? item.id.trim() : '';
    const id = originalId && !used.has(originalId) ? originalId : createId(item.type);
    used.add(id);
    const normalized = { ...item, id } as DesktopItem;

    if (normalized.type === 'folder') {
      return {
        ...normalized,
        items: normalizeItemIds(normalized.items as DesktopItem[]),
      } as FolderItem;
    }

    return normalized;
  });
}

export function sanitizeScreenIcon(icon: string): string {
  const normalized = normalizeScreenIcon(icon);
  return normalized.length <= MAX_SCREEN_ICON_LENGTH ? normalized : DEFAULT_SCREEN_ICON;
}

function withRequiredSystemActions(items: DesktopItem[]): DesktopItem[] {
  const existingActions = new Set(
    items
      .filter((it): it is Extract<DesktopItem, { type: 'action' }> => it.type === 'action')
      .map((it) => it.action)
  );
  const missingActions = DEFAULT_SYSTEM_ACTIONS.filter((a) => !existingActions.has(a.action));
  return missingActions.length > 0 ? [...items, ...missingActions] : items;
}

function loadDesktopItemsWithActions(): DesktopItem[] {
  const stored = filterRemovedActions(
    loadStored<DesktopItem[]>(STORAGE_KEYS.items, INITIAL_DESKTOP_ITEMS)
  );
  return withRequiredSystemActions(normalizeItemIds(stored));
}

export function normalizeScreenItems(items: DesktopItem[], requireAllActions = true): DesktopItem[] {
  const normalized = filterRemovedActions(normalizeItemIds(items));
  if (!requireAllActions) {
    const hasFavorites = normalized.some(
      (it) => it.type === 'action' && it.action === 'favorites'
    );
    const favoritesAction = DEFAULT_SYSTEM_ACTIONS.find((a) => a.action === 'favorites');
    return hasFavorites || !favoritesAction ? normalized : [...normalized, favoritesAction];
  }
  return withRequiredSystemActions(normalized);
}

export function normalizeScreens(raw: unknown): VirtualScreen[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const used = new Set<string>();
  return raw.map((entry, index) => {
    const candidate = entry as Partial<VirtualScreen> | null;
    const sourceId = typeof candidate?.id === 'string' ? candidate.id.trim() : '';
    const id = sourceId && !used.has(sourceId) ? sourceId : createId('screen');
    used.add(id);
    const title =
      typeof candidate?.title === 'string' && candidate.title.trim()
        ? candidate.title.trim().slice(0, 24)
        : `桌面 ${index + 1}`;
    const icon = sanitizeScreenIcon(
      typeof candidate?.icon === 'string' ? candidate.icon : DEFAULT_SCREEN_ICON
    );
    const createdAt =
      typeof candidate?.createdAt === 'number' && Number.isFinite(candidate.createdAt)
        ? candidate.createdAt
        : DEFAULT_SCREEN_CREATED_AT;
    const isDefaultScreen =
      index === 0 || id === DEFAULT_SCREEN_ID || createdAt === DEFAULT_SCREEN_CREATED_AT;
    const items = normalizeScreenItems(
      Array.isArray(candidate?.items) ? (candidate.items as DesktopItem[]) : [],
      isDefaultScreen
    );
    return { id, title, icon, items, createdAt };
  });
}

export function createDefaultScreen(items: DesktopItem[]): VirtualScreen {
  return {
    id: DEFAULT_SCREEN_ID,
    title: DEFAULT_SCREEN_TITLE,
    icon: DEFAULT_SCREEN_ICON,
    items: normalizeScreenItems(items),
    createdAt: DEFAULT_SCREEN_CREATED_AT,
  };
}

export function loadLocalScreens(): { screens: VirtualScreen[]; activeScreenId: string } {
  const stored = loadStored<{ screens?: VirtualScreen[]; activeScreenId?: string } | null>(
    STORAGE_KEYS.screens,
    null
  );
  const normalized = normalizeScreens(stored?.screens);
  const screens =
    normalized.length > 0 ? normalized : [createDefaultScreen(loadDesktopItemsWithActions())];
  const activeScreenId = screens.some((screen) => screen.id === stored?.activeScreenId)
    ? (stored?.activeScreenId as string)
    : screens[0].id;
  return { screens, activeScreenId };
}

export function resolveRemoteScreens(
  remote: RemoteHomeConfig,
  fallbackScreens: VirtualScreen[],
  fallbackActiveScreenId: string
): { screens: VirtualScreen[]; activeScreenId: string } {
  const normalized = normalizeScreens(remote.screens);
  const fallbackActiveId = fallbackScreens.some((screen) => screen.id === fallbackActiveScreenId)
    ? fallbackActiveScreenId
    : fallbackScreens[0]?.id;
  const screens =
    normalized.length > 0
      ? normalized
      : fallbackScreens.length > 0
        ? fallbackScreens.map((screen) =>
            screen.id === fallbackActiveId && Array.isArray(remote.desktopItems)
              ? { ...screen, items: normalizeScreenItems(remote.desktopItems as DesktopItem[]) }
              : screen
          )
        : [createDefaultScreen(remote.desktopItems ?? [])];
  const preferredActiveScreenId =
    normalized.length > 0 ? remote.activeScreenId : fallbackActiveScreenId;
  const activeScreenId = screens.some((screen) => screen.id === preferredActiveScreenId)
    ? (preferredActiveScreenId as string)
    : screens[0].id;
  return { screens, activeScreenId };
}

export type SnapshotState = Pick<
  HomeLatestState,
  | 'screens'
  | 'activeScreenId'
  | 'settings'
  | 'themePresets'
  | 'bookmarks'
  | 'bookmarkFolders'
  | 'trashEntries'
>;

export const serializeSnapshot = (state: SnapshotState): string =>
  JSON.stringify({
    screens: state.screens,
    activeScreenId: state.activeScreenId,
    settings: state.settings,
    themePresets: state.themePresets,
    bookmarks: state.bookmarks,
    bookmarkFolders: state.bookmarkFolders,
    trashEntries: state.trashEntries,
  });
