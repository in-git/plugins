import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkEntry, DesktopItem } from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { getRootDomain, matchesDomainQuery, normalizeUrl } from '../../../utils/url';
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
  FavoritesModalSize,
  FavoritesViewMode,
} from './types';
import {
  bookmarkPathKey,
  buildBookmarkTree,
  buildDesktopFolder,
  collectEmptyFolderNodes,
  collectFolderNodes,
  countTreeNodes,
  findTreeNode,
  isFavoritesDrag,
  loadModalSize,
  loadSidebarWidth,
  loadViewMode,
  nextModalSize,
  parentFolderKey,
  readDraggedBookmark,
  readDraggedBookmarkFolder,
  saveModalSize,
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
  onCreateFolder,
  onRenameFolder,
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
  const [sidebarDropKey, setSidebarDropKey] = useState<string | null>(null);
  const resizingRef = useRef(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  const dragEndAtRef = useRef(0);
  const listScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveViewMode(viewMode), [viewMode]);
  useEffect(() => saveModalSize(modalSize), [modalSize]);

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

  const isAllView = selectedKey === ALL_KEY;
  const isSearching = searchQuery.trim().length > 0;
  const currentFolder = useMemo(
    () => (isAllView || selectedKey === TRASH_KEY ? null : findTreeNode(bookmarkTree, selectedKey)),
    [bookmarkTree, selectedKey, isAllView]
  );
  const breadcrumbs = useMemo(() => {
    if (isAllView || selectedKey === TRASH_KEY) return [];
    const segments = selectedKey.split(TREE_SEP);
    return segments.map((name, index) => ({
      name,
      key: segments.slice(0, index + 1).join(TREE_SEP),
    }));
  }, [selectedKey, isAllView]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const scoped = bookmarks.filter((bm) => {
      if (selectedKey === TRASH_KEY) return false;
      const key = bookmarkPathKey(bm);
      const recursive = isAllView || isSearching;
      if (!recursive) {
        if (key !== selectedKey) return false;
      } else if (!isAllView) {
        if (key !== selectedKey && !key.startsWith(`${selectedKey}${TREE_SEP}`)) return false;
      }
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
  }, [bookmarks, selectedKey, searchQuery, addedFilter, addedBookmarkUrls, isAllView, isSearching]);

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
        node.key.split(TREE_SEP).join(' / ').toLowerCase().includes(q)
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
      setSelectedKey(parentFolderKey(selectedKey));
    }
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
    const parentId =
      isAllView || selectedKey === TRASH_KEY
        ? null
        : (folderIdByPathKey.get(selectedKey) ?? null);
    void onCreateFolder(trimmed, parentId);
    setSearchQuery('');
    setNewBrowserFolderOpen(false);
  };

  const confirmRenameFolder = (name: string) => {
    const trimmed = name.trim();
    if (!folderToRename || !trimmed || bookmarksLocked) return;
    const id = folderIdByPathKey.get(folderToRename.key);
    if (id) {
      void onRenameFolder(id, trimmed);
      const oldKey = folderToRename.key;
      const newKey = [...oldKey.split(TREE_SEP).slice(0, -1), trimmed].join(TREE_SEP);
      const remap = (key: string) =>
        key === oldKey || key.startsWith(`${oldKey}${TREE_SEP}`)
          ? key.replace(oldKey, newKey)
          : key;
      setSelectedKey((prev) => remap(prev));
      setExpandedKeys((prev) => new Set(Array.from(prev).map(remap)));
      setSearchQuery('');
    }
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
    sidebarDropKey,
    setSidebarDropKey,
    dragEndAtRef,
    listScrollRef,
    bookmarkTree,
    folderCount,
    folderIdByPathKey,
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
    confirmCreateFolder,
    confirmRenameFolder,
  };
}

export type FavoritesController = ReturnType<typeof useFavoritesController>;
