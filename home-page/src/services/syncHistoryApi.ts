import type { AppSettings, VirtualScreen } from '../types';
import { createMockSyncHistory } from '../data/mockSyncHistory';

export const MAX_SYNC_VERSIONS = 20;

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
}

export interface SyncHistory {
  versions: SyncVersion[];
  pointer: number;
}

export interface SyncHistoryApi {
  fetchHistory(): Promise<SyncHistory>;
  appendVersion(snapshot: SyncSnapshot, label: string): Promise<SyncHistory>;
  rollbackTo(versionId: string): Promise<SyncHistory>;
  deleteVersion(versionId: string): Promise<SyncHistory>;
}

function cloneHistory(history: SyncHistory): SyncHistory {
  return JSON.parse(JSON.stringify(history)) as SyncHistory;
}

function createStaticSyncHistoryApi(): SyncHistoryApi {
  let history = createMockSyncHistory();

  return {
    async fetchHistory() {
      return cloneHistory(history);
    },
    async appendVersion(snapshot, label) {
      const version: SyncVersion = {
        id: `sync-version-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        label,
        createdAt: Date.now(),
        snapshot: JSON.parse(JSON.stringify(snapshot)) as SyncSnapshot,
      };
      const kept = history.versions.slice(0, history.pointer + 1);
      kept.push(version);
      const versions = kept.slice(-MAX_SYNC_VERSIONS);
      history = { versions, pointer: versions.length - 1 };
      return cloneHistory(history);
    },
    async rollbackTo(versionId) {
      const index = history.versions.findIndex((version) => version.id === versionId);
      if (index >= 0 && index !== history.pointer) {
        history = { ...history, pointer: index };
      }
      return cloneHistory(history);
    },
    async deleteVersion(versionId) {
      const index = history.versions.findIndex((version) => version.id === versionId);
      if (index >= 0) {
        const versions = history.versions.filter((_, i) => i !== index);
        let pointer = history.pointer;
        if (index < pointer) pointer -= 1;
        else if (index === pointer) pointer = index - 1;
        history = {
          versions,
          pointer: versions.length === 0 ? -1 : Math.min(Math.max(pointer, 0), versions.length - 1),
        };
      }
      return cloneHistory(history);
    },
  };
}

export const syncHistoryApi: SyncHistoryApi = createStaticSyncHistoryApi();
