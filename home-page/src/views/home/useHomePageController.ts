import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContextMenuTarget } from './components/ContextMenu';
import {
  BUILT_IN_WALLPAPERS,
  DEFAULT_SETTINGS,
  DEFAULT_SYSTEM_ACTIONS,
  INITIAL_DESKTOP_ITEMS,
} from '../../data/mockData';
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
import { showToast } from '../../components/Toast';
import {
  fetchHomeConfig,
  HomeConfigPayload,
  RemoteHomeConfig,
  saveHomeConfig,
} from '../../services/homeConfigApi';
import { useAuthSession } from './profile/useAuthSession';

export type SettingsTab = 'behavior' | 'about' | 'data';
export type HomeSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'conflict';

export interface HomeSyncController {
  status: HomeSyncStatus;
  error: string | null;
  hasConflict: boolean;
  retry: () => Promise<void>;
  resolveConflict: (choice: 'remote' | 'local') => Promise<void>;
  upload: () => Promise<boolean>;
  download: () => Promise<boolean>;
}

const CONFIG_SCHEMA_VERSION = 1;
const SYNC_DEBOUNCE_MS = 1500;

const STORAGE_KEYS = {
  items: 'wenlong_home_items_v2',
  settings: 'wenlong_home_settings_v1',
};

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

const serializeSnapshot = (items: DesktopItem[], currentSettings: AppSettings): string =>
  JSON.stringify({ desktopItems: items, settings: currentSettings });

