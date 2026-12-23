import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkEntry, DesktopItem } from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { normalizeUrl } from '../../../utils/url';
import {
  ALL_KEY,
  BOOKMARK_DND_MIME,
  BOOKMARK_FOLDER_DND_MIME,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  PAGE_SIZE,
  TREE_SEP,
  TRASH_KEY,
} from './constants';
import {
  AddedFilter,
  BookmarkTreeNode,
  FavoritesModalProps,
  FavoritesViewMode,
} from './types';
import {
  bookmarkPathKey,
  buildBookmarkTree,
  buildDesktopFolder,
  collectEmptyFolderNodes,
  countTreeNodes,
  isFavoritesDrag,
  loadSidebarWidth,
  loadViewMode,
  readDraggedBookmark,
  readDraggedBookmarkFolder,
  saveSidebarWidth,
  saveViewMode,
} from './utils';

export function useFavoritesController({
  bookmarks,
  bookmarkFolders,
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
  const [bookmarkToDelete, setBookmarkToDelete] = useState<BookmarkEntry | null>(null);
  const [bookmarkToEdit, setBookmarkToEdit] = useState<BookmarkEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<TrashBookmarkEntry | null>(null);
  const [draggingBookmark, setDraggingBookmark] = useState(false);
  const [bookmarksLocked, setBookmarksLocked] = useState(true);
  const [unlockWarningOpen, setUnlockWarningOpen] = useState(false);
  const [sidebarDropKey, setSidebarDropKey] = useState<string | null>(null);
  const resizingRef = useRef(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  const dragEndAtRef = useRef(0);
  const listScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveViewMode(viewMode), [viewMode]);

  useEffect(() => {
    if (!draggingBookmark) setSidebarDropKey(null);
  }, [draggingBookmark]);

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
    () => buildBookmarkTree(bookmarks, bookmarkFolders),
    [bookmarks, bookmarkFolders]
  );
  const folderCount = useMemo(() => countTreeNodes(bookmarkTree), [bookmarkTree]);
  const folderIdByPathKey = useMemo(() => {
    const map = new Map<string, string>();
    bookmarkFolders.forEach((folder) => map.set(folder.path.join(TREE_SEP), folder.id));
    return map;
  }, [bookmarkFolders]);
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

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookmarks.filter((bm) => {
      if (selectedKey === TRASH_KEY) return false;
      if (selectedKey !== ALL_KEY) {
        const key = bookmarkPathKey(bm);
        if (key !== selectedKey && !key.startsWith(`${selectedKey}${TREE_SEP}`)) return false;
      }
      const added = addedBookmarkUrls.has(normalizeUrl(bm.url));
      if (addedFilter === 'added' && !added) return false;
      if (addedFilter === 'not-added' && added) return false;
      if (!q) return true;
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.description.toLowerCase().includes(q)
      );
    });
  }, [bookmarks, selectedKey, searchQuery, addedFilter, addedBookmarkUrls]);

  const filteredEmptyFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collectEmptyFolderNodes(bookmarkTree).filter((node) => {
      if (selectedKey === TRASH_KEY) return false;
      if (
        selectedKey !== ALL_KEY &&
        node.key !== selectedKey &&
        !node.key.startsWith(`${selectedKey}${TREE_SEP}`)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        node.name.toLowerCase().includes(q) ||
        node.key.split(TREE_SEP).join(' / ').toLowerCase().includes(q)
      );
    });
  }, [bookmarkTree, selectedKey, searchQuery]);

  const visibleEmptyFolders = useMemo(
    () => filteredEmptyFolders.slice(0, visibleCount),
    [filteredEmptyFolders, visibleCount]
  );
  const visibleBookmarks = useMemo(
    () =>
      filteredBookmarks.slice(0, Math.max(0, visibleCount - filteredEmptyFolders.length)),
    [filteredBookmarks, filteredEmptyFolders.length, visibleCount]
  );
  const visibleTrash = useMemo(
    () => trashEntries.slice(0, visibleCount),
    [trashEntries, visibleCount]
  );
  const contentTotal = filteredEmptyFolders.length + filteredBookmarks.length;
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

  const openEmptyFolder = (node: BookmarkTreeNode) => {
    if (Date.now() - dragEndAtRef.current < 250) return;
    setSelectedKey(node.key);
    if (node.children.length > 0 && !expandedKeys.has(node.key)) toggleNode(node.key);
  };

  const handleDragEnded = () => {
    dragEndAtRef.current = Date.now();
    setDraggingBookmark(false);
  };

  const handleFolderDragStart = (e: React.DragEvent, node: BookmarkTreeNode) => {
    e.dataTransfer.setData(BOOKMARK_FOLDER_DND_MIME, JSON.stringify(node));
    e.dataTransfer.setData('text/plain', node.name);
    e.dataTransfer.effectAllowed = 'copyMove';
    setDraggingBookmark(true);
  };

  const handleBookmarkDragStart = (e: React.DragEvent, bm: BookmarkEntry) => {
    e.dataTransfer.setData(BOOKMARK_DND_MIME, JSON.stringify(bm));
    e.dataTransfer.setData('text/plain', bm.title);
    e.dataTransfer.effectAllowed = 'copyMove';
    setDraggingBookmark(true);
  };

  const handleSidebarDragOver = (e: React.DragEvent, key: string) => {
    if (bookmarksLocked || !isFavoritesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setSidebarDropKey(key);
  };

  const handleSidebarDragLeave = (e: React.DragEvent, key: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setSidebarDropKey((prev) => (prev === key ? null : prev));
  };

  const handleSidebarDrop = (
    e: React.DragEvent,
    targetFolderId: string | null | undefined,
    targetKey: string
  ) => {
    if (!isFavoritesDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setDraggingBookmark(false);
    setSidebarDropKey(null);

    if (targetFolderId === undefined || bookmarksLocked) return;

    const bm = readDraggedBookmark(e.dataTransfer);
    if (bm) {
      if (bm.parentId === targetFolderId) return;
      void onMoveBookmark(bm.id, targetFolderId);
      return;
    }

    const folder = readDraggedBookmarkFolder(e.dataTransfer);
    if (!folder) return;
    if (targetKey === folder.key || targetKey.startsWith(`${folder.key}${TREE_SEP}`)) return;
    const sourceFolderId = folderIdByPathKey.get(folder.key);
    if (!sourceFolderId || sourceFolderId === targetFolderId) return;
    void onMoveBookmark(sourceFolderId, targetFolderId);
  };

  const handleOverlayDrop = (e: React.DragEvent) => {
    const bm = readDraggedBookmark(e.dataTransfer);
    const folder = readDraggedBookmarkFolder(e.dataTransfer);
    setDraggingBookmark(false);
    if (!bm && !folder) {
      onClose();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (folder) addFolderToDesktop(folder);
    else if (bm && !isBookmarkAdded(bm)) onAddToDesktop(bm, null);
  };

  const lockBookmarks = () => setBookmarksLocked(true);
  const requestUnlockWarning = () => setUnlockWarningOpen(true);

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
    sidebarWidth,
    viewMode,
    setViewMode,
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
    sidebarDropKey,
    setSidebarDropKey,
    dragEndAtRef,
    listScrollRef,
    bookmarkTree,
    folderCount,
    folderIdByPathKey,
    isBookmarkAdded,
    visibleEmptyFolders,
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
    openEmptyFolder,
    handleDragEnded,
    handleFolderDragStart,
    handleBookmarkDragStart,
    handleSidebarDragOver,
    handleSidebarDragLeave,
    handleSidebarDrop,
    handleOverlayDrop,
    lockBookmarks,
    requestUnlockWarning,
    confirmUnlock,
    confirmBookmarkDelete,
    confirmTrashDelete,
    saveBookmarkEdit,
  };
}

export type FavoritesController = ReturnType<typeof useFavoritesController>;
