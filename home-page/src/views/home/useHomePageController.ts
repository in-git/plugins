import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContextMenuTarget } from './components/ContextMenu';
import { FONT_SIZE_PRESETS } from './settings/constants';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYSTEM_ACTIONS,
  INITIAL_DESKTOP_ITEMS,
} from '../../data/mockData';
import {
  FONT_STACKS,
  REMOTE_FONT_FAMILY,
  ThemePreset,
  getDefaultThemePreset,
  getWallpapersFromPresets,
  mergeThemePresets,
  themePresetToSettings,
} from '../../data/themePresets';
import {
  addBookmarkToTrash,
  ensureBrowserBookmarksReady,
  getBookmarkTrashEntries,
  isBrowserBookmarksSupported,
  moveBrowserBookmark,
  readBrowserBookmarks,
  removeBookmarkFromTrash,
  removeBrowserBookmark,
  restoreBookmarkFromTrash,
  subscribeBrowserBookmarks,
  TrashBookmarkEntry,
  updateBrowserBookmark,
} from '../../services/browserBookmarks';
import {
  AppSettings,
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  FolderItem,
  SystemActionKind,
  VirtualScreen,
  WebSiteItem,
} from '../../types';
import {
  containsItemId,
  dissolveFolderById,
  findFolderById,
  FolderEntry,
  getAllFolders,
  getFolderPath,
  removeItemById,
  updateFolderById,
} from '../../utils/desktopTree';
import { createId, getDeterministicColor, normalizeUrl } from '../../utils/url';
import { preloadWallpapers } from '../../utils/wallpaperLoader';
import { showToast } from '../../components/Toast';
import {
  fetchHomeConfig,
  HomeConfigPayload,
  RemoteHomeConfig,
  saveHomeConfig,
} from '../../services/homeConfigApi';
import { SyncHistory, SyncSnapshot, syncHistoryApi } from '../../services/syncHistoryApi';
import {
  fetchRemoteThemes,
  normalizeSurfaceTextColor,
  normalizeThemePresets,
} from '../../services/themeApi';
import { useAuthSession } from './profile/useAuthSession';
import { DEFAULT_SCREEN_ICON, normalizeScreenIcon } from './components/screenPresets';

export type SettingsTab = 'behavior' | 'about' | 'data';
export type HomeSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'conflict';

export interface HomeSyncController {
  status: HomeSyncStatus;
  error: string | null;
  hasConflict: boolean;
  history: SyncHistory;
  activeVersionId: string | null;
  selectVersion: (versionId: string) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
  recordVersion: (label?: string) => Promise<void>;
  retry: () => Promise<void>;
  resolveConflict: (choice: 'remote' | 'local') => Promise<void>;
  upload: () => Promise<boolean>;
  download: () => Promise<boolean>;
}

const CONFIG_SCHEMA_VERSION = 1;
const SYNC_DEBOUNCE_MS = 1500;

const STORAGE_KEYS = {
  items: 'wenlong_home_items_v2',
  screens: 'wenlong_home_screens_v1',
  settings: 'wenlong_home_settings_v1',
  syncedSnapshot: 'wenlong_home_synced_snapshot_v1',
  conflict: 'wenlong_home_conflict_v1',
};

const DEFAULT_SCREEN_ID = 'screen-default';
const DEFAULT_SCREEN_TITLE = '默认';
const DEFAULT_SCREEN_CREATED_AT = 0;
const MAX_SCREEN_ICON_LENGTH = 64 * 1024;

const LEGACY_STORAGE_KEYS = ['wenlong_home_items_v1', 'wenlong_home_bookmarks_v1'];

