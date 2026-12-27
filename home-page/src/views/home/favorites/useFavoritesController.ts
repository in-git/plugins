import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkEntry, DesktopItem } from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { getRootDomain, matchesDomainQuery, normalizeUrl } from '../../../utils/url';
import { ALL_KEY, MAX_SIDEBAR_WIDTH, MIN_SIDEBAR_WIDTH, PAGE_SIZE, TRASH_KEY } from './constants';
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
  collectEmptyFolderNodes,
  collectFolderNodes,
  countTreeNodes,
  FavoritesDropTarget,
  indexBookmarkTree,
  loadModalSize,
  loadSidebarWidth,
  loadViewMode,
  nextModalSize,
  parseFavoritesDragId,
  resolveFavoritesDropTarget,
  saveModalSize,
  saveSidebarWidth,
  saveViewMode,
} from './utils';

export function useFavoritesController({
  bookmarks,
  browserBookmarkTree,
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
  onReorderFolder,
  onRestoreTrashEntry,
  onDeleteTrashEntryPermanently,
}: FavoritesModalProps) {
  const [selectedKey, setSelectedKey] = useState<string>(ALL_KEY);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [addedFilter, setAddedFilter] = useState<AddedFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [viewMode, setViewMode] = useState<FavoritesViewMode>(loadViewMode);
  const [modalSize, setModalSize] = useState<FavoritesModalSize>(loadModalSize);
  const [bookmarkToDelete, setBookmarkToDelete] = useState<BookmarkEntry | null>(null);
  const [bookmarkToEdit, setBookmarkToEdit] = useState<BookmarkEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<TrashBookmarkEntry | null>(null);
  const [draggingBookmark, setDraggingBookmark] = useState(false);
  const [bookmarksLocked, setBookmarksLocked] = useState(true);
  const [unlockWarningOpen, setUnlockWarningOpen] = useState(false);
  const [newBrowserFolderOpen, setNewBrowserFolderOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState<BookmarkTreeNode | null>(null);
  const [dropTarget, setDropTarget] = useState<FavoritesDropTarget | null>(null);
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

  const bookmarkTree = useMemo(
    () => buildBookmarkTree(bookmarks, browserBookmarkTree),
    [bookmarks, browserBookmarkTree]
  );
  const folderById = useMemo(() => indexBookmarkTree(bookmarkTree), [bookmarkTree]);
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
  const isBookmarkAdded = (bm: BookmarkEntry) => addedBookmarkUrls.has(normalizeUrl(bm.url));

  useEffect(() => {
    setExpandedKeys((prev) =>
      prev.size === 0 ? new Set(bookmarkTree.map((node) => node.key)) : prev
    );
  }, [bookmarkTree]);

  const isAllView = selectedKey === ALL_KEY;
  const isSearching = searchQuery.trim().length > 0;
  const currentFolder = useMemo(
    () => (isAllView || selectedKey === TRASH_KEY ? null : folderById.get(selectedKey) ?? null),
    [folderById, selectedKey, isAllView]
  );

  useEffect(() => {
    if (selectedKey !== ALL_KEY && selectedKey !== TRASH_KEY && !folderById.has(selectedKey)) {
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
    const scoped = bookmarks.filter((bm) => {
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
  }, [bookmarks, scopedFolderIds, searchQuery, addedFilter, addedBookmarkUrls, selectedKey]);

  const filteredFolders = useMemo(() => {
    if (selectedKey === TRASH_KEY) return [];
    const q = searchQuery.trim().toLowerCase();
    const candidates = isAllView
      ? collectEmptyFolderNodes(bookmarkTree)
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

  const addFolderToDesktop = (node: BookmarkTreeNode) => {
    onAddFolderToDesktop(buildDesktopFolder(bookmarks, node));
  };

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

  const handleFavoritesDragStart = () => {
    setDraggingBookmark(true);
  };

  const handleFavoritesDragMove = (clientX: number, clientY: number) => {
    const next = bookmarksLocked ? null : resolveFavoritesDropTarget(clientX, clientY);
    setDropTarget((prev) =>
      prev?.key === next?.key && prev?.position === next?.position ? prev : next
    );
  };

  const handleFavoritesDragEnd = (
    sourceId: string | null,
    clientX: number,
    clientY: number,
    canceled: boolean
  ) => {
    const source = sourceId ? parseFavoritesDragId(sourceId) : null;
    const target = canceled ? null : resolveFavoritesDropTarget(clientX, clientY);
    dragEndAtRef.current = Date.now();
    setDraggingBookmark(false);
    setDropTarget(null);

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
        if (node) addFolderToDesktop(node);
      } else {
        const bm = bookmarks.find((item) => item.id === source.key);
        if (bm && !isBookmarkAdded(bm)) onAddToDesktop(bm, null);
      }
      return;
    }

    if (bookmarksLocked || !target) return;

    if (source.type === 'folder') {
      const sourceNode = folderById.get(source.key);
      const targetNode = target.key === ALL_KEY ? null : folderById.get(target.key);
      if (sourceNode && targetNode && sourceNode.parentId === targetNode.parentId) {
        if (source.key !== target.key) {
          void onReorderFolder(source.key, target.key, target.position);
        }
        return;
      }
      if (target.key === source.key) return;
      let ancestor = targetNode;
      while (ancestor) {
        if (ancestor.key === source.key) return;
        ancestor = ancestor.parentId ? folderById.get(ancestor.parentId) : undefined;
      }
      void onMoveBookmark(source.key, target.key === ALL_KEY ? null : target.key);
      return;
    }

    const bm = bookmarks.find((item) => item.id === source.key);
    if (!bm) return;
    const targetFolderId = target.key === ALL_KEY ? null : target.key;
    if (bm.parentId !== targetFolderId) void onMoveBookmark(bm.id, targetFolderId);
  };

  const lockBookmarks = () => setBookmarksLocked(true);
  const requestUnlockWarning = () => setUnlockWarningOpen(true);
  const cycleModalSize = () => setModalSize((prev) => nextModalSize(prev));

  const confirmUnlock = () => {
    setBookmarksLocked(false);
    setUnlockWarningOpen(false);
  };

  const confirmBookmarkDelete = () => {
    if (bookmarkToDelete && !bookmarksLocked) {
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
    if (bookmarkToEdit && !bookmarksLocked) {
      void onEditBookmark(bookmarkToEdit.id, title, url);
    }
    setBookmarkToEdit(null);
  };

  const confirmCreateFolder = (title: string) => {
    const trimmed = title.trim();
    if (!trimmed || bookmarksLocked) return;
    const parentId = isAllView || selectedKey === TRASH_KEY ? null : selectedKey;
    void onCreateFolder(trimmed, parentId);
    setSearchQuery('');
    setNewBrowserFolderOpen(false);
  };

  const confirmRenameFolder = (name: string) => {
    const trimmed = name.trim();
    if (!folderToRename || !trimmed || bookmarksLocked) return;
    void onRenameFolder(folderToRename.key, trimmed);
    setSearchQuery('');
    setFolderToRename(null);
  };

  return {
    bookmarks,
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
    draggingBookmark,
    setDraggingBookmark,
    bookmarksLocked,
    unlockWarningOpen,
    setUnlockWarningOpen,
    newBrowserFolderOpen,
    setNewBrowserFolderOpen,
    folderToRename,
    setFolderToRename,
    dropTarget,
    dragEndAtRef,
    listScrollRef,
    modalRef,
    bookmarkTree,
    folderById,
    folderCount,
    isBookmarkAdded,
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
    handleFavoritesDragStart,
    handleFavoritesDragMove,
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
