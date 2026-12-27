import { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CLOUD_FAVORITES_MOCK, DEFAULT_SETTINGS } from '../../../data/mockData';
import { ThemePreset, mergeThemePresets } from '../../../data/themePresets';
import { HomeConfigPayload, RemoteHomeConfig, fetchHomeConfig, getClientMeta, saveHomeConfig } from '../../../services/homeConfigApi';
import {
  CloudBookmarksData,
  SyncHistory,
  SyncSnapshot,
  syncHistoryApi,
} from '../../../services/syncHistoryApi';
import { normalizeThemePresets } from '../../../services/themeApi';
import { AppSettings, VirtualScreen } from '../../../types';
import { AuthSessionController } from '../profile/useAuthSession';
import {
  CONFIG_SCHEMA_VERSION,
  HomeLatestRef,
  HomeSyncController,
  HomeSyncStatus,
  STORAGE_KEYS,
  clearStored,
  loadStored,
  markSettingsUpdated,
  resolveRemoteScreens,
  saveStored,
  serializeSnapshot,
} from './homeControllerShared';

interface UseHomeSyncParams {
  auth: AuthSessionController;
  latestRef: HomeLatestRef;
  setScreens: Dispatch<SetStateAction<VirtualScreen[]>>;
  setActiveScreenId: Dispatch<SetStateAction<string>>;
  setSettings: Dispatch<SetStateAction<AppSettings>>;
  setThemePresets: Dispatch<SetStateAction<ThemePreset[]>>;
  setOpenFolderId: Dispatch<SetStateAction<string | null>>;
  flushLocalScreens: () => void;
}