const REMOVED_ACTION_KINDS = new Set<string>(['new-site', 'new-folder']);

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

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveStored(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function clearStored(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function sanitizeScreenIcon(icon: string): string {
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

function normalizeScreenItems(items: DesktopItem[], requireAllActions = true): DesktopItem[] {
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

function normalizeScreens(raw: unknown): VirtualScreen[] {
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

function createDefaultScreen(items: DesktopItem[]): VirtualScreen {
  return {
    id: DEFAULT_SCREEN_ID,
    title: DEFAULT_SCREEN_TITLE,
    icon: DEFAULT_SCREEN_ICON,
    items: normalizeScreenItems(items),
    createdAt: DEFAULT_SCREEN_CREATED_AT,
  };
}

function loadLocalScreens(): { screens: VirtualScreen[]; activeScreenId: string } {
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

function resolveRemoteScreens(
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

const serializeSnapshot = (
  screens: VirtualScreen[],
  activeScreenId: string,
  currentSettings: AppSettings
): string => JSON.stringify({ screens, activeScreenId, settings: currentSettings });

export function useHomePageController() {
  const auth = useAuthSession();
  const [initialLocal] = useState(loadLocalScreens);
  const [screens, setScreens] = useState<VirtualScreen[]>(initialLocal.screens);
  const [activeScreenId, setActiveScreenId] = useState<string>(initialLocal.activeScreenId);
  const activeScreenIdRef = useRef(activeScreenId);
  activeScreenIdRef.current = activeScreenId;
  const desktopItems = useMemo(
    () => screens.find((screen) => screen.id === activeScreenId)?.items ?? [],
    [screens, activeScreenId]
  );
  const setDesktopItems = useCallback((value: React.SetStateAction<DesktopItem[]>) => {
    const targetId = activeScreenIdRef.current;
    setScreens((prev) =>
      prev.some((screen) => screen.id === targetId)
        ? prev.map((screen) =>
            screen.id === targetId
              ? {
                  ...screen,
                  items:
                    typeof value === 'function'
                      ? (value as (items: DesktopItem[]) => DesktopItem[])(screen.items)
                      : value,
                }
              : screen
          )
        : prev
    );
  }, []);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStored<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [themePresets, setThemePresets] = useState<ThemePreset[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolderEntry[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [bookmarksError, setBookmarksError] = useState<string | null>(null);
  const [customWallpaperBroken, setCustomWallpaperBroken] = useState(false);
  const [trashEntries, setTrashEntries] = useState<TrashBookmarkEntry[]>(() =>
    getBookmarkTrashEntries()
  );

  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [favoritesState, setFavoritesState] = useState<{
    open: boolean;
    targetFolderId: string | null;
  }>({ open: false, targetFolderId: null });
  const [toolboxModalOpen, setToolboxModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [folderCreateOpen, setFolderCreateOpen] = useState(false);
  const [settingsState, setSettingsState] = useState<{
    open: boolean;
    tab: SettingsTab;
  }>({ open: false, tab: 'behavior' });
  const [siteModalState, setSiteModalState] = useState<{
    open: boolean;
    site?: WebSiteItem;
    folderId?: string | null;
  }>({ open: false });
  const [screenModalState, setScreenModalState] = useState<{
    open: boolean;
    screenId: string | null;
  }>({ open: false, screenId: null });
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);

  const [conflictRemote, setConflictRemote] = useState<RemoteHomeConfig | null>(() =>
    loadStored<RemoteHomeConfig | null>(STORAGE_KEYS.conflict, null)
  );
  const [syncStatus, setSyncStatus] = useState<HomeSyncStatus>(() =>
    loadStored<RemoteHomeConfig | null>(STORAGE_KEYS.conflict, null) ? 'conflict' : 'idle'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncHistory, setSyncHistory] = useState<SyncHistory>({ versions: [], pointer: -1 });

  const latestRef = useRef({
    screens,
    activeScreenId,
    settings,
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  });
  latestRef.current = {
    screens,
    activeScreenId,
    settings,
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  };
  const conflictRef = useRef(false);
  conflictRef.current = syncStatus === 'conflict';
  const lastSyncedSnapshotRef = useRef<string | null>(
    loadStored<string | null>(STORAGE_KEYS.syncedSnapshot, null)
  );
  const revisionRef = useRef(0);
  const syncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const needsPullRef = useRef(false);
  const scheduleUploadRef = useRef<() => void>(() => {});

  const markSynced = useCallback((snapshot: string | null) => {
    lastSyncedSnapshotRef.current = snapshot;
    if (snapshot === null) clearStored(STORAGE_KEYS.syncedSnapshot);
    else saveStored(STORAGE_KEYS.syncedSnapshot, snapshot);
  }, []);

  const persistScreens = useCallback(
    (nextScreens: VirtualScreen[], nextActiveScreenId: string): boolean => {
      const okScreens = saveStored(STORAGE_KEYS.screens, {
        screens: nextScreens,
        activeScreenId: nextActiveScreenId,
      });
      const activeItems = nextScreens.find((screen) => screen.id === nextActiveScreenId)?.items ?? [];
      const okItems = saveStored(STORAGE_KEYS.items, activeItems);
      if (!okScreens || !okItems) showToast('本地存储空间不足，分屏未保存');
      return okScreens && okItems;
    },
    [showToast]
  );

  const flushLocalScreens = useCallback(() => {
    const { screens: currentScreens, activeScreenId: currentActiveScreenId } = latestRef.current;
    persistScreens(currentScreens, currentActiveScreenId);
  }, [persistScreens]);

  const applyRemoteConfig = useCallback(
    (remote: RemoteHomeConfig) => {
      const { screens: localScreens, activeScreenId: localActiveScreenId } = latestRef.current;
      const { screens: nextScreens, activeScreenId: nextActiveScreenId } = resolveRemoteScreens(
        remote,
        localScreens,
        localActiveScreenId
      );
      const nextSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      markSynced(serializeSnapshot(nextScreens, nextActiveScreenId, nextSettings));
      revisionRef.current = remote.revision ?? 1;
      needsPullRef.current = false;
      setConflictRemote(null);
      setSyncError(null);
      setSyncStatus('synced');
      setScreens(nextScreens);
      setActiveScreenId(nextActiveScreenId);
      setOpenFolderId(null);
      setSettings(nextSettings);
      const remotePresets = normalizeThemePresets(remote.themePresets);
      if (remotePresets.length > 0) {
        setThemePresets((current) => mergeThemePresets(current, remotePresets));
      }
    },
    [markSynced]
  );

  const uploadLocalConfig = useCallback(
    async (force = false, overrideRevision?: number) => {
      const {
        jwt,
        userId,
        loading,
        screens: currentScreens,
        activeScreenId: currentActiveScreenId,
        settings: currentSettings,
      } = latestRef.current;
      if (!jwt || userId === null || loading) return;
      if (syncInFlightRef.current) {
        scheduleUploadRef.current();
        return;
      }
      const snapshot = serializeSnapshot(currentScreens, currentActiveScreenId, currentSettings);
      if (!force && snapshot === lastSyncedSnapshotRef.current && revisionRef.current > 0) return;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const activeItems =
          currentScreens.find((screen) => screen.id === currentActiveScreenId)?.items ?? [];
        const result = await saveHomeConfig(jwt, {
          desktopItems: activeItems,
          screens: currentScreens,
          activeScreenId: currentActiveScreenId,
          settings: currentSettings,
          themePresets,
          schemaVersion: CONFIG_SCHEMA_VERSION,
          clientUpdatedAt: Date.now(),
          revision: overrideRevision ?? revisionRef.current,
        });
        if (result.status === 'conflict') {
          setConflictRemote(result.remote);
          setSyncStatus('conflict');
          needsPullRef.current = false;
          return;
        }
        markSynced(snapshot);
        revisionRef.current = result.config.revision ?? 1;
        needsPullRef.current = false;
        setConflictRemote(null);
        const latestSnapshot = serializeSnapshot(
          latestRef.current.screens,
          latestRef.current.activeScreenId,
          latestRef.current.settings
        );
        if (latestSnapshot !== snapshot) {
          setSyncStatus('idle');
          scheduleUploadRef.current();
        } else {
          setSyncStatus('synced');
        }
      } catch (cause) {
        setSyncStatus('error');
        setSyncError(cause instanceof Error ? cause.message : '同步失败');
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [markSynced]
  );

  const scheduleUpload = useCallback(() => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void uploadLocalConfig();
    }, SYNC_DEBOUNCE_MS);
  }, [uploadLocalConfig]);
  scheduleUploadRef.current = scheduleUpload;

  const pullRemoteConfig = useCallback(async () => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    let uploadStarted = false;
    setSyncStatus('syncing');
    setSyncError(null);
    needsPullRef.current = false;
    try {
      const remote = await fetchHomeConfig(jwt);
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
      if (!remote.found) {
        markSynced(null);
        revisionRef.current = 0;
        syncInFlightRef.current = false;
        uploadStarted = true;
        await uploadLocalConfig(true);
        return;
      }
      const { screens: remoteScreens, activeScreenId: remoteActiveScreenId } = resolveRemoteScreens(
        remote,
        latestRef.current.screens,
        latestRef.current.activeScreenId
      );
      const remoteSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      const remoteSnapshot = serializeSnapshot(remoteScreens, remoteActiveScreenId, remoteSettings);
      const localSnapshot = serializeSnapshot(
        latestRef.current.screens,
        latestRef.current.activeScreenId,
        latestRef.current.settings
      );
      if (lastSyncedSnapshotRef.current !== localSnapshot && localSnapshot !== remoteSnapshot) {
        setConflictRemote(remote);
        setSyncStatus('conflict');
        return;
      }
      applyRemoteConfig(remote);
    } catch (cause) {
      needsPullRef.current = true;
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '同步失败');
    } finally {
      if (!uploadStarted) syncInFlightRef.current = false;
    }
  }, [applyRemoteConfig, markSynced, uploadLocalConfig]);

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user || !auth.jwt) {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      revisionRef.current = 0;
      markSynced(null);
      setConflictRemote(null);
      setSyncError(null);
      setSyncStatus('idle');
      return;
    }
    void pullRemoteConfig();
  }, [auth.user?.id, auth.jwt, auth.loading, pullRemoteConfig, markSynced]);

  useEffect(() => {
    const snapshot = serializeSnapshot(screens, activeScreenId, settings);
    const { userId, loading } = latestRef.current;
    if (userId === null || loading || conflictRef.current) return;
    if (snapshot === lastSyncedSnapshotRef.current) return;
    scheduleUpload();
  }, [screens, activeScreenId, settings, scheduleUpload]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      flushLocalScreens();
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      void uploadLocalConfig();
    };
    const handlePageHide = () => flushLocalScreens();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [flushLocalScreens, uploadLocalConfig]);

  const retrySync = useCallback(async () => {
    if (needsPullRef.current) await pullRemoteConfig();
    else await uploadLocalConfig(true);
  }, [pullRemoteConfig, uploadLocalConfig]);

  const resolveSyncConflict = useCallback(
    async (choice: 'remote' | 'local') => {
      if (!conflictRemote) return;
      if (choice === 'remote') applyRemoteConfig(conflictRemote);
      else await uploadLocalConfig(true, conflictRemote.revision);
    },
    [conflictRemote, applyRemoteConfig, uploadLocalConfig]
  );

  const forceUploadConfig = useCallback(async (): Promise<boolean> => {
    const {
      jwt,
      userId,
      loading,
      screens: currentScreens,
      activeScreenId: currentActiveScreenId,
      settings: currentSettings,
    } = latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return false;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remote = await fetchHomeConfig(jwt);
      const activeItems =
        currentScreens.find((screen) => screen.id === currentActiveScreenId)?.items ?? [];
      const payload: HomeConfigPayload = {
        desktopItems: activeItems,
        screens: currentScreens,
        activeScreenId: currentActiveScreenId,
        settings: currentSettings,
        themePresets,
        schemaVersion: CONFIG_SCHEMA_VERSION,
        clientUpdatedAt: Date.now(),
        revision: remote.found ? (remote.revision ?? 0) : 0,
      };
      let result = await saveHomeConfig(jwt, payload);
      if (result.status === 'conflict') {
        result = await saveHomeConfig(jwt, {
          ...payload,
          revision: result.remote.revision ?? 0,
        });
      }
      if (result.status === 'conflict') throw new Error('云端配置已更新，请重试');
      const uploadedSnapshot = serializeSnapshot(
        currentScreens,
        currentActiveScreenId,
        currentSettings
      );
      const latestSnapshot = serializeSnapshot(
        latestRef.current.screens,
        latestRef.current.activeScreenId,
        latestRef.current.settings
      );
      markSynced(latestSnapshot === uploadedSnapshot ? latestSnapshot : null);
      revisionRef.current = result.config.revision ?? 1;
      setConflictRemote(null);
      setSyncStatus('synced');
      setSyncHistory(
        await syncHistoryApi.appendVersion(
          {
            screens: currentScreens,
            activeScreenId: currentActiveScreenId,
            settings: currentSettings,
          },
          '上传配置'
        )
      );
      if (latestSnapshot !== uploadedSnapshot) scheduleUploadRef.current();
      return true;
    } catch (cause) {
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '上传失败');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [markSynced]);

  const forceDownloadConfig = useCallback(async (): Promise<boolean> => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return false;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remote = await fetchHomeConfig(jwt);
      if (!remote.found) {
        setSyncError('云端暂无配置');
        setSyncStatus('error');
        return false;
      }
      applyRemoteConfig(remote);
      return true;
    } catch (cause) {
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '下载失败');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [applyRemoteConfig]);

  useEffect(() => {
    if (auth.loading || !auth.user || !auth.jwt) {
      setSyncHistory({ versions: [], pointer: -1 });
      return;
    }
    let active = true;
    void syncHistoryApi.fetchHistory().then((history) => {
      if (active) setSyncHistory(history);
    });
    return () => {
      active = false;
    };
  }, [auth.user?.id, auth.jwt, auth.loading]);

  const selectSyncVersion = useCallback(
    async (versionId: string) => {
      const index = syncHistory.versions.findIndex((version) => version.id === versionId);
      if (index < 0) return;
      const { snapshot } = syncHistory.versions[index];
      const nextHistory = await syncHistoryApi.rollbackTo(versionId);
      setSyncHistory(nextHistory);
      markSynced(
        serializeSnapshot(snapshot.screens, snapshot.activeScreenId, snapshot.settings)
      );
      setScreens(snapshot.screens);
      setActiveScreenId(snapshot.activeScreenId);
      setOpenFolderId(null);
      setSettings(snapshot.settings);
    },
    [syncHistory, markSynced]
  );

  const deleteSyncVersion = useCallback(async (versionId: string) => {
    const nextHistory = await syncHistoryApi.deleteVersion(versionId);
    setSyncHistory(nextHistory);
  }, []);

  const recordSyncVersion = useCallback(async (label = '保存配置') => {
    const {
      screens: currentScreens,
      activeScreenId: currentActiveScreenId,
      settings: currentSettings,
    } = latestRef.current;
    const snapshot: SyncSnapshot = {
      screens: currentScreens,
      activeScreenId: currentActiveScreenId,
      settings: currentSettings,
    };
    const nextHistory = await syncHistoryApi.appendVersion(snapshot, label);
    setSyncHistory(nextHistory);
  }, []);

  const sync: HomeSyncController = {
    status: syncStatus,
    error: syncError,
    hasConflict: conflictRemote !== null,
    history: syncHistory,
    activeVersionId: syncHistory.versions[syncHistory.pointer]?.id ?? null,
    selectVersion: selectSyncVersion,
    deleteVersion: deleteSyncVersion,
    recordVersion: recordSyncVersion,
    retry: retrySync,
    resolveConflict: resolveSyncConflict,
    upload: forceUploadConfig,
    download: forceDownloadConfig,
  };

  useEffect(() => {
    flushLocalScreens();
  }, [screens, activeScreenId, desktopItems, flushLocalScreens]);

  useEffect(() => {
    saveStored(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    if (conflictRemote) saveStored(STORAGE_KEYS.conflict, conflictRemote);
    else clearStored(STORAGE_KEYS.conflict);
  }, [conflictRemote]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === STORAGE_KEYS.screens) {
        const { screens: nextScreens, activeScreenId: nextActiveScreenId } = loadLocalScreens();
        setScreens(nextScreens);
        setActiveScreenId(nextActiveScreenId);
        setOpenFolderId(null);
      } else if (event.key === STORAGE_KEYS.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...loadStored<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    LEGACY_STORAGE_KEYS.forEach((key) => clearStored(key));
  }, []);

  const reloadBookmarks = useCallback(async () => {
    if (!isBrowserBookmarksSupported()) {
      setBookmarksError('当前普通网页环境无法读取浏览器收藏夹，请在 Edge 扩展新标签页中测试。');
      setBookmarksLoading(false);
      return;
    }

    setBookmarksLoading(true);
    try {
      const data = await ensureBrowserBookmarksReady();
      setBookmarks(data.bookmarks);
      setBookmarkFolders(data.folders);
      setTrashEntries(getBookmarkTrashEntries());
      setBookmarksError(null);
    } catch {
      setBookmarksError('读取浏览器收藏夹失败，请重新加载扩展后再试。');
    } finally {
      setBookmarksLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadBookmarks();
    const unsubscribe = subscribeBrowserBookmarks(() => {
      void readBrowserBookmarks()
        .then((data) => {
          setBookmarks(data.bookmarks);
          setBookmarkFolders(data.folders);
          setTrashEntries(getBookmarkTrashEntries());
        })
        .catch(() => setBookmarksError('同步浏览器收藏夹失败。'));
    });
    return unsubscribe;
  }, [reloadBookmarks]);

  const activeBuiltInWallpaper = useMemo(() => {
    const wallpapers = getWallpapersFromPresets(themePresets);
    const matched =
      wallpapers.find(
        (w) => w.id === settings.wallpaperId && w.src === settings.wallpaperUrl
      ) || wallpapers.find((w) => w.id === settings.wallpaperId);
    if (matched) return matched;
    return {
      id: settings.wallpaperId,
      name: '',
      subtitle: '',
      kind: settings.backgroundType === 'gradient' ? 'gradient' : 'image',
      src: settings.wallpaperUrl,
    };
  }, [themePresets, settings.wallpaperId, settings.wallpaperUrl, settings.backgroundType]);

  const isLightSurface = settings.surfaceMode === 'light';
  const surfaceTextColor = normalizeSurfaceTextColor(settings.surfaceTextColor, settings.surfaceMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', !isLightSurface);
  }, [isLightSurface]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRemoteThemes(controller.signal)
      .then((presets) => {
        if (presets.length > 0) {
          setThemePresets((current) => mergeThemePresets(current, presets));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const defaultPreset = getDefaultThemePreset(themePresets);
    if (!defaultPreset) return;
    setSettings((current) =>
      current.themePresetId || current.wallpaperUrl || current.customWallpaperUrl
        ? current
        : { ...current, ...themePresetToSettings(defaultPreset) }
    );
  }, [themePresets]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadWallpapers(
        getWallpapersFromPresets(themePresets)
          .filter((wp) => wp.kind === 'image')
          .map((wp) => wp.src)
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [themePresets]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--app-accent', settings.accentColor);
    root.style.setProperty('--app-secondary', settings.secondaryColor);
    root.style.setProperty('--app-search-surface', settings.searchSurface);
    root.style.setProperty('--app-screen-bar-surface', settings.screenBarSurface);
    root.style.setProperty('--app-surface-text', surfaceTextColor);
  }, [
    settings.accentColor,
    settings.secondaryColor,
    settings.searchSurface,
    settings.screenBarSurface,
    surfaceTextColor,
  ]);

  useEffect(() => {
    const fontUrl = settings.fontUrl.trim();
    let styleEl = document.getElementById('app-theme-font') as HTMLStyleElement | null;
    if (fontUrl) {
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'app-theme-font';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = `@font-face { font-family: "${REMOTE_FONT_FAMILY}"; src: url("${fontUrl.replace(/"/g, '')}"); font-display: swap; }`;
    } else {
      styleEl?.remove();
    }
    const stack = FONT_STACKS[settings.fontFamily] || FONT_STACKS.default;
    document.documentElement.style.setProperty(
      '--app-font',
      fontUrl ? `"${REMOTE_FONT_FAMILY}", ${stack}` : stack
    );
  }, [settings.fontFamily, settings.fontUrl]);

  useEffect(() => {
    const raw = Number(settings.tileSize);
    const tileSize = Number.isFinite(raw) ? Math.min(84, Math.max(56, raw)) : 72;
    document.documentElement.style.setProperty('--tile-size', `${tileSize}px`);
  }, [settings.tileSize]);

  useEffect(() => {
    const raw = Number(settings.fontSize);
    const fontSize = FONT_SIZE_PRESETS.includes(raw as (typeof FONT_SIZE_PRESETS)[number]) ? raw : 14;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--app-font-size', `${fontSize}px`);
    rootStyle.setProperty('--text-xs', `${fontSize}px`);
    rootStyle.setProperty('--text-sm', `${fontSize + 2}px`);
    rootStyle.setProperty('--text-base', `${fontSize + 2}px`);
  }, [settings.fontSize]);

  useEffect(() => {
    setCustomWallpaperBroken(false);
  }, [settings.customWallpaperUrl, settings.wallpaperId]);

  const rootFolders = useMemo(
    () => desktopItems.filter((item): item is FolderItem => item.type === 'folder'),
    [desktopItems]
  );

  const allFolderOptions = useMemo(() => getAllFolders(desktopItems), [desktopItems]);

  const activeFolder = useMemo(
    () => (openFolderId ? findFolderById(desktopItems, openFolderId) : null),
    [desktopItems, openFolderId]
  );

  const activeBreadcrumbs = useMemo(
    () => (openFolderId ? getFolderPath(desktopItems, openFolderId) : []),
    [desktopItems, openFolderId]
  );

  const handleTriggerAction = useCallback((action: SystemActionKind) => {
    switch (action) {
      case 'favorites':
        setFavoritesState({ open: true, targetFolderId: null });
        break;
      case 'toolbox':
        setToolboxModalOpen(true);
        break;
      case 'settings':
        setSettingsState({ open: true, tab: 'behavior' });
        break;
      case 'wallpaper':
        setWallpaperModalOpen(true);
        break;
      case 'profile':
        setProfileModalOpen(true);
        break;
    }
  }, []);

  const handleReorderDesktopItems = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      setDesktopItems((prev) => {
        const draggedIndex = prev.findIndex((it) => it.id === draggedId);
        if (draggedIndex === -1) return prev;

        const next = [...prev];
        const [removed] = next.splice(draggedIndex, 1);
        const newTargetIndex = next.findIndex((it) => it.id === targetId);
        if (newTargetIndex === -1) return prev;

        const insertAt = position === 'after' ? newTargetIndex + 1 : newTargetIndex;
        next.splice(insertAt, 0, removed);
        return next;
      });
    },
    []
  );

  const handleMoveItemToFolder = useCallback(
    (itemId: string, targetFolderId: string) => {
      if (itemId === targetFolderId) return;

      setDesktopItems((prev) => {
        const targetFolder = findFolderById(prev, targetFolderId);
        if (!targetFolder) return prev;

        const { nextItems, removed } = removeItemById(prev, itemId);
        if (!removed || removed.type === 'action') return prev;

        if (removed.type === 'folder' && containsItemId(removed, targetFolderId)) {
          return prev;
        }

        showToast('添加成功');

        return updateFolderById(nextItems, targetFolderId, (folder) => ({
          ...folder,
          items: [...folder.items, removed as FolderEntry],
        }));
      });
    },
    [showToast]
  );

  const handleMoveItemOutToDesktop = useCallback(
    (itemId: string) => {
      setDesktopItems((prev) => {
        const { nextItems, removed } = removeItemById(prev, itemId);
        if (!removed || removed.type === 'action') return prev;
        showToast('添加成功');
        return [...nextItems, removed];
      });
    },
    [showToast]
  );

  const handleRenameFolder = useCallback((folderId: string, newName: string) => {
    setDesktopItems((prev) =>
      updateFolderById(prev, folderId, (folder) => ({ ...folder, name: newName }))
    );
  }, []);

  const handleCreateFolder = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;

      const newFolder: FolderItem = {
        id: createId('folder'),
        type: 'folder',
        name: trimmed,
        items: [],
        createdAt: Date.now(),
      };
      setDesktopItems((prev) => [...prev, newFolder]);
      showToast(`已新建文件夹「${trimmed}」`);
    },
    [showToast]
  );

  const handleReorderInFolder = useCallback(
    (folderId: string, draggedId: string, targetId: string, position: 'before' | 'after') => {
      setDesktopItems((prev) =>
        updateFolderById(prev, folderId, (folder) => {
          const draggedIndex = folder.items.findIndex((s) => s.id === draggedId);
          if (draggedIndex === -1) return folder;
          const nextItems = [...folder.items];
          const [removed] = nextItems.splice(draggedIndex, 1);
          const targetIdx = nextItems.findIndex((s) => s.id === targetId);
          if (targetIdx === -1) return folder;
          const insertAt = position === 'after' ? targetIdx + 1 : targetIdx;
          nextItems.splice(insertAt, 0, removed);
          return { ...folder, items: nextItems };
        })
      );
    },
    []
  );

  const handleDeleteItemInFolder = useCallback((folderId: string, itemId: string) => {
    setDesktopItems((prev) =>
      updateFolderById(prev, folderId, (folder) => ({
        ...folder,
        items: folder.items.filter((s) => s.id !== itemId),
      }))
    );
  }, []);

  const handleDissolveFolder = useCallback(
    (folderId: string) => {
      setDesktopItems((prev) => {
        const target = findFolderById(prev, folderId);
        if (!target) return prev;
        showToast(`已解散文件夹「${target.name}」`);
        return dissolveFolderById(prev, folderId);
      });
      if (openFolderId === folderId) setOpenFolderId(null);
    },
    [openFolderId, showToast]
  );

  const handleDeleteDesktopItem = useCallback(
    (id: string) => {
      const target = desktopItems.find((item) => item.id === id);
      if (target?.type === 'action') {
        showToast('系统应用无法删除');
        return;
      }
      setDesktopItems((prev) => removeItemById(prev, id).nextItems);
      if (openFolderId === id) setOpenFolderId(null);
      showToast('已从桌面移除');
    },
    [desktopItems, openFolderId, showToast]
  );

  const handleSaveSite = useCallback(
    ({
      siteId,
      title,
      url,
      targetFolderId,
      sourceFolderId,
    }: {
      siteId: string;
      title: string;
      url: string;
      targetFolderId: string | null;
      sourceFolderId: string | null;
    }) => {
      const normalized = normalizeUrl(url);
      setDesktopItems((prev) => {
        if (!sourceFolderId && !targetFolderId) {
          return prev.map((it) =>
            it.id === siteId && it.type === 'site' ? { ...it, title, url: normalized } : it
          );
        }

        if (sourceFolderId && sourceFolderId === targetFolderId) {
          return updateFolderById(prev, sourceFolderId, (folder) => ({
            ...folder,
            items: folder.items.map((s) =>
              s.id === siteId && s.type === 'site' ? { ...s, title, url: normalized } : s
            ),
          }));
        }

        const { nextItems, removed } = removeItemById(prev, siteId);
        if (!removed || removed.type !== 'site') return prev;
        const updatedSite: WebSiteItem = { ...removed, title, url: normalized };

        if (targetFolderId) {
          return updateFolderById(nextItems, targetFolderId, (folder) => ({
            ...folder,
            items: [...folder.items, updatedSite],
          }));
        }
        return [...nextItems, updatedSite];
      });
      showToast(`已保存「${title}」`);
    },
    [showToast]
  );

  const handleAddBookmarkToDesktop = useCallback(
    (bm: BookmarkEntry, targetFolderId: string | null) => {
      const newSite: WebSiteItem = {
        id: createId('site'),
        type: 'site',
        title: bm.title,
        url: normalizeUrl(bm.url),
        accentColor: getDeterministicColor(bm.url),
        createdAt: Date.now(),
      };

      if (targetFolderId) {
        setDesktopItems((prev) =>
          updateFolderById(prev, targetFolderId, (folder) => ({
            ...folder,
            items: [...folder.items, newSite],
          }))
        );
        showToast('添加成功');
      } else {
        setDesktopItems((prev) => [...prev, newSite]);
        showToast('添加成功');
      }
    },
    [showToast]
  );

  const handleAddBookmarkFolderToDesktop = useCallback(
    (folder: FolderItem) => {
      setDesktopItems((prev) => [...prev, folder]);
      showToast('添加成功');
    },
    [showToast]
  );

  const handleDeleteBookmark = useCallback(
    async (id: string) => {
      const target = bookmarks.find((bookmark) => bookmark.id === id);
      try {
        await removeBrowserBookmark(id);
        if (target) addBookmarkToTrash(target);
        setTrashEntries(getBookmarkTrashEntries());
        setBookmarks((prev) => prev.filter((bookmark) => bookmark.id !== id));
        showToast('已将网页移入回收站');
      } catch {
        showToast('删除收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [bookmarks, showToast]
  );

  const handleUpdateBookmark = useCallback(
    async (id: string, title: string, url: string) => {
      try {
        await updateBrowserBookmark(id, title, url);
        await reloadBookmarks();
        showToast(`已保存「${title}」`);
      } catch {
        showToast('编辑收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleMoveBookmarkToFolder = useCallback(
    async (id: string, targetFolderId: string | null) => {
      try {
        await moveBrowserBookmark(id, targetFolderId);
        await reloadBookmarks();
        showToast(targetFolderId ? '已移动收藏到目标目录' : '已移动收藏到根目录');
      } catch {
        showToast('移动收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleRestoreBookmark = useCallback(
    async (id: string) => {
      try {
        const ok = await restoreBookmarkFromTrash(id);
        setTrashEntries(getBookmarkTrashEntries());
        showToast(ok ? '已还原网页到收藏夹' : '还原失败');
      } catch {
        showToast('还原失败');
      }
    },
    [showToast]
  );

  const handleDeleteBookmarkPermanently = useCallback(
    (id: string) => {
      removeBookmarkFromTrash(id);
      setTrashEntries(getBookmarkTrashEntries());
      showToast('已从回收站彻底删除');
    },
    [showToast]
  );

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleExportData = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      desktopItems,
      screens,
      activeScreenId,
      settings,
      bookmarks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wenlong-home-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出桌面配置备份');
  }, [desktopItems, screens, activeScreenId, settings, bookmarks, showToast]);

  const handleImportData = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        const importedScreens = normalizeScreens(parsed?.screens);
        const nextScreens =
          importedScreens.length > 0
            ? importedScreens
            : Array.isArray(parsed?.desktopItems)
              ? [createDefaultScreen(parsed.desktopItems as DesktopItem[])]
              : null;
        if (!nextScreens) return false;
        const nextActiveScreenId = nextScreens.some((screen) => screen.id === parsed?.activeScreenId)
          ? (parsed.activeScreenId as string)
          : nextScreens[0].id;
        if (!persistScreens(nextScreens, nextActiveScreenId)) return false;
        setScreens(nextScreens);
        setActiveScreenId(nextActiveScreenId);
        setOpenFolderId(null);
        if (parsed.settings) {
          setSettings((prev) => ({
            ...prev,
            ...parsed.settings,
          }));
        }
        showToast('配置已成功导入，浏览器收藏夹保持不变');
        return true;
      } catch {
        return false;
      }
    },
    [persistScreens, showToast]
  );

  const handleResetAll = useCallback(() => {
    const nextScreens = [createDefaultScreen(INITIAL_DESKTOP_ITEMS)];
    if (!persistScreens(nextScreens, DEFAULT_SCREEN_ID)) return;
    setScreens(nextScreens);
    setActiveScreenId(DEFAULT_SCREEN_ID);
    const defaultPreset = getDefaultThemePreset(themePresets);
    setSettings(
      defaultPreset
        ? { ...DEFAULT_SETTINGS, ...themePresetToSettings(defaultPreset) }
        : DEFAULT_SETTINGS
    );
    setOpenFolderId(null);
    showToast('已恢复默认桌面与设置');
  }, [persistScreens, showToast, themePresets]);

  const openUrlDirect = useCallback(
    (url: string) => {
      const target = normalizeUrl(url);
      if (settings.openInNewTab) {
        window.open(target, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = target;
      }
    },
    [settings.openInNewTab]
  );

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const showDesktopContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ kind: 'desktop', x: e.clientX, y: e.clientY });
  }, []);

  const showItemContextMenu = useCallback((e: React.MouseEvent, item: DesktopItem) => {
    setContextMenu({ kind: 'item', item, x: e.clientX, y: e.clientY });
  }, []);

  const showMoreItemMenu = useCallback((e: React.MouseEvent, item: DesktopItem) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setContextMenu({ kind: 'item', item, x: rect.right, y: rect.bottom + 4 });
  }, []);

  const openFolder = useCallback((folderId: string) => setOpenFolderId(folderId), []);
  const closeFolder = useCallback(() => setOpenFolderId(null), []);

  const openFavorites = useCallback((targetFolderId: string | null = null) => {
    setFavoritesState({ open: true, targetFolderId });
  }, []);
  const closeFavorites = useCallback(
    () => setFavoritesState({ open: false, targetFolderId: null }),
    []
  );

  const openToolbox = useCallback(() => setToolboxModalOpen(true), []);
  const closeToolbox = useCallback(() => setToolboxModalOpen(false), []);

  const openProfile = useCallback(() => setProfileModalOpen(true), []);
  const closeProfile = useCallback(() => setProfileModalOpen(false), []);

  const openWallpaper = useCallback(() => setWallpaperModalOpen(true), []);
  const closeWallpaper = useCallback(() => setWallpaperModalOpen(false), []);

  const openCreateFolder = useCallback(() => setFolderCreateOpen(true), []);
  const closeCreateFolder = useCallback(() => setFolderCreateOpen(false), []);

  const openSettings = useCallback((tab: SettingsTab = 'behavior') => {
    setSettingsState({ open: true, tab });
  }, []);
  const closeSettings = useCallback(
    () => setSettingsState((prev) => ({ ...prev, open: false })),
    []
  );

  const openSiteEditor = useCallback((site: WebSiteItem, folderId: string | null = null) => {
    setSiteModalState({ open: true, site, folderId });
  }, []);
  const closeSiteEditor = useCallback(
    () => setSiteModalState((prev) => ({ ...prev, open: false })),
    []
  );

  const selectScreen = useCallback(
    (id: string) => {
      const currentScreens = latestRef.current.screens;
      if (!currentScreens.some((screen) => screen.id === id)) return;
      if (!persistScreens(currentScreens, id)) return;
      setActiveScreenId(id);
      setOpenFolderId(null);
    },
    [persistScreens]
  );

  const openScreenModal = useCallback((screenId: string | null = null) => {
    setScreenModalState({ open: true, screenId });
  }, []);

  const closeScreenModal = useCallback(() => {
    setScreenModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const saveScreen = useCallback(
    ({
      screenId,
      title,
      icon,
    }: {
      screenId: string | null;
      title: string;
      icon: string;
    }) => {
      const trimmed = title.trim().slice(0, 24);
      if (!trimmed) return;
      const safeIcon = sanitizeScreenIcon(icon);
      const currentScreens = latestRef.current.screens;
      const currentActiveScreenId = activeScreenIdRef.current;

      if (screenId) {
        const next = currentScreens.map((screen) =>
          screen.id === screenId ? { ...screen, title: trimmed, icon: safeIcon } : screen
        );
        if (!persistScreens(next, currentActiveScreenId)) return;
        setScreens(next);
        showToast(`已保存「${trimmed}」`);
        return;
      }

      const newScreen: VirtualScreen = {
        id: createId('screen'),
        title: trimmed,
        icon: safeIcon,
        items: normalizeScreenItems([], false),
        createdAt: Date.now(),
      };
      const next = [...currentScreens, newScreen];
      if (!persistScreens(next, newScreen.id)) return;
      setScreens(next);
      setActiveScreenId(newScreen.id);
      activeScreenIdRef.current = newScreen.id;
      setOpenFolderId(null);
      showToast(`已新建分屏「${trimmed}」`);
    },
    [persistScreens, showToast]
  );

  const deleteScreen = useCallback(
    (id: string) => {
      const currentScreens = latestRef.current.screens;
      const currentActiveScreenId = activeScreenIdRef.current;
      if (currentScreens.length <= 1 || id === currentScreens[0]?.id) return;
      const target = currentScreens.find((screen) => screen.id === id);
      if (!target) return;
      const next = currentScreens.filter((screen) => screen.id !== id);
      const nextActiveScreenId = currentActiveScreenId === id ? next[0].id : currentActiveScreenId;
      if (!persistScreens(next, nextActiveScreenId)) return;
      setScreens(next);
      if (nextActiveScreenId !== currentActiveScreenId) {
        setActiveScreenId(nextActiveScreenId);
        activeScreenIdRef.current = nextActiveScreenId;
        setOpenFolderId(null);
      }
      showToast(`已删除分屏「${target.title}」`);
    },
    [persistScreens, showToast]
  );

  return {
    desktopItems,
    screens,
    activeScreenId,
    activeScreen: screens.find((screen) => screen.id === activeScreenId) ?? screens[0],
    settings,
    themePresets,
    bookmarks,
    bookmarkFolders,
    bookmarksLoading,
    bookmarksError,
    contextMenu,
    isLightSurface,
    activeBuiltInWallpaper,
    isCustomImage:
      settings.wallpaperId === 'custom' &&
      Boolean(settings.customWallpaperUrl) &&
      !customWallpaperBroken,
    setCustomWallpaperBroken,
    rootFolders,
    allFolderOptions,
    activeFolder,
    activeBreadcrumbs,
    favoritesState,
    trashEntries,
    toolboxModalOpen,
    profileModalOpen,
    wallpaperModalOpen,
    folderCreateOpen,
    settingsState,
    siteModalState,
    screenModalState,
    auth,
    sync,
    actions: {
      closeContextMenu,
      showDesktopContextMenu,
      showItemContextMenu,
      showMoreItemMenu,
      handleTriggerAction,
      handleReorderDesktopItems,
      handleMoveItemToFolder,
      handleMoveItemOutToDesktop,
      handleRenameFolder,
      handleCreateFolder,
      handleReorderInFolder,
      handleDeleteItemInFolder,
      handleDissolveFolder,
      handleDeleteDesktopItem,
      handleSaveSite,
      handleAddBookmarkToDesktop,
      handleAddBookmarkFolderToDesktop,
      handleDeleteBookmark,
      handleUpdateBookmark,
      handleMoveBookmarkToFolder,
      handleRestoreBookmark,
      handleDeleteBookmarkPermanently,
      reloadBookmarks,
      handleUpdateSettings,
      handleExportData,
      handleImportData,
      handleResetAll,
      openUrlDirect,
      openFolder,
      closeFolder,
      openFavorites,
      closeFavorites,
      openToolbox,
      closeToolbox,
      openProfile,
      closeProfile,
      openWallpaper,
      closeWallpaper,
      openCreateFolder,
      closeCreateFolder,
      openSettings,
      closeSettings,
      openSiteEditor,
      closeSiteEditor,
      selectScreen,
      openScreenModal,
      closeScreenModal,
      saveScreen,
      deleteScreen,
    },
  };
}

export type HomePageController = ReturnType<typeof useHomePageController>;
