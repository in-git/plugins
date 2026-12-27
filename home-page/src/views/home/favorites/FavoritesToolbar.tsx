import React from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FolderPlus,
  LayoutGrid,
  List,
  Lock,
  LockOpen,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Button, HintTooltip } from '../../../components/ui';
import { AddedFilter } from './types';
import { FavoritesController } from './useFavoritesController';

interface FavoritesToolbarProps {
  controller: FavoritesController;
}

export const FavoritesToolbar: React.FC<FavoritesToolbarProps> = ({ controller }) => {
  const {
    mode,
    rootKey,
    addedFilter,
    setAddedFilter,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    bookmarksLoading,
    onReloadBookmarks,
    bookmarksLocked,
    lockBookmarks,
    requestUnlockWarning,
    breadcrumbs,
    goUp,
    selectedKey,
    setSelectedKey,
    setNewBrowserFolderOpen,
  } = controller;

  return (
    <div className="p-4 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]">
      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label="添加状态筛选"
          className="flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] p-1"
        >
          {(
            [
              { value: 'all', label: '全部' },
              { value: 'added', label: '已添加' },
              { value: 'not-added', label: '未添加' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={addedFilter === option.value}
              onClick={() => setAddedFilter(option.value as AddedFilter)}
              className={`h-8 px-2.5 rounded-lg text-xs  whitespace-nowrap transition-colors ${
                addedFilter === option.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-white/10'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索收藏的网站标题、域名或备注..."
            className="w-full h-10 pl-10 pr-9 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] text-xs outline-none focus:border-blue-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          {searchQuery && (
            <HintTooltip label="清空搜索" side="bottom">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="清空搜索"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </HintTooltip>
          )}
        </div>
        <HintTooltip
          label={viewMode === 'grid' ? '切换列表' : '切换网格'}
          side="bottom"
        >
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={viewMode === 'grid' ? '切换列表' : '切换网格'}
            onClick={() => setViewMode((prev) => (prev === 'grid' ? 'list' : 'grid'))}
            className="text-slate-500 dark:text-[var(--app-dark-muted)]"
          >
            {viewMode === 'grid' ? (
              <List className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </Button>
        </HintTooltip>
        {mode === 'local' && (
          <>
        <HintTooltip label="刷新" side="bottom">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="刷新"
            onClick={onReloadBookmarks}
            className="text-slate-500 dark:text-[var(--app-dark-muted)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${bookmarksLoading ? 'animate-spin' : ''}`} />
          </Button>
        </HintTooltip>
        <HintTooltip
          label={bookmarksLocked ? '打开安全锁' : '关闭安全锁'}
          side="bottom"
        >
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={bookmarksLocked ? '打开安全锁' : '关闭安全锁'}
            aria-pressed={!bookmarksLocked}
            onClick={() => {
              if (bookmarksLocked) requestUnlockWarning();
              else lockBookmarks();
            }}
            className={
              bookmarksLocked
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-green-600 dark:text-green-400'
            }
          >
            {bookmarksLocked ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <LockOpen className="w-3.5 h-3.5" />
            )}
          </Button>
        </HintTooltip>
          </>
        )}
      </div>
      {breadcrumbs.length > 0 && (
        <div className="mt-3 flex items-center gap-1 text-xs min-w-0">
          <HintTooltip label="返回上级" side="bottom">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="返回上级"
              onClick={goUp}
              className="shrink-0 text-slate-500 dark:text-[var(--app-dark-muted)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Button>
          </HintTooltip>
          <button
            type="button"
            onClick={() => setSelectedKey(rootKey)}
            className="shrink-0 rounded-md px-1.5 py-1 text-slate-500 transition-colors hover:bg-slate-200/70 dark:text-[var(--app-dark-muted)] dark:hover:bg-white/10"
          >
            {mode === 'cloud' ? '云端收藏夹' : '全部收藏'}
          </button>
          {breadcrumbs.map((crumb, index) => {
            const last = index === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.key}>
                <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setSelectedKey(crumb.key)}
                  aria-current={last ? 'page' : undefined}
                  className={`min-w-0 truncate rounded-md px-1.5 py-1 transition-colors ${
                    last
                      ? 'text-slate-800 dark:text-[var(--app-dark-text)]'
                      : 'text-slate-500 hover:bg-slate-200/70 dark:text-[var(--app-dark-muted)] dark:hover:bg-white/10'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            );
          })}
          {mode === 'local' && (
            <HintTooltip label={bookmarksLocked ? '请先解锁' : '新建文件夹'} side="bottom">
              <Button
                size="sm"
                variant="ghost"
                aria-label="新建浏览器文件夹"
                disabled={bookmarksLocked}
                onClick={() => setNewBrowserFolderOpen(true)}
                className="ml-auto shrink-0 gap-1 text-slate-500 dark:text-[var(--app-dark-muted)]"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </Button>
            </HintTooltip>
          )}
        </div>
      )}
    </div>
  );
};