export function useHomeSync({
  auth,
  latestRef,
  setScreens,
  setActiveScreenId,
  setSettings,
  setThemePresets,
  setOpenFolderId,
  flushLocalScreens,
}: UseHomeSyncParams) {
  const [syncStatus, setSyncStatus] = useState<HomeSyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncHistory, setSyncHistory] = useState<SyncHistory>({ versions: [], pointer: -1 });

  const lastSyncedSnapshotRef = useRef<string | null>(
    loadStored<string | null>(STORAGE_KEYS.syncedSnapshot, null)
  );
  const syncInFlightRef = useRef<string | null>(null);
  const needsPullRef = useRef(false);

  const markSynced = useCallback((snapshot: string | null) => {
    lastSyncedSnapshotRef.current = snapshot;
    if (snapshot === null) clearStored(STORAGE_KEYS.syncedSnapshot);
    else saveStored(STORAGE_KEYS.syncedSnapshot, snapshot);
  }, []);

  const applyRemoteConfig = useCallback(
    (remote: RemoteHomeConfig, preferLocalSettings = false) => {
      const state = latestRef.current;
      const { screens: localScreens, activeScreenId: localActiveScreenId } = state;
      const { screens: nextScreens, activeScreenId: nextActiveScreenId } = resolveRemoteScreens(
        remote,
        localScreens,
        localActiveScreenId
      );
      const localUpdatedAt = loadStored<number>(STORAGE_KEYS.settingsUpdatedAt, 0);
      const remoteUpdatedAt = remote.clientUpdatedAt ?? 0;
      const nextSettings: AppSettings =
        preferLocalSettings && localUpdatedAt > remoteUpdatedAt
          ? state.settings
          : { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      markSynced(
        serializeSnapshot({
          ...latestRef.current,
          screens: nextScreens,
          activeScreenId: nextActiveScreenId,
          settings: nextSettings,
        })
      );
      needsPullRef.current = false;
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
    [markSynced, setScreens, setActiveScreenId, setOpenFolderId, setSettings, setThemePresets]
  );

  const buildPayload = useCallback(
    (state: HomeLatestRef['current'], versionLabel?: string): HomeConfigPayload => ({
      desktopItems: state.screens.find((screen) => screen.id === state.activeScreenId)?.items ?? [],
      screens: state.screens,
      activeScreenId: state.activeScreenId,
      settings: state.settings,
      themePresets: state.themePresets,
      bookmarks: state.bookmarks,
      bookmarkTree: state.browserBookmarkTree,
      bookmarkFolders: state.bookmarkFolders,
      trashEntries: state.trashEntries,
      schemaVersion: CONFIG_SCHEMA_VERSION,
      clientUpdatedAt: Date.now(),
      ...getClientMeta(),
      ...(versionLabel ? { versionLabel } : {}),
    }),
    []
  );

  const uploadLocalConfig = useCallback(
    async (force = false) => {
      const state = latestRef.current;
      const { jwt, userId, loading } = state;
      if (!jwt || userId === null || loading) return;
      if (syncInFlightRef.current) return;
      const authKey = `${userId}:${jwt}`;
      const snapshot = serializeSnapshot(state);
      if (!force && snapshot === lastSyncedSnapshotRef.current && lastSyncedSnapshotRef.current !== null) return;

      syncInFlightRef.current = authKey;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        await saveHomeConfig(jwt, buildPayload(state));
        if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
        markSynced(snapshot);
        needsPullRef.current = false;
        setSyncStatus('synced');
      } catch (cause) {
        setSyncStatus('error');
        setSyncError(cause instanceof Error ? cause.message : '同步失败');
      } finally {
        if (syncInFlightRef.current === authKey) syncInFlightRef.current = null;
      }
    },
    [latestRef, markSynced, buildPayload]
  );

  const pullRemoteConfig = useCallback(async () => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading) return;
    const authKey = `${userId}:${jwt}`;
    if (syncInFlightRef.current === authKey) return;
    syncInFlightRef.current = authKey;
    setSyncStatus('syncing');
    setSyncError(null);
    needsPullRef.current = false;
    try {
      const remote = await fetchHomeConfig(jwt);
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
      if (!remote.found) {
        markSynced(null);
        setSyncError(null);
        setSyncStatus('idle');
        return;
      }
      applyRemoteConfig(remote, true);
    } catch (cause) {
      needsPullRef.current = true;
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '同步失败');
    } finally {
      if (syncInFlightRef.current === authKey) syncInFlightRef.current = null;
    }
  }, [applyRemoteConfig, latestRef, markSynced]);

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user || !auth.jwt) {
      markSynced(null);
      setSyncError(null);
      setSyncStatus('idle');
      return;
    }
    void pullRemoteConfig();
  }, [auth.user?.id, auth.jwt, auth.loading, pullRemoteConfig, markSynced]);

  useEffect(() => {
    const handlePageHide = () => flushLocalScreens();
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [flushLocalScreens]);

  const retrySync = useCallback(async () => {
    if (needsPullRef.current) await pullRemoteConfig();
    else await uploadLocalConfig(true);
  }, [pullRemoteConfig, uploadLocalConfig]);

  const forceUploadConfig = useCallback(async (): Promise<boolean> => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return false;
    const authKey = `${userId}:${jwt}`;
    syncInFlightRef.current = authKey;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const state = latestRef.current;
      const result = await saveHomeConfig(jwt, buildPayload(state, '上传配置'));
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return false;
      markSynced(serializeSnapshot(state));
      setSyncStatus('synced');
      if (result.history) {
        const nextHistory = result.history;
        setSyncHistory((current) => {
          const activeId = current.versions[current.pointer]?.id;
          const pointer = activeId ? nextHistory.versions.findIndex((v) => v.id === activeId) : -1;
          return pointer >= 0 ? { ...nextHistory, pointer } : nextHistory;
        });
      }
      return true;
    } catch (cause) {
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '上传失败');
      return false;
    } finally {
      if (syncInFlightRef.current === authKey) syncInFlightRef.current = null;
    }
  }, [latestRef, markSynced, buildPayload]);

  const forceDownloadConfig = useCallback(async (): Promise<boolean> => {
    const { jwt, userId, loading } = latestRef.current;
    if (!jwt || userId === null || loading || syncInFlightRef.current) return false;
    const authKey = `${userId}:${jwt}`;
    syncInFlightRef.current = authKey;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remote = await fetchHomeConfig(jwt);
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return false;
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
      if (syncInFlightRef.current === authKey) syncInFlightRef.current = null;
    }
  }, [applyRemoteConfig, latestRef]);

  useEffect(() => {
    if (auth.loading || !auth.user || !auth.jwt) {
      setSyncHistory({ versions: [], pointer: -1 });
      return;
    }
    let active = true;
    const token = auth.jwt;
    void syncHistoryApi
      .fetchHistory(token)
      .then((history) => {
        if (active) setSyncHistory(history);
      })
      .catch((cause: unknown) => {
        if (active) setSyncError(cause instanceof Error ? cause.message : '读取同步记录失败');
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
      markSettingsUpdated();
      const nextSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(snapshot.settings ?? {}) };
      setSyncHistory((current) => ({ ...current, pointer: index }));
      setScreens(snapshot.screens);
      setActiveScreenId(snapshot.activeScreenId);
      setOpenFolderId(null);
      setSettings(nextSettings);
    },
    [syncHistory, setScreens, setActiveScreenId, setOpenFolderId, setSettings]
  );

  const deleteSyncVersion = useCallback(
    async (versionId: string) => {
      const { jwt } = latestRef.current;
      if (!jwt) return;
      try {
        setSyncHistory(await syncHistoryApi.deleteVersion(jwt, versionId));
      } catch (cause) {
        setSyncError(cause instanceof Error ? cause.message : '删除记录失败');
      }
    },
    [latestRef]
  );

  const recordSyncVersion = useCallback(
    async (label = '保存配置') => {
      const { jwt } = latestRef.current;
      if (!jwt) return;
      const state = latestRef.current;
      const snapshot: SyncSnapshot = {
        screens: state.screens,
        activeScreenId: state.activeScreenId,
        settings: state.settings,
      };
      try {
        setSyncHistory(
          await syncHistoryApi.appendVersion(jwt, snapshot, label, getClientMeta())
        );
      } catch (cause) {
        setSyncError(cause instanceof Error ? cause.message : '保存记录失败');
      }
    },
    [latestRef]
  );

  const uploadBookmarks = useCallback(
    async (bookmarks: CloudBookmarksData): Promise<boolean> => {
      const state = latestRef.current;
      const { jwt, userId, loading } = state;
      if (!jwt || userId === null || loading || syncInFlightRef.current) return false;
      const authKey = `${userId}:${jwt}`;
      syncInFlightRef.current = authKey;
      try {
        const snapshot: SyncSnapshot = {
          screens: state.screens,
          activeScreenId: state.activeScreenId,
          settings: state.settings,
        };
        setSyncHistory(
          await syncHistoryApi.appendVersion(jwt, snapshot, '同步收藏夹', getClientMeta(), bookmarks)
        );
        return true;
      } catch (cause) {
        setSyncError(cause instanceof Error ? cause.message : '同步收藏夹失败');
        return false;
      } finally {
        if (syncInFlightRef.current === authKey) syncInFlightRef.current = null;
      }
    },
    [latestRef]
  );

  const cloudBookmarks = useMemo(() => {
    for (let i = syncHistory.versions.length - 1; i >= 0; i -= 1) {
      const bookmarks = syncHistory.versions[i].bookmarks;
      if (bookmarks && Array.isArray(bookmarks.bookmarks) && Array.isArray(bookmarks.tree)) {
        return bookmarks;
      }
    }
    return CLOUD_FAVORITES_MOCK;
  }, [syncHistory.versions]);

  const refreshSyncHistory = useCallback(async () => {
    const { jwt } = latestRef.current;
    if (!jwt) return false;
    try {
      setSyncHistory(await syncHistoryApi.fetchHistory(jwt));
      return true;
    } catch (cause) {
      setSyncError(cause instanceof Error ? cause.message : '刷新记录失败');
      return false;
    }
  }, [latestRef]);

  const sync: HomeSyncController = {
    status: syncStatus,
    error: syncError,
    history: syncHistory,
    activeVersionId: syncHistory.versions[syncHistory.pointer]?.id ?? null,
    cloudBookmarks,
    syncBookmarks: uploadBookmarks,
    selectVersion: selectSyncVersion,
    deleteVersion: deleteSyncVersion,
    recordVersion: recordSyncVersion,
    refreshHistory: refreshSyncHistory,
    retry: retrySync,
    upload: forceUploadConfig,
    download: forceDownloadConfig,
  };

  return { sync };
}
