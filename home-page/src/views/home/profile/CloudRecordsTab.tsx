import React from 'react';
import { Cloud, History, RefreshCw, Trash2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '../../../components/ui/button';
import type { HomeSyncController } from '../useHomePageController';
import { ClientMetaIcons, formatVersionTime } from './ProfileCommon';
import type { AuthSessionController } from './useAuthSession';
import type { ProfileModalController } from './useProfileModal';

interface CloudRecordsTabProps {
  auth: AuthSessionController;
  sync: HomeSyncController;
  configBusy: boolean;
  panel: ProfileModalController['cloudTab'];
}

export const CloudRecordsTab: React.FC<CloudRecordsTabProps> = ({
  auth,
  sync,
  configBusy,
  panel,
}) => {
  const { submitting } = auth;
  const {
    switchingVersionId,
    refreshingHistory,
    handleUpload,
    handleSelectVersion,
    handleDeleteVersion,
    handleRefreshHistory,
  } = panel;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-sm  shrink-0">
          <Cloud className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--app-dark-muted)]" />
          云端配置
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={submitting || configBusy || sync.status === 'syncing'}
          onClick={handleUpload}
        >
          <Upload className="w-3.5 h-3.5" />
          上传
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm ">
            <History className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--app-dark-muted)]" />
            同步记录
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="刷新同步记录"
              title="刷新"
              disabled={refreshingHistory}
              onClick={() => void handleRefreshHistory()}
              className="w-7 h-7 rounded-lg grid place-items-center shrink-0 text-slate-400 dark:text-[var(--app-dark-muted)] hover:text-slate-700 dark:hover:text-[var(--app-dark-text)] hover:bg-slate-200/60 dark:hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshingHistory && 'animate-spin')} />
            </button>
          </div>
        </div>
        <div className="max-h-60 overflow-y-auto desk-scroll space-y-1 pr-0.5">
          {sync.history.versions.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-400 dark:text-[var(--app-dark-muted)]">
              暂无记录
            </div>
          )}
          {[...sync.history.versions].reverse().map((version) => {
            const active = version.id === sync.activeVersionId;
            return (
              <div
                key={version.id}
                className={cn(
                  'flex items-center gap-1 rounded-xl transition-colors',
                  active
                    ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30'
                    : 'hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-700 dark:text-[var(--app-dark-text)]'
                )}
              >
                <button
                  type="button"
                  disabled={switchingVersionId !== null}
                  onClick={() => void handleSelectVersion(version.id)}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-left disabled:opacity-60"
                >
                  <span className="min-w-0 flex items-center gap-2">
                    <ClientMetaIcons
                      osType={version.osType}
                      browserType={version.browserType}
                      hasBookmarks={Boolean(version.bookmarks?.bookmarks.length)}
                    />
                    <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                    <span className="text-xs  truncate">{formatVersionTime(version.createdAt)}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0 text-[11px] text-slate-400 dark:text-[var(--app-dark-muted)]">
                    {active && <span className="text-blue-600 dark:text-blue-400">当前</span>}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="删除记录"
                  disabled={switchingVersionId !== null}
                  onClick={() => void handleDeleteVersion(version.id)}
                  className="mr-1.5 w-7 h-7 rounded-lg grid place-items-center shrink-0 text-slate-400 dark:text-[var(--app-dark-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
