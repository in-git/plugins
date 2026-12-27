import React, { useMemo } from 'react';
import { useDroppable } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { HintTooltip } from '../../../components/ui';
import { SiteIcon } from '../../../components/SiteIcon';
import { DesktopTile } from '../../../components/DesktopTile';
import { extractDomain, matchesDomainQuery } from '../../../utils/url';
import { BookmarkEntry } from '../../../types';
import { ALL_KEY, CLOUD_KEY, CLOUD_PREFIX, TRASH_KEY } from './constants';
import { FavoriteActionButton } from './FavoriteActionButton';
import { BookmarkTreeNode } from './types';
import { FavoritesController } from './useFavoritesController';
import {
  encodeFavoritesDragId,
  FAVORITES_CONTENT_BOOKMARK_DRAG_PREFIX,
  FAVORITES_CONTENT_FOLDER_DRAG_PREFIX,
  FAVORITES_DRAG_TYPE_BOOKMARK,
  FAVORITES_DRAG_TYPE_FOLDER,
  FAVORITES_FOLDER_DROP_PREFIX,
  getFavoritesSortGroup,
} from './utils';

interface FavoritesContentProps {
  controller: FavoritesController;
}

interface SortableItemProps {
  index: number;
  group: string;
  droppableDisabled: boolean;
  title?: string;
  className: string;
  onClick?: () => void;
  children: React.ReactNode;
}

interface DraggableFolderItemProps extends SortableItemProps {
  nodeKey: string;
}

const DraggableFolderItem: React.FC<DraggableFolderItemProps> = ({
  nodeKey,
  index,
  group,
  droppableDisabled,
  title,
  className,
  onClick,
  children,
}) => {
  const id = encodeFavoritesDragId(FAVORITES_CONTENT_FOLDER_DRAG_PREFIX, nodeKey);
  const dropId = encodeFavoritesDragId(FAVORITES_FOLDER_DROP_PREFIX, nodeKey);
  const {
    ref: sortableRef,
    isDragging,
    isDropTarget: isSortTarget,
  } = useSortable({
    id,
    index,
    group: getFavoritesSortGroup(group, 'folder'),
    type: FAVORITES_DRAG_TYPE_FOLDER,
    accept: FAVORITES_DRAG_TYPE_FOLDER,
    disabled: { droppable: droppableDisabled },
  });
  const { ref: containerRef, isDropTarget: isContainerTarget } = useDroppable({
    id: dropId,
    accept: FAVORITES_DRAG_TYPE_BOOKMARK,
    disabled: droppableDisabled,
  });
  const highlighted = !droppableDisabled && (isSortTarget || isContainerTarget);

  return (
    <div
      ref={(node) => {
        sortableRef(node);
        containerRef(node);
      }}
      title={title}
      onClick={onClick}
      className={`${className} transition-colors ${isDragging ? 'cursor-grabbing opacity-50' : 'cursor-pointer'} ${
        highlighted ? 'bg-blue-500/10' : ''
      }`}
    >
      {children}
    </div>
  );
};

interface DraggableBookmarkItemProps extends SortableItemProps {
  bookmarkId: string;
}

const DraggableBookmarkItem: React.FC<DraggableBookmarkItemProps> = ({
  bookmarkId,
  index,
  group,
  droppableDisabled,
  title,
  className,
  onClick,
  children,
}) => {
  const id = encodeFavoritesDragId(FAVORITES_CONTENT_BOOKMARK_DRAG_PREFIX, bookmarkId);
  const { ref, isDragging, isDropTarget } = useSortable({
    id,
    index,
    group: getFavoritesSortGroup(group, 'bookmark'),
    type: FAVORITES_DRAG_TYPE_BOOKMARK,
    accept: FAVORITES_DRAG_TYPE_BOOKMARK,
    disabled: { droppable: droppableDisabled },
  });

  return (
    <div
      ref={ref}
      title={title}
      onClick={onClick}
      className={`${className} transition-colors ${isDragging ? 'cursor-grabbing opacity-50' : 'cursor-pointer'} ${
        isDropTarget && !droppableDisabled ? 'bg-blue-500/10' : ''
      }`}
    >
      {children}
    </div>
  );
};

