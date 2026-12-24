import React from 'react';
import {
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
  } = controller;

  return (
    <div className="p-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0">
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
              className={`h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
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
      </div>
    </div>
  );
};
