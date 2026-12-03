import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, ConfirmDialog, HintTooltip } from '../../../components/ui';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Folder,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BookmarkEntry, FolderItem, WebSiteItem } from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { createId, extractDomain, getDeterministicColor, normalizeUrl } from '../../../utils/url';
import { SiteIcon } from '../../../components/SiteIcon';
import { ItemTileActionButton } from '../../../components/ItemTileCard';
import { DesktopTile } from '../../../components/DesktopTile';

interface FavoritesModalProps {
  bookmarks: BookmarkEntry[];
  trashEntries: TrashBookmarkEntry[];
  isLightSurface: boolean;
  openInNewTab: boolean;
  bookmarksLoading: boolean;
  bookmarksError: string | null;
  onClose: () => void;
  onReloadBookmarks: () => void;
  onAddToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
  onAddFolderToDesktop: (folder: FolderItem) => void;
  onDeleteBookmark: (id: string) => void | Promise<void>;
  onRestoreTrashEntry: (id: string) => void | Promise<void>;
  onDeleteTrashEntryPermanently: (id: string) => void;
}

const TREE_SEP = '\u0001';
const ALL_KEY = '__all__';
const TRASH_KEY = '__trash__';
const SIDEBAR_WIDTH_KEY = 'wenlong_home_favorites_sidebar_width_v1';
const VIEW_MODE_KEY = 'wenlong_home_favorites_view_mode_v1';
const BOOKMARK_DND_MIME = 'application/x-wenlong-bookmark';
const BOOKMARK_FOLDER_DND_MIME = 'application/x-wenlong-bookmark-folder';
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 480;
const DEFAULT_SIDEBAR_WIDTH = 264;
const PAGE_SIZE = 80;

type FavoritesViewMode = 'list' | 'grid';