export const FavoritesContent: React.FC<FavoritesContentProps> = ({ controller }) => {
  const {
    isLightSurface,
    bookmarksLoading,
    bookmarksError,
    bookmarksLocked,
    selectedKey,
    viewMode,
    trashEntries,
    visibleTrash,
    visibleFolders,
    visibleBookmarks,
    folderById,
    bookmarks,
    cloudRoot,
    cloudBookmarks,
    cloudExpandedKeys,
    toggleCloudNode,
    searchQuery,
    addedFilter,
    visibleCount,
    loadMoreTotal,
    contentTotal,
    isBookmarkAdded,
    isFolderAdded,
    dragEndAtRef,
    listScrollRef,
    onReloadBookmarks,
    onRestoreTrashEntry,
    onAddToDesktop,
    loadMore,
    handleListScroll,
    handleBookmarkClick,
    addFolderToDesktop,
    openFolder,
    setBookmarkToEdit,
    setBookmarkToDelete,
    setEntryToDelete,
    setFolderToRename,
  } = controller;

  const parentByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const [key, node] of folderById) {
      if (node.parentId) map.set(key, node.parentId);
    }
    for (const bm of bookmarks) {
      if (bm.parentId) map.set(bm.id, bm.parentId);
    }
    return map;
  }, [folderById, bookmarks]);

  const getSortGroup = (key: string) => parentByKey.get(key) || 'favorites-root';

  const renderLoadMoreHint = () => (
    <div className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
      {visibleCount < loadMoreTotal ? (
        <>
          <div className="mb-2">
            已显示 {Math.min(visibleCount, loadMoreTotal)} / {loadMoreTotal} 项
          </div>
          <button
            type="button"
            onClick={loadMore}
            className="px-3 py-1.5 rounded-lg text-xs  text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-blue-500/10 transition-colors"
          >
            点击加载更多
          </button>
        </>
      ) : (
        `已加载全部 ${loadMoreTotal} 项`
      )}
    </div>
  );

  const renderBookmarkActions = (bm: BookmarkEntry) => {
    const added = isBookmarkAdded(bm);
    return (
      <>
        <FavoriteActionButton
          label={added ? '已添加' : '添加到桌面'}
          icon={added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          tone={added ? 'success' : 'primary'}
          disabled={added}
          onClick={() => onAddToDesktop(bm, null)}
        />
        {!bm.id.startsWith(CLOUD_PREFIX) && (
          <>
            <FavoriteActionButton
              label={bookmarksLocked ? '请先解锁' : '编辑网页'}
              icon={<Pencil className="w-3.5 h-3.5" />}
              disabled={bookmarksLocked}
              onClick={() => setBookmarkToEdit(bm)}
            />
            <FavoriteActionButton
              label={bookmarksLocked ? '请先解锁' : '移入回收站'}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              tone="danger"
              disabled={bookmarksLocked}
              onClick={() => setBookmarkToDelete(bm)}
            />
          </>
        )}
      </>
    );
  };

  const cloudBookmarksByParent = useMemo(() => {
    const map = new Map<string, BookmarkEntry[]>();
    for (const bm of cloudBookmarks) {
      const parentId = bm.parentId || CLOUD_KEY;
      const list = map.get(parentId) || [];
      list.push(bm);
      map.set(parentId, list);
    }
    return map;
  }, [cloudBookmarks]);

  const cloudQuery = searchQuery.trim().toLowerCase();
  const cloudBookmarkMatches = (bm: BookmarkEntry) => {
    const added = isBookmarkAdded(bm);
    if (addedFilter === 'added' && !added) return false;
    if (addedFilter === 'not-added' && added) return false;
    if (!cloudQuery) return true;
    return (
      matchesDomainQuery(bm.url, cloudQuery) ||
      bm.title.toLowerCase().includes(cloudQuery) ||
      bm.url.toLowerCase().includes(cloudQuery) ||
      bm.description.toLowerCase().includes(cloudQuery)
    );
  };

  const renderCloudBookmark = (bm: BookmarkEntry, depth: number) => (
    <div
      key={bm.id}
      style={{ paddingLeft: 8 + depth * 16 }}
      className="group flex items-center justify-between gap-3 py-2 pr-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <SiteIcon title={bm.title} url={bm.url} size="sm" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleBookmarkClick(bm.url)}
              className="cursor-pointer text-sm hover:text-blue-600 transition-colors truncate text-left"
            >
              {bm.title}
            </button>
            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5 truncate">
            <span className="truncate">{extractDomain(bm.url)}</span>
            {bm.description && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{bm.description}</span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        {renderBookmarkActions(bm)}
      </div>
    </div>
  );

  const renderCloudFolder = (node: BookmarkTreeNode, depth: number): React.ReactNode => {
    const childFolders = node.children
      .map((child) => ({ child, content: renderCloudFolder(child, depth + 1) }))
      .filter((entry) => entry.content !== null);
    const directBookmarks = (cloudBookmarksByParent.get(node.key) || []).filter(
      cloudBookmarkMatches
    );
    if (
      cloudQuery &&
      !node.name.toLowerCase().includes(cloudQuery) &&
      childFolders.length === 0 &&
      directBookmarks.length === 0
    ) {
      return null;
    }
    const expanded = cloudExpandedKeys.has(node.key);
    const hasContent = childFolders.length > 0 || directBookmarks.length > 0;
    const added = isFolderAdded(node.key);
    return (
      <div key={node.key}>
        <div
          style={{ paddingLeft: 8 + depth * 16 }}
          className="group flex items-center gap-2 py-2 pr-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <button
            type="button"
            onClick={() => toggleCloudNode(node.key)}
            className="flex-1 min-w-0 flex items-center gap-2 text-left"
          >
            <span className="w-4 h-4 flex items-center justify-center shrink-0">
              {hasContent ? (
                expanded ? (
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                )
              ) : null}
            </span>
            <Folder className="w-4 h-4 shrink-0 text-amber-500" />
            <span className="truncate text-sm">{node.name}</span>
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-[var(--app-dark-muted)]">
              {node.count === 0 ? '空目录' : `${node.count} 项`}
            </span>
          </button>
          <FavoriteActionButton
            label={added ? '已添加' : '添加到桌面'}
            icon={added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            tone={added ? 'success' : 'primary'}
            disabled={added}
            onClick={() => addFolderToDesktop(node)}
          />
        </div>
        {expanded && (
          <>
            {childFolders.map(({ content }) => content)}
            {directBookmarks.map((bm) => renderCloudBookmark(bm, depth + 1))}
          </>
        )}
      </div>
    );
  };

  const renderCloudTree = () => {
    const rootBookmarks = (cloudBookmarksByParent.get(CLOUD_KEY) || []).filter(
      cloudBookmarkMatches
    );
    const folders = cloudRoot.children
      .map((node) => renderCloudFolder(node, 0))
      .filter((node) => node !== null);
    if (folders.length === 0 && rootBookmarks.length === 0) {
      return (
        <div className="py-16 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
          {cloudQuery || addedFilter !== 'all' ? '没有找到符合条件的内容' : '云端收藏夹为空'}
        </div>
      );
    }
    return (
      <>
        {folders}
        {rootBookmarks.map((bm) => renderCloudBookmark(bm, 0))}
      </>
    );
  };

  const renderFolderList = () =>
    visibleFolders.map((node, index) => {
      const added = isFolderAdded(node.key);
      const isCloud =
        node.key === CLOUD_KEY ||
        node.key.startsWith(CLOUD_PREFIX) ||
        Boolean(node.parentId && node.parentId.startsWith(CLOUD_PREFIX));
      return (
        <DraggableFolderItem
          key={`folder-${node.key}`}
          nodeKey={node.key}
          index={index}
          group={getSortGroup(node.key)}
          droppableDisabled={bookmarksLocked || isCloud}
          title="点击打开目录，拖拽到弹窗外即可添加到桌面"
          onClick={() => openFolder(node)}
          className="group relative flex items-center justify-between gap-3 py-3.5 px-1 rounded-xl"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Folder className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm ">{node.name}</span>
                <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-[var(--app-dark-muted)]">
                  {node.count === 0 ? '空目录' : `${node.count} 项`}
                </span>
              </div>
              <div className="mt-1 truncate text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                {node.path.join(' / ')}
              </div>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            {!isCloud && (
              <FavoriteActionButton
                label={bookmarksLocked ? '请先解锁' : '重命名文件夹'}
                icon={<Pencil className="w-3.5 h-3.5" />}
                disabled={bookmarksLocked}
                onClick={() => setFolderToRename(node)}
              />
            )}
            <FavoriteActionButton
              label={added ? '已添加' : '添加到桌面'}
              aria-label={added ? `目录 ${node.name} 已添加` : `将目录 ${node.name} 添加到桌面`}
              icon={added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              tone={added ? 'success' : 'primary'}
              disabled={added}
              onClick={() => addFolderToDesktop(node)}
            />
          </div>
        </DraggableFolderItem>
      );
    });

  const renderBookmarkList = () =>
    visibleBookmarks.map((bm, index) => (
      <DraggableBookmarkItem
        key={bm.id}
        bookmarkId={bm.id}
        index={index}
        group={getSortGroup(bm.id)}
        droppableDisabled={bookmarksLocked}
        title={
          isBookmarkAdded(bm)
            ? '已添加，点击打开链接'
            : '点击打开链接，拖拽到弹窗外即可添加到桌面'
        }
        onClick={() => handleBookmarkClick(bm.url)}
        className="group relative flex items-center justify-between gap-3 py-3.5 px-1"
      >
        <div className="flex items-center gap-3 min-w-0">
          <SiteIcon title={bm.title} url={bm.url} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleBookmarkClick(bm.url);
                }}
                className="cursor-pointer text-sm  hover:text-blue-600 transition-colors truncate text-left"
              >
                {bm.title}
              </button>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-1 truncate">
              <span className="truncate">{extractDomain(bm.url)}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{bm.category}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{bm.description}</span>
            </div>
          </div>
        </div>
        <div
          className="flex items-center gap-1.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {renderBookmarkActions(bm)}
        </div>
      </DraggableBookmarkItem>
    ));

  const renderFolderGrid = () =>
    visibleFolders.map((node: BookmarkTreeNode, index) => {
      const added = isFolderAdded(node.key);
      return (
        <DraggableFolderItem
          key={`folder-${node.key}`}
          nodeKey={node.key}
          index={index}
          group={getSortGroup(node.key)}
          droppableDisabled={bookmarksLocked}
          className="relative rounded-xl"
        >
          <DesktopTile
            title={node.name}
            count={node.count > 0 ? node.count : undefined}
            isLightSurface={isLightSurface}
            tooltip={`${node.path.join(' / ')} — ${node.count === 0 ? '空目录' : `${node.count} 项`}`}
            onOpen={() => openFolder(node)}
            icon={<Folder className="h-1/2 w-1/2 text-amber-500" />}
            indicators={
              added ? (
                <HintTooltip label="已添加">
                  <span className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-white shadow-sm">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                </HintTooltip>
              ) : undefined
            }
            actions={
              <>
                <FavoriteActionButton
                  className="h-6 w-6 rounded-lg"
                  label={bookmarksLocked ? '请先解锁' : '重命名文件夹'}
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  disabled={bookmarksLocked}
                  onClick={() => setFolderToRename(node)}
                />
                <FavoriteActionButton
                  className="h-6 w-6 rounded-lg"
                  label={added ? '已添加' : '添加到桌面'}
                  icon={added ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  tone={added ? 'success' : 'primary'}
                  disabled={added}
                  onClick={() => addFolderToDesktop(node)}
                />
              </>
            }
          />
        </DraggableFolderItem>
      );
    });

  const renderBookmarkGrid = () => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-8 gap-y-10 justify-items-center py-4">
      {renderFolderGrid()}
      {visibleBookmarks.map((bm, index) => {
        const added = isBookmarkAdded(bm);
        return (
          <DraggableBookmarkItem
            key={bm.id}
            bookmarkId={bm.id}
            index={index}
            group={getSortGroup(bm.id)}
            droppableDisabled={bookmarksLocked}
            className="relative"
          >
            <DesktopTile
              title={bm.title}
              isLightSurface={isLightSurface}
              tooltip={bm.title}
              onOpen={() => handleBookmarkClick(bm.url)}
              site={{ title: bm.title, url: bm.url }}
              indicators={
                added ? (
                  <HintTooltip label="已添加">
                    <span className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-white shadow-sm">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  </HintTooltip>
                ) : undefined
              }
              actions={
                <>
                  <FavoriteActionButton
                    className="h-6 w-6 rounded-lg"
                    label={added ? '已添加' : '添加到桌面'}
                    icon={added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    tone={added ? 'success' : 'primary'}
                    disabled={added}
                    onClick={() => onAddToDesktop(bm, null)}
                  />
                  <FavoriteActionButton
                    className="h-6 w-6 rounded-lg"
                    label={bookmarksLocked ? '请先解锁' : '编辑网页'}
                    icon={<Pencil className="w-3.5 h-3.5" />}
                    disabled={bookmarksLocked}
                    onClick={() => setBookmarkToEdit(bm)}
                  />
                  <FavoriteActionButton
                    className="h-6 w-6 rounded-lg"
                    label={bookmarksLocked ? '请先解锁' : '移入回收站'}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    tone="danger"
                    disabled={bookmarksLocked}
                    onClick={() => setBookmarkToDelete(bm)}
                  />
                </>
              }
            />
          </DraggableBookmarkItem>
        );
      })}
    </div>
  );

  return (
    <div
      ref={listScrollRef}
      onScroll={handleListScroll}
      className={`flex-1 overflow-y-auto desk-scroll px-5 ${
        selectedKey === CLOUD_KEY
          ? ''
          : viewMode === 'list' || selectedKey === TRASH_KEY
            ? 'divide-y divide-slate-200/70 dark:divide-white/10'
            : ''
      }`}
    >
      {selectedKey === CLOUD_KEY ? (
        renderCloudTree()
      ) : selectedKey === TRASH_KEY ? (
        trashEntries.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
            回收站为空
          </div>
        ) : (
          <>
            {visibleTrash.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 py-3.5 px-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SiteIcon title={entry.title} url={entry.url} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm  truncate">{entry.title}</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] truncate mt-0.5">
                      {entry.path?.length ? entry.path.join(' / ') : '根目录'}
                      {' · '}
                      {new Date(entry.deletedAt).toLocaleString('zh-CN')}
                    </div>
                    <div className="text-xs text-slate-400 dark:text-slate-500 truncate mt-0.5">
                      {extractDomain(entry.url)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <FavoriteActionButton
                    label={bookmarksLocked ? '请先解锁' : '还原收藏夹'}
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    tone="primary"
                    disabled={bookmarksLocked}
                    onClick={() => void onRestoreTrashEntry(entry.id)}
                  />
                  <FavoriteActionButton
                    label={bookmarksLocked ? '请先解锁' : '彻底删除'}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    tone="danger"
                    disabled={bookmarksLocked}
                    onClick={() => setEntryToDelete(entry)}
                  />
                </div>
              </div>
            ))}
            {renderLoadMoreHint()}
          </>
        )
      ) : bookmarksLoading ? (
        <div className="py-16 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
          正在读取浏览器收藏夹...
        </div>
      ) : bookmarksError ? (
        <div className="py-16 px-8 text-center">
          <div className="text-xs text-red-600 dark:text-red-400">{bookmarksError}</div>
          <button
            type="button"
            onClick={onReloadBookmarks}
            className="mt-3 px-3 py-1.5 rounded-lg text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors"
          >
            重新读取
          </button>
        </div>
      ) : contentTotal === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
          {selectedKey === ALL_KEY
            ? '没有找到符合条件的收藏网页或空目录'
            : '没有找到符合条件的收藏网页或文件夹'}
        </div>
      ) : viewMode === 'grid' ? (
        <>
          {renderBookmarkGrid()}
          {renderLoadMoreHint()}
        </>
      ) : (
        <>
          {renderFolderList()}
          {renderBookmarkList()}
          {renderLoadMoreHint()}
        </>
      )}
    </div>
  );
};
