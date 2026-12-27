import React from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/react';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Folder,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { HintTooltip } from '../../../components/ui';
import { ALL_KEY, TRASH_KEY } from './constants';
import { BookmarkTreeNode } from './types';
import { FavoritesController } from './useFavoritesController';
import {
  encodeFavoritesDragId,
  FAVORITES_SIDEBAR_DRAG_PREFIX,
  FavoritesDropTarget,
  getFavoritesDropIndicatorClass,
} from './utils';

interface FavoritesSidebarProps {
  controller: FavoritesController;
}

const ROOT_DROP_ID = 'favorites-root-drop';

interface DraggableTreeRowProps {
  nodeKey: string;
  style: React.CSSProperties;
  className: string;
  dropTarget: FavoritesDropTarget | null;
  children: React.ReactNode;
}

const DraggableTreeRow: React.FC<DraggableTreeRowProps> = ({
  nodeKey,
  style,
  className,
  dropTarget,
  children,
}) => {
  const id = encodeFavoritesDragId(FAVORITES_SIDEBAR_DRAG_PREFIX, nodeKey);
  const { ref: draggableRef, isDragging } = useDraggable({ id });
  const { ref: droppableRef } = useDroppable({ id });

  return (
    <div
      ref={(node) => {
        draggableRef(node);
        droppableRef(node);
      }}
      data-favorites-drop-key={nodeKey}
      data-favorites-drop-layout="list"
      style={style}
      className={`${className} ${getFavoritesDropIndicatorClass(dropTarget, nodeKey)} ${
        isDragging ? 'opacity-60' : ''
      }`}
    >
      {children}
    </div>
  );
};

const RootDropButton: React.FC<{
  active: boolean;
  highlighted: boolean;
  count: number;
  onClick: () => void;
}> = ({ active, highlighted, count, onClick }) => {
  const { ref } = useDroppable({ id: ROOT_DROP_ID });

  return (
    <button
      ref={ref}
      type="button"
      data-favorites-drop-key={ALL_KEY}
      data-favorites-drop-layout="list"
      onClick={onClick}
      className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs  transition-colors ${
        highlighted
          ? 'ring-2 ring-blue-500 bg-blue-500/20 text-blue-700 dark:text-blue-300'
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
    folderCount,
    selectedKey,
    setSelectedKey,
    expandedKeys,
    toggleNode,
    dropTarget,
    bookmarksLocked,
    setFolderToRename,
    sidebarWidth,
    dragEndAtRef,
    handleResizeStart,
    handleResizeMove,
    handleResizeEnd,
    addFolderToDesktop,
  } = controller;

  const renderTreeNodes = (nodes: BookmarkTreeNode[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const expanded = expandedKeys.has(node.key);
      const hasChildren = node.children.length > 0;
      const active = selectedKey === node.key;

      return (
        <div key={node.key}>
          <DraggableTreeRow
            nodeKey={node.key}
            style={{ paddingLeft: 8 + depth * 14 }}
            dropTarget={dropTarget}
            className={`group flex items-center rounded-xl text-xs  transition-colors cursor-grab active:cursor-grabbing ${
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
            <HintTooltip label="添加到桌面" side="top">
              <button
                type="button"
                data-no-drag
                aria-label="添加到桌面"
                onClick={(e) => {
                  e.stopPropagation();
                  addFolderToDesktop(node);
                }}
                className={`mr-1.5 p-1 rounded-md opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 ${
                  active
                    ? 'text-white/90 hover:bg-white/15'
                    : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-[var(--app-dark-surface-soft)] hover:text-blue-600 dark:hover:text-blue-400'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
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
        className={`shrink-0 border-r border-[var(--app-modal-border)] p-4 overflow-y-auto desk-scroll ${
          dropTarget?.key === ALL_KEY ? 'bg-blue-500/10' : 'bg-[var(--app-modal-sidebar)]'
        }`}
      >
        <div className="mb-2 text-xs  text-slate-500 dark:text-[var(--app-dark-muted)]">
          收藏目录 ({folderCount})
        </div>

        <div className="space-y-1">
          <RootDropButton
            active={selectedKey === ALL_KEY}
            highlighted={dropTarget?.key === ALL_KEY}
            count={bookmarks.length}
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
