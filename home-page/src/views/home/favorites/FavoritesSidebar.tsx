import React from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Folder,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { HintTooltip } from '../../../components/ui';
import { ALL_KEY, CLOUD_KEY, CLOUD_PREFIX, TRASH_KEY } from './constants';
import { BookmarkTreeNode } from './types';
import { FavoritesController } from './useFavoritesController';
import {
  encodeFavoritesDragId,
  FAVORITES_DRAG_TYPE_FOLDER,
  FAVORITES_SIDEBAR_DRAG_PREFIX,
} from './utils';

interface FavoritesSidebarProps {
  controller: FavoritesController;
}

const ROOT_DROP_ID = encodeFavoritesDragId(FAVORITES_SIDEBAR_DRAG_PREFIX, ALL_KEY);

interface DraggableTreeRowProps {
  nodeKey: string;
  style: React.CSSProperties;
  className: string;
  droppableDisabled: boolean;
  children: React.ReactNode;
}

const DraggableTreeRow: React.FC<DraggableTreeRowProps> = ({
  nodeKey,
  style,
  className,
  droppableDisabled,
  children,
}) => {
  const id = encodeFavoritesDragId(FAVORITES_SIDEBAR_DRAG_PREFIX, nodeKey);
  const { ref: draggableRef, isDragging } = useDraggable({
    id,
    type: FAVORITES_DRAG_TYPE_FOLDER,
  });
  const { ref: droppableRef, isDropTarget } = useDroppable({ id, disabled: droppableDisabled });

  return (
    <div
      ref={(node) => {
        draggableRef(node);
        droppableRef(node);
      }}
      style={style}
      className={`${className} ${isDragging ? 'cursor-grabbing opacity-50' : 'cursor-pointer'} ${
        isDropTarget ? '!bg-blue-500/20 !text-blue-700 dark:!text-blue-300' : ''
      }`}
    >
      {children}
    </div>
  );
};

const RootDropButton: React.FC<{
  active: boolean;
  count: number;
  dropDisabled: boolean;
  onClick: () => void;
}> = ({ active, count, dropDisabled, onClick }) => {
  const { ref, isDropTarget } = useDroppable({ id: ROOT_DROP_ID, disabled: dropDisabled });

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs  transition-colors ${
        isDropTarget
          ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
          : active
            ? 'bg-blue-600 text-white'
            : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
      }`}
    >
      <Bookmark className="w-3.5 h-3.5 shrink-0 opacity-75" />
      <span className="truncate text-left">全部收藏 ({count})</span>
    </button>
  );
};

export const FavoritesSidebar: React.FC<FavoritesSidebarProps> = ({ controller }) => {
  const {
    bookmarks,
    trashEntries,
    bookmarkTree,
    cloudRoot,
    folderCount,
    selectedKey,
    setSelectedKey,
    expandedKeys,
    toggleNode,
    bookmarksLocked,
    setFolderToRename,
    sidebarWidth,
    dragEndAtRef,
    handleResizeStart,
    handleResizeMove,
    handleResizeEnd,
    addFolderToDesktop,
    isFolderAdded,
  } = controller;

  const renderTreeNodes = (nodes: BookmarkTreeNode[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const expanded = expandedKeys.has(node.key);
      const hasChildren = node.children.length > 0;
      const active = selectedKey === node.key;
      const added = isFolderAdded(node.key);
      const isCloud =
        node.key === CLOUD_KEY ||
        node.key.startsWith(CLOUD_PREFIX) ||
        Boolean(node.parentId && node.parentId.startsWith(CLOUD_PREFIX));

      return (
        <div key={node.key}>
          <DraggableTreeRow
            nodeKey={node.key}
            style={{ paddingLeft: 8 + depth * 14 }}
            droppableDisabled={bookmarksLocked || isCloud}
            className={`group flex items-center rounded-xl text-xs  transition-colors ${
              active
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (Date.now() - dragEndAtRef.current < 250) return;
                setSelectedKey(node.key);
                if (hasChildren) toggleNode(node.key);
              }}
              className="flex-1 min-w-0 flex items-center gap-1 py-2 pr-1 text-left"
            >
              <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                {hasChildren ? (
                  expanded ? (
                    <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                  )
                ) : null}
              </span>
              <Folder className="w-3.5 h-3.5 shrink-0 opacity-75" />
              <span className="truncate flex-1 text-left">
                {node.name} ({node.count})
              </span>
            </button>
            {!isCloud && (
              <HintTooltip label={bookmarksLocked ? '请先解锁' : '重命名文件夹'} side="top">
                <button
                  type="button"
                  data-no-drag
                  aria-label="重命名文件夹"
                  disabled={bookmarksLocked}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFolderToRename(node);
                  }}
                  className={`mr-0.5 p-1 rounded-md opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 ${
                    active
                      ? 'text-white/90 hover:bg-white/15'
                      : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-[var(--app-dark-surface-soft)] hover:text-blue-600 dark:hover:text-blue-400'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </HintTooltip>
            )}
            <HintTooltip label={added ? '已添加' : '添加到桌面'} side="top">
              <button
                type="button"
                data-no-drag
                aria-label={added ? '已添加' : '添加到桌面'}
                disabled={added}
                onClick={(e) => {
                  e.stopPropagation();
                  addFolderToDesktop(node);
                }}
                className={`mr-1.5 p-1 rounded-md opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 ${
                  added
                    ? 'cursor-not-allowed text-green-600 dark:text-green-400'
                    : active
                      ? 'text-white/90 hover:bg-white/15'
                      : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-[var(--app-dark-surface-soft)] hover:text-blue-600 dark:hover:text-blue-400'
                }`}
              >
                {added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              </button>
            </HintTooltip>
          </DraggableTreeRow>
          {hasChildren && expanded && renderTreeNodes(node.children, depth + 1)}
        </div>
      );
    });

  return (
    <>
      <aside
        style={{ width: sidebarWidth }}
        className="shrink-0 border-r border-[var(--app-modal-border)] p-4 overflow-y-auto desk-scroll bg-[var(--app-modal-sidebar)]"
      >
        <button
          type="button"
          onClick={() => setSelectedKey(CLOUD_KEY)}
          className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs  transition-colors ${
            selectedKey === CLOUD_KEY
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <Cloud className="w-3.5 h-3.5 shrink-0 opacity-75" />
          <span className="truncate text-left">云端收藏夹 ({cloudRoot.count})</span>
        </button>
        <div className="my-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
        <div className="mb-2 text-xs  text-slate-500 dark:text-[var(--app-dark-muted)]">
          收藏目录 ({folderCount})
        </div>

        <div className="space-y-1">
          <RootDropButton
            active={selectedKey === ALL_KEY}
            count={bookmarks.length}
            dropDisabled={bookmarksLocked}
            onClick={() => setSelectedKey(ALL_KEY)}
          />
          {renderTreeNodes(bookmarkTree, 0)}
          <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
          <button
            type="button"
            onClick={() => setSelectedKey(TRASH_KEY)}
            className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs  transition-colors ${
              selectedKey === TRASH_KEY
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
            <span className="truncate text-left">回收站 ({trashEntries.length})</span>
          </button>
        </div>
      </aside>

      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={handleResizeStart}
        onPointerMove={handleResizeMove}
        onPointerUp={handleResizeEnd}
        onPointerCancel={handleResizeEnd}
        className="w-1 shrink-0 cursor-col-resize touch-none bg-slate-200/70 dark:bg-[var(--app-dark-surface-soft)] hover:bg-blue-500/60 transition-colors"
      />
    </>
  );
};
