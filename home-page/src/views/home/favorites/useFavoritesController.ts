import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkEntry, DesktopItem } from '../../../types';
import {
  BrowserBookmarkTreeNode,
  TrashBookmarkEntry,
} from '../../../services/browserBookmarks';
import { CloudBookmarksData } from '../../../services/syncHistoryApi';
import { getRootDomain, matchesDomainQuery, normalizeUrl } from '../../../utils/url';
import {
  ALL_KEY,
  CLOUD_KEY,
  CLOUD_PREFIX,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  PAGE_SIZE,
  TRASH_KEY,
} from './constants';
import {
  AddedFilter,
  BookmarkTreeNode,
  FavoritesModalProps,
  FavoritesModalSize,
  FavoritesViewMode,
} from './types';
import {
  buildBookmarkTree,
  buildDesktopFolder,
  collectFolderNodes,
  countTreeNodes,
  indexBookmarkTree,
  loadModalSize,
  loadSidebarWidth,
  loadViewMode,
  nextModalSize,
  parseFavoritesDragId,
  saveModalSize,
  saveSidebarWidth,
  saveViewMode,
} from './utils';

export function useFavoritesController({
  bookmarks,
  browserBookmarkTree,
  cloudBookmarks,
  mode,
  trashEntries,
  desktopItems,
  isLightSurface,
  openInNewTab,
  bookmarksLoading,
  bookmarksError,
  onClose,
  onReloadBookmarks,
  onAddToDesktop,
  onAddFolderToDesktop,
  onDeleteBookmark,
  onEditBookmark,
  onMoveBookmark,
  onCreateFolder,
  onRenameFolder,
  onReorderItem,
  onRestoreTrashEntry,
  onDeleteTrashEntryPermanently,
}: FavoritesModalProps) {
  const [selectedKey, setSelectedKey] = useState<string>(
    mode === 'cloud' ? CLOUD_KEY : ALL_KEY
  );
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [cloudExpandedKeys, setCloudExpandedKeys] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [addedFilter, setAddedFilter] = useState<AddedFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [viewMode, setViewMode] = useState<FavoritesViewMode>(loadViewMode);
  const [modalSize, setModalSize] = useState<FavoritesModalSize>(loadModalSize);
  const [bookmarkToDelete, setBookmarkToDelete] = useState<BookmarkEntry | null>(null);
  const [bookmarkToEdit, setBookmarkToEdit] = useState<BookmarkEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<TrashBookmarkEntry | null>(null);
  const [bookmarksLocked, setBookmarksLocked] = useState(true);
  const [unlockWarningOpen, setUnlockWarningOpen] = useState(false);
  const [newBrowserFolderOpen, setNewBrowserFolderOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState<BookmarkTreeNode | null>(null);
  const resizingRef = useRef(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  const dragEndAtRef = useRef(0);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveViewMode(viewMode), [viewMode]);
  useEffect(() => saveModalSize(modalSize), [modalSize]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [selectedKey, searchQuery, addedFilter]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !bookmarkToEdit) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, bookmarkToEdit]);

  const cloudData = useMemo(() => {
    const idMap = new Map<string, string>();
    const mapTree = (
      nodes: BrowserBookmarkTreeNode[],
      parentId: string
    ): BrowserBookmarkTreeNode[] =>
      nodes.map((node) => {
        const key = `${CLOUD_PREFIX}${node.id}`;
        idMap.set(node.id, key);
        return {
          id: key,
          name: node.name,
          parentId,
          children: mapTree(node.children || [], key),
        };
      });
    const tree = mapTree(cloudBookmarks?.tree ?? [], CLOUD_KEY);
    const cloudBookmarkItems = (cloudBookmarks?.bookmarks ?? []).map((bm) => ({
      ...bm,
      id: `${CLOUD_PREFIX}${bm.id}`,
      parentId: bm.parentId ? (idMap.get(bm.parentId) ?? CLOUD_KEY) : CLOUD_KEY,
    }));
    const root: BookmarkTreeNode = {
      key: CLOUD_KEY,
      name: '云端收藏夹',
      path: ['云端收藏夹'],
      count: cloudBookmarkItems.length,
      children: buildBookmarkTree(cloudBookmarkItems, tree),
    };
    return { root, bookmarks: cloudBookmarkItems };
  }, [cloudBookmarks]);

  const allBookmarks = bookmarks;
  const bookmarkTree = useMemo(
    () => buildBookmarkTree(bookmarks, browserBookmarkTree),
    [bookmarks, browserBookmarkTree]
  );
  const folderById = useMemo(() => indexBookmarkTree(bookmarkTree), [bookmarkTree]);
  const parentByKey = useMemo(() => {
    const parents = new Map<string, string | undefined>();
    for (const [key, node] of folderById) parents.set(key, node.parentId);
    for (const bookmark of allBookmarks) parents.set(bookmark.id, bookmark.parentId);
    return parents;
  }, [folderById, allBookmarks]);
  const folderCount = useMemo(() => countTreeNodes(bookmarkTree), [bookmarkTree]);
  const addedBookmarkUrls = useMemo(() => {
    const urls = new Set<string>();
    const collectUrls = (items: DesktopItem[]) => {
      for (const item of items) {
        if (item.type === 'site') urls.add(normalizeUrl(item.url));
        if (item.type === 'folder') collectUrls(item.items);
      }
    };
    collectUrls(desktopItems);
    return urls;
  }, [desktopItems]);
  const addedFolderIds = useMemo(() => {
    const ids = new Set<string>();
    const collectIds = (items: DesktopItem[]) => {
      for (const item of items) {
        if (item.type === 'folder') {
          if (item.sourceFolderId) ids.add(item.sourceFolderId);
          collectIds(item.items);
        }
      }
    };
    collectIds(desktopItems);
    return ids;
  }, [desktopItems]);
  const isBookmarkAdded = (bm: BookmarkEntry) => addedBookmarkUrls.has(normalizeUrl(bm.url));
  const isFolderAdded = (key: string) => addedFolderIds.has(key);

  useEffect(() => {
    setExpandedKeys((prev) =>
      prev.size === 0 ? new Set(bookmarkTree.map((node) => node.key)) : prev
    );
  }, [bookmarkTree]);

  useEffect(() => {
    setCloudExpandedKeys(new Set(collectFolderNodes([cloudData.root]).map((node) => node.key)));
  }, [cloudData]);

  const isAllView = selectedKey === ALL_KEY;
  const isSearching = searchQuery.trim().length > 0;
  const currentFolder = useMemo(
    () =>
      selectedKey === CLOUD_KEY
        ? cloudData.root
        : isAllView || selectedKey === TRASH_KEY
          ? null
          : folderById.get(selectedKey) ?? null,
    [cloudData, folderById, selectedKey, isAllView]
  );

  useEffect(() => {
    if (
      selectedKey !== ALL_KEY &&
      selectedKey !== TRASH_KEY &&
      selectedKey !== CLOUD_KEY &&
      !folderById.has(selectedKey)
    ) {
      setSelectedKey(ALL_KEY);
    }
  }, [folderById, selectedKey]);

  const breadcrumbs = useMemo(() => {
    if (!currentFolder) return [];
    const items: { name: string; key: string }[] = [];
    let cursor: BookmarkTreeNode | undefined = currentFolder;
    while (cursor) {
      items.unshift({ name: cursor.name, key: cursor.key });
      cursor = cursor.parentId ? folderById.get(cursor.parentId) : undefined;
    }
    return items;
  }, [currentFolder, folderById]);

  const scopedFolderIds = useMemo(() => {
    if (isAllView || selectedKey === TRASH_KEY) return null;
    const ids = new Set<string>([selectedKey]);
    const walk = (node: BookmarkTreeNode) => {
      for (const child of node.children) {
        ids.add(child.key);
        walk(child);
      }
    };
    const node = folderById.get(selectedKey);
    if (node) walk(node);
    return ids;
  }, [folderById, isAllView, selectedKey]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const scoped = allBookmarks.filter((bm) => {
      if (selectedKey === TRASH_KEY) return false;
      if (scopedFolderIds && !scopedFolderIds.has(bm.parentId || '')) return false;
      const added = addedBookmarkUrls.has(normalizeUrl(bm.url));
      if (addedFilter === 'added' && !added) return false;
      if (addedFilter === 'not-added' && added) return false;
      return true;
    });
    if (!q) return scoped;
    const matchedDomains = new Set(
      scoped
        .filter((bm) => matchesDomainQuery(bm.url, q))
        .map((bm) => getRootDomain(bm.url))
    );
    return scoped.filter(
      (bm) =>
        matchedDomains.has(getRootDomain(bm.url)) ||
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.description.toLowerCase().includes(q)
    );
  }, [allBookmarks, scopedFolderIds, searchQuery, addedFilter, addedBookmarkUrls, selectedKey]);

  const filteredFolders = useMemo(() => {
    if (selectedKey === TRASH_KEY) return [];
    const q = searchQuery.trim().toLowerCase();
    const candidates = isAllView
      ? collectFolderNodes(bookmarkTree)
      : currentFolder
        ? isSearching
          ? collectFolderNodes(currentFolder.children)
          : currentFolder.children
        : [];
    return candidates.filter((node) => {
      if (!q) return true;
      return (
        node.name.toLowerCase().includes(q) ||
        node.path.join(' / ').toLowerCase().includes(q)
      );
    });
  }, [bookmarkTree, currentFolder, isAllView, isSearching, searchQuery, selectedKey]);

  const visibleFolders = useMemo(
    () => filteredFolders.slice(0, visibleCount),
    [filteredFolders, visibleCount]
  );
  const visibleBookmarks = useMemo(
    () => filteredBookmarks.slice(0, Math.max(0, visibleCount - filteredFolders.length)),
    [filteredBookmarks, filteredFolders.length, visibleCount]
  );
  const visibleTrash = useMemo(
    () => trashEntries.slice(0, visibleCount),
    [trashEntries, visibleCount]
  );
  const contentTotal = filteredFolders.length + filteredBookmarks.length;
  const loadMoreTotal = selectedKey === TRASH_KEY ? trashEntries.length : contentTotal;

  const loadMore = () => {
    setVisibleCount((prev) => (prev < loadMoreTotal ? prev + PAGE_SIZE : prev));
  };

  const handleListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 120) return;
    loadMore();
  };

  const handleOpenBookmark = (url: string) => {
    const target = normalizeUrl(url);
    if (openInNewTab) {
      window.open(target, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = target;
    }
  };

  const handleBookmarkClick = (url: string) => {
    if (Date.now() - dragEndAtRef.current < 250) return;
    handleOpenBookmark(url);
  };

  const toggleNode = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleCloudNode = (key: string) => {
    setCloudExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    resizingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current) return;
    const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const nextWidth = Math.min(
      MAX_SIDEBAR_WIDTH,
      Math.max(MIN_SIDEBAR_WIDTH, e.clientX - rect.left)
    );
    sidebarWidthRef.current = nextWidth;
    setSidebarWidth(nextWidth);
  };

  const handleResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    resizingRef.current = false;
    saveSidebarWidth(sidebarWidthRef.current);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const addFolderToDesktop = (node: BookmarkTreeNode) =>
    onAddFolderToDesktop(
      buildDesktopFolder(mode === 'cloud' ? cloudData.bookmarks : bookmarks, node)
    );

  const openFolder = (node: BookmarkTreeNode) => {
    if (Date.now() - dragEndAtRef.current < 250) return;
    setSelectedKey(node.key);
    if (node.children.length > 0 && !expandedKeys.has(node.key)) toggleNode(node.key);
  };

  const goUp = () => {
    if (selectedKey !== ALL_KEY && selectedKey !== TRASH_KEY) {
      setSelectedKey(currentFolder?.parentId ?? ALL_KEY);
    }
  };

  const getParentKey = (id: string): string | undefined => parentByKey.get(id);

  const handleFavoritesDragEnd = (
    sourceId: string | null,
    targetId: string | null,
    clientX: number,
    clientY: number,
    canceled: boolean
  ) => {
    const source = sourceId ? parseFavoritesDragId(sourceId) : null;
    const target = targetId ? parseFavoritesDragId(targetId) : null;
    dragEndAtRef.current = Date.now();

    if (!source || canceled) return;

    const modalRect = modalRef.current?.getBoundingClientRect();
    if (
      !modalRect ||
      clientX < modalRect.left ||
      clientX > modalRect.right ||
      clientY < modalRect.top ||
      clientY > modalRect.bottom
    ) {
      if (source.type === 'folder') {
        const node = folderById.get(source.key);
        if (node && !isFolderAdded(source.key)) addFolderToDesktop(node);
      } else {
        const bm = allBookmarks.find((item) => item.id === source.key);
        if (bm && !isBookmarkAdded(bm)) onAddToDesktop(bm, null);
      }
      return;
    }

    if (
      source.key === CLOUD_KEY ||
      source.key.startsWith(CLOUD_PREFIX) ||
      bookmarksLocked ||
      !target ||
      target.key === source.key ||
      target.key === CLOUD_KEY ||
      target.key.startsWith(CLOUD_PREFIX)
    ) {
      return;
    }

    if (target.key === ALL_KEY) {
      void onMoveBookmark(source.key, null);
      return;
    }

    const sourceParent = getParentKey(source.key);
    const targetParent = getParentKey(target.key);
    const sourceIsFolder = folderById.has(source.key);
    const targetIsFolder = folderById.has(target.key);

    if (sourceIsFolder !== targetIsFolder) {
      if (!sourceIsFolder && sourceParent !== target.key) {
        void onMoveBookmark(source.key, target.key);
      }
      return;
    }

    if (sourceParent === targetParent) {
      const orderedKeys = [
        ...(sourceParent
          ? (folderById.get(sourceParent)?.children ?? []).map((node) => node.key)
          : bookmarkTree.map((node) => node.key)),
        ...bookmarks.filter((bm) => bm.parentId === sourceParent).map((bm) => bm.id),
      ];
      const fromIndex = orderedKeys.indexOf(source.key);
      const toIndex = orderedKeys.indexOf(target.key);
      if (fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex) {
        void onReorderItem(source.key, target.key, fromIndex < toIndex ? 'after' : 'before');
      }
      return;
    }

    if (targetIsFolder) {
      let cursor = folderById.get(target.key)?.parentId;
      while (cursor) {
        if (cursor === source.key) return;
        cursor = folderById.get(cursor)?.parentId;
      }
    }

    void onMoveBookmark(source.key, targetIsFolder ? target.key : targetParent ?? null);
  };

  const lockBookmarks = () => setBookmarksLocked(true);
  const requestUnlockWarning = () => setUnlockWarningOpen(true);
  const cycleModalSize = () => setModalSize((prev) => nextModalSize(prev));

  const confirmUnlock = () => {
    setBookmarksLocked(false);
    setUnlockWarningOpen(false);
  };

  const confirmBookmarkDelete = () => {
    if (bookmarkToDelete && !bookmarksLocked && !bookmarkToDelete.id.startsWith(CLOUD_PREFIX)) {
      void onDeleteBookmark(bookmarkToDelete.id);
    }
    setBookmarkToDelete(null);
  };

  const confirmTrashDelete = () => {
    if (entryToDelete && !bookmarksLocked) {
      onDeleteTrashEntryPermanently(entryToDelete.id);
    }
    setEntryToDelete(null);
  };

  const saveBookmarkEdit = ({ title, url }: { title: string; url: string }) => {
    if (bookmarkToEdit && !bookmarksLocked && !bookmarkToEdit.id.startsWith(CLOUD_PREFIX)) {
      void onEditBookmark(bookmarkToEdit.id, title, url);
    }
    setBookmarkToEdit(null);
  };

  const confirmCreateFolder = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed || bookmarksLocked || selectedKey === CLOUD_KEY || selectedKey.startsWith(CLOUD_PREFIX)) return;
    const parentId = isAllView || selectedKey === TRASH_KEY ? null : selectedKey;
    void onCreateFolder(trimmed, parentId);
    setSearchQuery('');
    setNewBrowserFolderOpen(false);
  };

  const confirmRenameFolder = (name: string) => {
    const trimmed = name.trim();
    if (
      !folderToRename ||
      !trimmed ||
      bookmarksLocked ||
      folderToRename.key === CLOUD_KEY ||
      folderToRename.key.startsWith(CLOUD_PREFIX)
    ) {
      return;
    }
    void onRenameFolder(folderToRename.key, trimmed);
    setSearchQuery('');
    setFolderToRename(null);
  };

  return {
    mode,
    bookmarks: allBookmarks,
    cloudRoot: cloudData.root,
    cloudBookmarks: cloudData.bookmarks,
    cloudExpandedKeys,
    toggleCloudNode,
    trashEntries,
    isLightSurface,
    bookmarksLoading,
    bookmarksError,
    onClose,
    onReloadBookmarks,
    onAddToDesktop,
    onAddFolderToDesktop,
    onRestoreTrashEntry,
    addFolderToDesktop,
    selectedKey,
    setSelectedKey,
    expandedKeys,
    searchQuery,
    setSearchQuery,
    addedFilter,
    setAddedFilter,
    visibleCount,
    breadcrumbs,
    sidebarWidth,
    viewMode,
    setViewMode,
    modalSize,
    cycleModalSize,
    bookmarkToDelete,
    setBookmarkToDelete,
    bookmarkToEdit,
    setBookmarkToEdit,
    entryToDelete,
    setEntryToDelete,
    bookmarksLocked,
    unlockWarningOpen,
    setUnlockWarningOpen,
    newBrowserFolderOpen,
    setNewBrowserFolderOpen,
    folderToRename,
    setFolderToRename,
    dragEndAtRef,
    listScrollRef,
    modalRef,
    bookmarkTree,
    folderById,
    folderCount,
    isBookmarkAdded,
    isFolderAdded,
    visibleFolders,
    visibleBookmarks,
    visibleTrash,
    contentTotal,
    loadMoreTotal,
    loadMore,
    handleListScroll,
    handleBookmarkClick,
    toggleNode,
    handleResizeStart,
    handleResizeMove,
    handleResizeEnd,
    openFolder,
    goUp,
    handleFavoritesDragEnd,
    lockBookmarks,
    requestUnlockWarning,
    confirmUnlock,
    confirmBookmarkDelete,
    confirmTrashDelete,
    saveBookmarkEdit,
    confirmCreateFolder,
    confirmRenameFolder,
  };
}

export type FavoritesController = ReturnType<typeof useFavoritesController>;