function loadViewMode(): FavoritesViewMode {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

function saveViewMode(mode: FavoritesViewMode): void {
  try {
    window.localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

function readDraggedBookmark(dataTransfer: DataTransfer): BookmarkEntry | null {
  try {
    const raw = dataTransfer.getData(BOOKMARK_DND_MIME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookmarkEntry;
    if (!parsed || typeof parsed.title !== 'string' || typeof parsed.url !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function readDraggedBookmarkFolder(dataTransfer: DataTransfer): BookmarkTreeNode | null {
  try {
    const raw = dataTransfer.getData(BOOKMARK_FOLDER_DND_MIME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookmarkTreeNode;
    if (!parsed || typeof parsed.key !== 'string' || typeof parsed.name !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function loadSidebarWidth(): number {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_WIDTH_KEY);
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_SIDEBAR_WIDTH;
    return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, value));
  } catch {
    return DEFAULT_SIDEBAR_WIDTH;
  }
}

function saveSidebarWidth(width: number): void {
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
  } catch {
    // Ignore storage errors
  }
}

interface BookmarkTreeNode {
  key: string;
  name: string;
  count: number;
  children: BookmarkTreeNode[];
}

type MutableTreeNode = BookmarkTreeNode & {
  childMap: Map<string, MutableTreeNode>;
};

function bookmarkPathKey(bookmark: BookmarkEntry): string {
  const segments = bookmark.path?.length ? bookmark.path : ['未分类'];
  return segments.join(TREE_SEP);
}

function buildBookmarkTree(bookmarks: BookmarkEntry[]): BookmarkTreeNode[] {
  const rootMap = new Map<string, MutableTreeNode>();

  for (const bookmark of bookmarks) {
    const segments = bookmark.path?.length ? bookmark.path : ['未分类'];
    const keys: string[] = [];
    let currentMap = rootMap;

    segments.forEach((segment) => {
      keys.push(segment);
      const key = keys.join(TREE_SEP);
      let node = currentMap.get(key);

      if (!node) {
        node = { key, name: segment, count: 0, children: [], childMap: new Map() };
        currentMap.set(key, node);
      }

      node.count += 1;
      currentMap = node.childMap;
    });
  }

  const toNodes = (map: Map<string, MutableTreeNode>): BookmarkTreeNode[] =>
    Array.from(map.values())
      .map(({ childMap, ...node }) => ({ ...node, children: toNodes(childMap) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

  return toNodes(rootMap);
}

function countTreeNodes(nodes: BookmarkTreeNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countTreeNodes(node.children), 0);
}

export const FavoritesModal: React.FC<FavoritesModalProps> = ({
  bookmarks,
  trashEntries,
  isLightSurface,
  openInNewTab,
  bookmarksLoading,
  bookmarksError,
  onClose,
  onReloadBookmarks,
  onAddToDesktop,
  onAddFolderToDesktop,
  onDeleteBookmark,
  onRestoreTrashEntry,
  onDeleteTrashEntryPermanently,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(ALL_KEY);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const [viewMode, setViewMode] = useState<FavoritesViewMode>(loadViewMode);
  const [bookmarkToDelete, setBookmarkToDelete] = useState<BookmarkEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<TrashBookmarkEntry | null>(null);
  const [draggingBookmark, setDraggingBookmark] = useState(false);
  const resizingRef = useRef(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  const dragEndAtRef = useRef(0);
  const listScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveViewMode(viewMode), [viewMode]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    listScrollRef.current?.scrollTo({ top: 0 });
  }, [selectedKey, searchQuery]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const bookmarkTree = useMemo(() => buildBookmarkTree(bookmarks), [bookmarks]);
  const folderCount = useMemo(() => countTreeNodes(bookmarkTree), [bookmarkTree]);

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
      if (!q) return true;
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.description.toLowerCase().includes(q)
      );
    });
  }, [bookmarks, selectedKey, searchQuery]);

  const visibleBookmarks = useMemo(
    () => filteredBookmarks.slice(0, visibleCount),
    [filteredBookmarks, visibleCount]
  );
  const visibleTrash = useMemo(
    () => trashEntries.slice(0, visibleCount),
    [trashEntries, visibleCount]
  );

  const loadMore = () => {
    const total = selectedKey === TRASH_KEY ? trashEntries.length : filteredBookmarks.length;
    setVisibleCount((prev) => (prev < total ? prev + PAGE_SIZE : prev));
  };

  const handleListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 120) return;
    loadMore();
  };

  const renderLoadMoreHint = () => {
    const total = selectedKey === TRASH_KEY ? trashEntries.length : filteredBookmarks.length;
    return (
      <div className="py-4 text-center text-[11px] text-slate-400 dark:text-slate-500">
        {visibleCount < total ? (
          <>
            <div className="mb-2">
              已显示 {Math.min(visibleCount, total)} / {total} 项
            </div>
            <button
              type="button"
              onClick={loadMore}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-blue-500/10 transition-colors"
            >
              点击加载更多
            </button>
          </>
        ) : (
          `已加载全部 ${total} 项`
        )}
      </div>
    );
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

  const buildDesktopFolder = (node: BookmarkTreeNode): FolderItem => {
    const prefixSegments = node.key.split(TREE_SEP);
    const root: FolderItem = {
      id: createId('folder'),
      type: 'folder',
      name: node.name,
      items: [],
      createdAt: Date.now(),
    };
    const folderMap = new Map<string, FolderItem>([['', root]]);
    const relatedBookmarks = bookmarks.filter((bm) => {
      const key = bookmarkPathKey(bm);
      return key === node.key || key.startsWith(`${node.key}${TREE_SEP}`);
    });

    for (const bm of relatedBookmarks) {
      const segments = bm.path?.length ? bm.path : ['未分类'];
      let parentKey = '';

      for (let i = prefixSegments.length; i < segments.length; i += 1) {
        const relativeKey = segments
          .slice(prefixSegments.length, i + 1)
          .join(TREE_SEP);
        let folder = folderMap.get(relativeKey);
        if (!folder) {
          folder = {
            id: createId('folder'),
            type: 'folder',
            name: segments[i],
            items: [],
            createdAt: Date.now(),
          };
          folderMap.set(relativeKey, folder);
          folderMap.get(parentKey)?.items.push(folder);
        }
        parentKey = relativeKey;
      }

      const site: WebSiteItem = {
        id: createId('site'),
        type: 'site',
        title: bm.title,
        url: normalizeUrl(bm.url),
        accentColor: getDeterministicColor(bm.url),
        createdAt: Date.now(),
      };
      folderMap.get(parentKey)?.items.push(site);
    }

    return root;
  };

  const renderTreeNodes = (nodes: BookmarkTreeNode[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const expanded = expandedKeys.has(node.key);
      const hasChildren = node.children.length > 0;
      const active = selectedKey === node.key;

      return (
        <div key={node.key}>
          <div
            draggable
            style={{ paddingLeft: 8 + depth * 14 }}
            onDragStart={(e) => {
              e.dataTransfer.setData(BOOKMARK_FOLDER_DND_MIME, JSON.stringify(node));
              e.dataTransfer.setData('text/plain', node.name);
              e.dataTransfer.effectAllowed = 'copy';
              setDraggingBookmark(true);
            }}
            onDragEnd={() => {
              dragEndAtRef.current = Date.now();
              setDraggingBookmark(false);
            }}
            title="拖拽到弹窗外即可添加到桌面"
            className={`group flex items-center rounded-xl text-xs font-medium transition-colors cursor-grab active:cursor-grabbing ${
              active
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)]'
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
            <HintTooltip label="添加到桌面" side="top">
              <button
                type="button"
                aria-label="添加到桌面"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddFolderToDesktop(buildDesktopFolder(node));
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
          </div>
          {hasChildren && expanded && renderTreeNodes(node.children, depth + 1)}
        </div>
      );
    });

  const handleBookmarkDragStart = (e: React.DragEvent, bm: BookmarkEntry) => {
    e.dataTransfer.setData(BOOKMARK_DND_MIME, JSON.stringify(bm));
    e.dataTransfer.setData('text/plain', bm.title);
    e.dataTransfer.effectAllowed = 'copy';
    setDraggingBookmark(true);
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
    if (folder) onAddFolderToDesktop(buildDesktopFolder(folder));
    else if (bm) onAddToDesktop(bm, null);
  };

  const renderBookmarkActions = (bm: BookmarkEntry) => {
    return (
      <>
        <HintTooltip label="添加到桌面" side="top">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="添加到桌面"
            onClick={() => onAddToDesktop(bm, null)}
            className="text-blue-600 dark:text-blue-400"
          >
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </HintTooltip>
        <HintTooltip label="移入回收站" side="top">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setBookmarkToDelete(bm)}
            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
          >
            删除
          </Button>
        </HintTooltip>
      </>
    );
  };

  const renderBookmarkList = () =>
    visibleBookmarks.map((bm) => (
      <div
        key={bm.id}
        draggable
        title="点击打开链接，拖拽到弹窗外即可添加到桌面"
        onClick={() => handleBookmarkClick(bm.url)}
        onDragStart={(e) => handleBookmarkDragStart(e, bm)}
        onDragEnd={() => {
          dragEndAtRef.current = Date.now();
          setDraggingBookmark(false);
        }}
        className="group flex items-center justify-between gap-3 py-3.5 px-1 cursor-pointer active:cursor-grabbing"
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
                className="cursor-pointer text-sm font-medium hover:text-blue-600 transition-colors truncate text-left"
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
      </div>
    ));

  const renderBookmarkGrid = () => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-8 gap-y-10 justify-items-center py-4">
      {visibleBookmarks.map((bm) => (
        <div
          key={bm.id}
          draggable
          onDragStart={(e) => handleBookmarkDragStart(e, bm)}
          onDragEnd={() => {
            dragEndAtRef.current = Date.now();
            setDraggingBookmark(false);
          }}
        >
          <DesktopTile
            title={bm.title}
            isLightSurface={isLightSurface}
            tooltip={`${bm.title} — ${bm.url}`}
            dragCursor
            onOpen={() => handleBookmarkClick(bm.url)}
            site={{ title: bm.title, url: bm.url }}
            actions={
              <>
                <ItemTileActionButton
                  className="h-6 w-6"
                  label="添加到桌面"
                  onClick={() => onAddToDesktop(bm, null)}
                >
                  <Plus className="w-3.5 h-3.5" />
                </ItemTileActionButton>
                <ItemTileActionButton
                  className="h-6 w-6"
                  label="移入回收站"
                  tone="danger"
                  onClick={() => setBookmarkToDelete(bm)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </ItemTileActionButton>
              </>
            }
          />
        </div>
      ))}
    </div>
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
      onClick={onClose}
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer.types);
        if (types.includes(BOOKMARK_DND_MIME) || types.includes(BOOKMARK_FOLDER_DND_MIME)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={handleOverlayDrop}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6 ${
        draggingBookmark ? 'backdrop-blur-none' : 'backdrop-blur-sm'
      }`}
    >
      {draggingBookmark && (
        <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium shadow-xl">
          松开鼠标即可添加到桌面
        </div>
      )}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: draggingBookmark ? 0.1 : 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => e.stopPropagation()}
        onDrop={(e) => e.stopPropagation()}
        className="w-[min(90vw,108.2vh)] h-[min(82vh,68.2vw)] max-h-[90vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-[var(--app-dark-text)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0 bg-slate-50/90 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">文龙办公主页收藏夹</h2>
           
            </div>
          </div>
          <HintTooltip label="关闭收藏夹" side="bottom">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="关闭收藏夹"
              onClick={onClose}
              className="text-slate-500 dark:text-[var(--app-dark-muted)]"
            >
              <X className="w-4 h-4" />
            </Button>
          </HintTooltip>
        </div>

        <div className="flex-1 flex min-h-0">
          <aside
            style={{ width: sidebarWidth }}
            className="shrink-0 border-r border-slate-200/80 dark:border-[var(--app-dark-border)] p-4 overflow-y-auto desk-scroll"
          >
            <div className="mb-2 text-[11px] font-medium text-slate-500 dark:text-[var(--app-dark-muted)]">
              收藏目录 ({folderCount})
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedKey(ALL_KEY)}
                className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  selectedKey === ALL_KEY
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="truncate text-left">全部收藏 ({bookmarks.length})</span>
              </button>
              {renderTreeNodes(bookmarkTree, 0)}
              <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
              <button
                type="button"
                onClick={() => setSelectedKey(TRASH_KEY)}
                className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  selectedKey === TRASH_KEY
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)]'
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

          <div className="flex-1 flex flex-col min-w-0">
            <div className="p-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0">
              <div className="flex items-center gap-2">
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
                  label={viewMode === 'grid' ? '切换为列表视图' : '切换为网格视图'}
                  side="bottom"
                >
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={viewMode === 'grid' ? '切换为列表视图' : '切换为网格视图'}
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
                <HintTooltip label="重新读取浏览器收藏夹" side="bottom">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="重新读取浏览器收藏夹"
                    onClick={onReloadBookmarks}
                    className="text-slate-500 dark:text-[var(--app-dark-muted)]"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${bookmarksLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </HintTooltip>
              </div>
            </div>

            <div
              ref={listScrollRef}
              onScroll={handleListScroll}
              className={`flex-1 overflow-y-auto desk-scroll px-5 ${
                viewMode === 'list' || selectedKey === TRASH_KEY
                  ? 'divide-y divide-slate-200/70 dark:divide-white/10'
                  : ''
              }`}
            >
              {selectedKey === TRASH_KEY ? (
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
                          <div className="text-sm font-medium truncate">{entry.title}</div>
                          <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] truncate mt-0.5">
                            {entry.path?.length ? entry.path.join(' / ') : '根目录'}
                            {' · '}
                            {new Date(entry.deletedAt).toLocaleString('zh-CN')}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                            {extractDomain(entry.url)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <HintTooltip label="还原到收藏夹" side="top">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="还原到收藏夹"
                            onClick={() => void onRestoreTrashEntry(entry.id)}
                            className="text-blue-600 dark:text-blue-400"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </Button>
                        </HintTooltip>
                        <HintTooltip label="彻底删除" side="top">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="彻底删除"
                            onClick={() => setEntryToDelete(entry)}
                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </HintTooltip>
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
              ) : filteredBookmarks.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                  没有找到符合条件的收藏网页
                </div>
              ) : viewMode === 'grid' ? (
                <>
                  {renderBookmarkGrid()}
                  {renderLoadMoreHint()}
                </>
              ) : (
                <>
                  {renderBookmarkList()}
                  {renderLoadMoreHint()}
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>
      </motion.div>

      <ConfirmDialog
        open={bookmarkToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setBookmarkToDelete(null);
        }}
        title="将网页移入回收站？"
        description={
          <p>
            「{bookmarkToDelete?.title || ''}」将从浏览器收藏夹移除，并保存到回收站，之后可还原到原目录。
          </p>
        }
        confirmLabel="移入回收站"
        onConfirm={() => {
          if (bookmarkToDelete) {
            void onDeleteBookmark(bookmarkToDelete.id);
          }
          setBookmarkToDelete(null);
        }}
      />

      <ConfirmDialog
        open={entryToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setEntryToDelete(null);
        }}
        title="从回收站彻底删除？"
        description={
          <p>
            「{entryToDelete?.title || ''}」将从回收站移除，无法再还原。
          </p>
        }
        confirmLabel="彻底删除"
        onConfirm={() => {
          if (entryToDelete) {
            onDeleteTrashEntryPermanently(entryToDelete.id);
          }
          setEntryToDelete(null);
        }}
      />
    </>
  );
};
