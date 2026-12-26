import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from '../../../data/mockData';
import { ThemePreset, mergeThemePresets } from '../../../data/themePresets';
import { HomeConfigPayload, RemoteHomeConfig, fetchHomeConfig, saveHomeConfig } from '../../../services/homeConfigApi';
import { SyncHistory, SyncSnapshot, syncHistoryApi } from '../../../services/syncHistoryApi';
import { normalizeThemePresets } from '../../../services/themeApi';
import { AppSettings, BookmarkEntry, BookmarkFolderEntry, VirtualScreen } from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { AuthSessionController } from '../profile/useAuthSession';
import {
  CONFIG_SCHEMA_VERSION,
  HomeLatestRef,
  HomeSyncController,
  HomeSyncStatus,
  STORAGE_KEYS,
  SYNC_DEBOUNCE_MS,
  clearStored,
  loadStored,
  resolveRemoteScreens,
  saveStored,
  serializeSnapshot,
} from './homeControllerShared';

interface UseHomeSyncParams {
  auth: AuthSessionController;
  latestRef: HomeLatestRef;
  screens: VirtualScreen[];
  activeScreenId: string;
  settings: AppSettings;
  themePresets: ThemePreset[];
  bookmarks: BookmarkEntry[];
  bookmarkFolders: BookmarkFolderEntry[];
  trashEntries: TrashBookmarkEntry[];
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
  screens,
  activeScreenId,
  settings,
  themePresets,
  bookmarks,
  bookmarkFolders,
  trashEntries,
  setScreens,
  setActiveScreenId,
  setSettings,
  setThemePresets,
  setOpenFolderId,
  flushLocalScreens,
}: UseHomeSyncParams) {
  const [conflictRemote, setConflictRemote] = useState<RemoteHomeConfig | null>(null);
  const [syncStatus, setSyncStatus] = useState<HomeSyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncHistory, setSyncHistory] = useState<SyncHistory>({ versions: [], pointer: -1 });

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

  const applyRemoteConfig = useCallback(
    (remote: RemoteHomeConfig) => {
      const { screens: localScreens, activeScreenId: localActiveScreenId } = latestRef.current;
      const { screens: nextScreens, activeScreenId: nextActiveScreenId } = resolveRemoteScreens(
        remote,
        localScreens,
        localActiveScreenId
      );
      const nextSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      markSynced(
        serializeSnapshot({
          ...latestRef.current,
          screens: nextScreens,
          activeScreenId: nextActiveScreenId,
          settings: nextSettings,
        })
      );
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
    [markSynced, setScreens, setActiveScreenId, setOpenFolderId, setSettings, setThemePresets]
  );

  const buildPayload = useCallback(
    (state: HomeLatestRef['current'], revision: number, versionLabel?: string): HomeConfigPayload => ({
      desktopItems: state.screens.find((screen) => screen.id === state.activeScreenId)?.items ?? [],
      screens: state.screens,
      activeScreenId: state.activeScreenId,
      settings: state.settings,
      themePresets: state.themePresets,
      bookmarks: state.bookmarks,
      bookmarkFolders: state.bookmarkFolders,
      trashEntries: state.trashEntries,
      schemaVersion: CONFIG_SCHEMA_VERSION,
      clientUpdatedAt: Date.now(),
      revision,
      ...(versionLabel ? { versionLabel } : {}),
    }),
    []
  );

  const uploadLocalConfig = useCallback(
    async (force = false, overrideRevision?: number) => {
      const state = latestRef.current;
      const { jwt, userId, loading } = state;
      if (!jwt || userId === null || loading) return;
      if (syncInFlightRef.current) return;
      const snapshot = serializeSnapshot(state);
      if (!force && snapshot === lastSyncedSnapshotRef.current && revisionRef.current > 0) return;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const result = await saveHomeConfig(jwt, buildPayload(state, overrideRevision ?? revisionRef.current));
        if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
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
        const latestSnapshot = serializeSnapshot(latestRef.current);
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
    [latestRef, markSynced, buildPayload]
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
        revisionRef.current = remote.revision ?? 0;
        syncInFlightRef.current = false;
        uploadStarted = true;
        await uploadLocalConfig(true, revisionRef.current);
        return;
      }
      const { screens: remoteScreens, activeScreenId: remoteActiveScreenId } = resolveRemoteScreens(
        remote,
        latestRef.current.screens,
        latestRef.current.activeScreenId
      );
      const remoteSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(remote.settings ?? {}) };
      const remoteSnapshot = serializeSnapshot({
        ...latestRef.current,
        screens: remoteScreens,
        activeScreenId: remoteActiveScreenId,
        settings: remoteSettings,
      });
      const localSnapshot = serializeSnapshot(latestRef.current);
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
  }, [applyRemoteConfig, latestRef, markSynced, uploadLocalConfig]);

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user || !auth.jwt) {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      revisionRef.current = 0;
      markSynced(null);
      clearStored(STORAGE_KEYS.conflict);
      setConflictRemote(null);
      setSyncError(null);
      setSyncStatus('idle');
      return;
    }
    void pullRemoteConfig();
  }, [auth.user?.id, auth.jwt, auth.loading, pullRemoteConfig, markSynced]);

  useEffect(() => {
    const snapshot = serializeSnapshot({
      ...latestRef.current,
      screens,
      activeScreenId,
      settings,
      themePresets,
      bookmarks,
      bookmarkFolders,
      trashEntries,
    });
    const { userId, loading } = latestRef.current;
    if (userId === null || loading || conflictRef.current) return;
    if (snapshot === lastSyncedSnapshotRef.current) return;
    scheduleUpload();
  }, [
    screens,
    activeScreenId,
    settings,
    themePresets,
    bookmarks,
    bookmarkFolders,
    trashEntries,
    scheduleUpload,
    latestRef,
  ]);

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
      document.removeEventListener('pagehide', handlePageHide);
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
    const state = latestRef.current;
    const { jwt, userId, loading } = state;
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
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return false;
      let result = await saveHomeConfig(
        jwt,
        buildPayload(state, remote.revision ?? 0, '上传配置')
      );
      if (result.status === 'conflict') {
        result = await saveHomeConfig(
          jwt,
          buildPayload(state, result.remote.revision ?? 0, '上传配置')
        );
      }
      if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return false;
      if (result.status === 'conflict') {
        setConflictRemote(result.remote);
        setSyncStatus('conflict');
        return false;
      }
      const uploadedSnapshot = serializeSnapshot(state);
      const latestSnapshot = serializeSnapshot(latestRef.current);
      markSynced(latestSnapshot === uploadedSnapshot ? latestSnapshot : null);
      revisionRef.current = result.config.revision ?? 1;
      setConflictRemote(null);
      setSyncStatus('synced');
      if (result.config.history) setSyncHistory(result.config.history);
      if (latestSnapshot !== uploadedSnapshot) scheduleUploadRef.current();
      return true;
    } catch (cause) {
      setSyncStatus('error');
      setSyncError(cause instanceof Error ? cause.message : '上传失败');
      return false;
    } finally {
      syncInFlightRef.current = false;
    }
  }, [latestRef, markSynced, buildPayload]);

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
      syncInFlightRef.current = false;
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
      const { jwt, userId } = latestRef.current;
      if (!jwt || userId === null) return;
      const { snapshot } = syncHistory.versions[index];
      try {
        const nextHistory = await syncHistoryApi.rollbackTo(jwt, versionId);
        setSyncHistory(nextHistory);
        const nextSettings: AppSettings = { ...DEFAULT_SETTINGS, ...(snapshot.settings ?? {}) };
        const result = await saveHomeConfig(
          jwt,
          buildPayload(
            {
              ...latestRef.current,
              screens: snapshot.screens,
              activeScreenId: snapshot.activeScreenId,
              settings: nextSettings,
            },
            revisionRef.current
          )
        );
        if (latestRef.current.jwt !== jwt || latestRef.current.userId !== userId) return;
        if (result.status === 'conflict') {
          setConflictRemote(result.remote);
          setSyncStatus('conflict');
          return;
        }
        markSynced(
          serializeSnapshot({
            ...latestRef.current,
            screens: snapshot.screens,
            activeScreenId: snapshot.activeScreenId,
            settings: nextSettings,
          })
        );
        revisionRef.current = result.config.revision ?? 1;
        setConflictRemote(null);
        setSyncError(null);
        setSyncStatus('synced');
        setScreens(snapshot.screens);
        setActiveScreenId(snapshot.activeScreenId);
        setOpenFolderId(null);
        setSettings(nextSettings);
      } catch (cause) {
        setSyncStatus('error');
        setSyncError(cause instanceof Error ? cause.message : '还原失败');
      }
    },
    [syncHistory, latestRef, markSynced, buildPayload, setScreens, setActiveScreenId, setOpenFolderId, setSettings]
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
        setSyncHistory(await syncHistoryApi.appendVersion(jwt, snapshot, label));
      } catch (cause) {
        setSyncError(cause instanceof Error ? cause.message : '保存记录失败');
      }
    },
    [latestRef]
  );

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
    hasConflict: conflictRemote !== null,
    history: syncHistory,
    activeVersionId: syncHistory.versions[syncHistory.pointer]?.id ?? null,
    selectVersion: selectSyncVersion,
    deleteVersion: deleteSyncVersion,
    recordVersion: recordSyncVersion,
    refreshHistory: refreshSyncHistory,
    retry: retrySync,
    resolveConflict: resolveSyncConflict,
    upload: forceUploadConfig,
    download: forceDownloadConfig,
  };

  useEffect(() => {
    if (conflictRemote === null) clearStored(STORAGE_KEYS.conflict);
  }, [conflictRemote]);

  return { sync };
}