export function useHomePageController() {
  const auth = useAuthSession();
  const [desktopItems, setDesktopItems] = useState<DesktopItem[]>(loadDesktopItemsWithActions);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStored<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolderEntry[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [bookmarksError, setBookmarksError] = useState<string | null>(null);
  const [customWallpaperBroken, setCustomWallpaperBroken] = useState(false);
  const [customWallpaperLuminance, setCustomWallpaperLuminance] = useState<number | null>(null);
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
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);

  const [syncStatus, setSyncStatus] = useState<HomeSyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflictRemote, setConflictRemote] = useState<RemoteHomeConfig | null>(null);

  const latestRef = useRef({
    desktopItems,
    settings,
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  });
  latestRef.current = {
    desktopItems,
    settings,
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  };
  const conflictRef = useRef(false);
  conflictRef.current = syncStatus === 'conflict';
  const lastSyncedSnapshotRef = useRef<string | null>(null);
  if (lastSyncedSnapshotRef.current === null) {
    lastSyncedSnapshotRef.current = serializeSnapshot(desktopItems, settings);
  }
  const revisionRef = useRef(0);
  const syncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const needsPullRef = useRef(false);
  const scheduleUploadRef = useRef<() => void>(() => {});

  const applyRemoteConfig = useCallback((remote: RemoteHomeConfig) => {
    const items = withRequiredSystemActions(
      filterRemovedActions(normalizeItemIds(remote.desktopItems ?? []))
    );
    const nextSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
    lastSyncedSnapshotRef.current = serializeSnapshot(items, nextSettings);
    revisionRef.current = remote.revision ?? 1;
    needsPullRef.current = false;
    setConflictRemote(null);
    setSyncError(null);
    setSyncStatus('synced');
    setDesktopItems(items);
    setSettings(nextSettings);
  }, []);

  const uploadLocalConfig = useCallback(
    async (force = false, overrideRevision?: number) => {
      const { jwt, userId, loading, desktopItems: items, settings: currentSettings } =
        latestRef.current;
      if (!jwt || userId === null || loading || syncInFlightRef.current) return;
      const snapshot = serializeSnapshot(items, currentSettings);
      if (!force && snapshot === lastSyncedSnapshotRef.current && revisionRef.current > 0) return;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const result = await saveHomeConfig(jwt, {
          desktopItems: items,
          settings: currentSettings,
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
        lastSyncedSnapshotRef.current = snapshot;
        revisionRef.current = result.config.revision ?? 1;
        needsPullRef.current = false;
        setConflictRemote(null);
        const latestSnapshot = serializeSnapshot(
          latestRef.current.desktopItems,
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
    []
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
    const { jwt, userId, loading, desktopItems: items, settings: currentSettings } =
      latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    needsPullRef.current = false;
    try {
      const remote = await fetchHomeConfig(jwt);
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
      if (!remote.found) {
        lastSyncedSnapshotRef.current = null;
        revisionRef.current = 0;
        syncInFlightRef.current = false;
        await uploadLocalConfig(true);
        return;
      }
      const remoteItems = withRequiredSystemActions(
        filterRemovedActions(normalizeItemIds(remote.desktopItems ?? []))
      );
      const remoteSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      const remoteSnapshot = serializeSnapshot(remoteItems, remoteSettings);
      const localSnapshot = serializeSnapshot(items, currentSettings);
      if (
        lastSyncedSnapshotRef.current !== localSnapshot &&
        localSnapshot !== remoteSnapshot
      ) {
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
      syncInFlightRef.current = false;
    }
  }, [applyRemoteConfig, uploadLocalConfig]);

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user || !auth.jwt) {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      revisionRef.current = 0;
      lastSyncedSnapshotRef.current = serializeSnapshot(
        latestRef.current.desktopItems,
        latestRef.current.settings
      );
      setConflictRemote(null);
      setSyncError(null);
      setSyncStatus('idle');
      return;
    }
    void pullRemoteConfig();
  }, [auth.user?.id, auth.jwt, auth.loading, pullRemoteConfig]);

  useEffect(() => {
    const snapshot = serializeSnapshot(desktopItems, settings);
    const { userId, loading } = latestRef.current;
    if (userId === null || loading || conflictRef.current) return;
    if (snapshot === lastSyncedSnapshotRef.current) return;
    scheduleUpload();
  }, [desktopItems, settings, scheduleUpload]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      void uploadLocalConfig();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [uploadLocalConfig]);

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
    const { jwt, userId, loading, desktopItems: items, settings: currentSettings } =
      latestRef.current;
    if (!jwt || userId === null || loading) return false;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remote = await fetchHomeConfig(jwt);
      const payload: HomeConfigPayload = {
        desktopItems: items,
        settings: currentSettings,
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
      lastSyncedSnapshotRef.current = serializeSnapshot(items, currentSettings);
      revisionRef.current = result.config.revision ?? 1;
      setConflictRemote(null);
      setSyncStatus('synced');
      return true;
    } catch (cause) {
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '上传失败');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  const forceDownloadConfig = useCallback(async (): Promise<boolean> => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading) return false;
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

  const sync: HomeSyncController = {
    status: syncStatus,
    error: syncError,
    hasConflict: conflictRemote !== null,
    retry: retrySync,
    resolveConflict: resolveSyncConflict,
    upload: forceUploadConfig,
    download: forceDownloadConfig,
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.items, JSON.stringify(desktopItems));
    } catch {
      // Ignore quota errors
    }
  }, [desktopItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      LEGACY_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Ignore storage errors
    }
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

  const activeBuiltInWallpaper = useMemo(
    () =>
      BUILT_IN_WALLPAPERS.find((w) => w.id === settings.wallpaperId) ||
      BUILT_IN_WALLPAPERS[0],
    [settings.wallpaperId]
  );

  // 自定义壁纸无法从预设元数据判断明暗，需采样真实图片亮度来自动选择深浅色表面。
  useEffect(() => {
    const url = settings.wallpaperId === 'custom' ? settings.customWallpaperUrl : '';
    if (!url || customWallpaperBroken) {
      setCustomWallpaperLuminance(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let total = 0;
        for (let i = 0; i < data.length; i += 4) {
          total +=
            0.2126 * (data[i] / 255) +
            0.7152 * (data[i + 1] / 255) +
            0.0722 * (data[i + 2] / 255);
        }
        if (!cancelled) {
          setCustomWallpaperLuminance(total / (data.length / 4));
        }
      } catch {
        // 跨域图片会污染画布，无法读取像素，回退到遮罩浓度判断。
        if (!cancelled) setCustomWallpaperLuminance(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setCustomWallpaperLuminance(null);
    };
    img.src = url;

    return () => {
      cancelled = true;
    };
  }, [settings.wallpaperId, settings.customWallpaperUrl, customWallpaperBroken]);

  const usesCustomWallpaper =
    settings.wallpaperId === 'custom' &&
    Boolean(settings.customWallpaperUrl) &&
    !customWallpaperBroken;

  const isLightSurface = useMemo(() => {
    if (settings.surfaceTheme === 'light') return true;
    if (settings.surfaceTheme === 'dark') return false;
    if (usesCustomWallpaper) {
      if (customWallpaperLuminance !== null) {
        // 图片亮度叠加暗角遮罩后的等效亮度，决定表面使用深色还是浅色。
        return customWallpaperLuminance * (1 - settings.wallpaperDim / 100) >= 0.45;
      }
      return settings.wallpaperDim < 40;
    }
    return activeBuiltInWallpaper.recommendedTheme === 'light' && settings.wallpaperDim < 35;
  }, [
    settings.surfaceTheme,
    settings.wallpaperDim,
    usesCustomWallpaper,
    customWallpaperLuminance,
    activeBuiltInWallpaper,
  ]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', !isLightSurface);
  }, [isLightSurface]);

  useEffect(() => {
    const raw = Number(settings.tileSize);
    const tileSize = Number.isFinite(raw) ? Math.min(84, Math.max(56, raw)) : 72;
    document.documentElement.style.setProperty('--tile-size', `${tileSize}px`);
  }, [settings.tileSize]);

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
  }, [desktopItems, settings, bookmarks, showToast]);

  const handleImportData = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || !Array.isArray(parsed.desktopItems)) return false;
        setDesktopItems(
          withRequiredSystemActions(filterRemovedActions(parsed.desktopItems as DesktopItem[]))
        );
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
    [showToast]
  );

  const handleResetAll = useCallback(() => {
    setDesktopItems(INITIAL_DESKTOP_ITEMS);
    setSettings(DEFAULT_SETTINGS);
    setOpenFolderId(null);
    showToast('已恢复默认桌面与设置');
  }, [showToast]);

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

  return {
    desktopItems,
    settings,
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
    },
  };
}

export type HomePageController = ReturnType<typeof useHomePageController>;
