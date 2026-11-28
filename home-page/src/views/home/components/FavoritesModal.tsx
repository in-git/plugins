import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertDialog, Button, Tooltip } from '@heroui/react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderInput,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BookmarkEntry, DesktopItem } from '../../../types';
import { extractDomain, normalizeUrl } from '../../../utils/url';
import { SiteIcon } from '../../../components/SiteIcon';

interface FavoritesModalProps {
  bookmarks: BookmarkEntry[];
  desktopItems: DesktopItem[];
  defaultTargetFolderId?: string | null;
  openInNewTab: boolean;
  bookmarksLoading: boolean;
  bookmarksError: string | null;
  onClose: () => void;
  onReloadBookmarks: () => void;
  onAddToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
  onDeleteBookmark: (id: string) => void | Promise<void>;
}

const TREE_SEP = '\u0001';
const ALL_KEY = '__all__';
const MIN_SIDEBAR_WIDTH = 160;
const MAX_SIDEBAR_WIDTH = 420;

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

export const FavoritesModal: React.FC<FavoritesModalProps> = ({
  bookmarks,
  desktopItems,
  defaultTargetFolderId = null,
  openInNewTab,
  bookmarksLoading,
  bookmarksError,
  onClose,
  onReloadBookmarks,
  onAddToDesktop,
  onDeleteBookmark,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(ALL_KEY);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarWidth, setSidebarWidth] = useState(208);
  const [targetFolderId, setTargetFolderId] = useState(defaultTargetFolderId || '');
  const [bookmarkToDelete, setBookmarkToDelete] = useState<BookmarkEntry | null>(null);
  const resizingRef = useRef(false);

  useEffect(() => {
    setTargetFolderId(defaultTargetFolderId || '');
  }, [defaultTargetFolderId]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const folderOptions = useMemo(() => {
    const options: Array<{ id: string; pathLabel: string }> = [];
    const walk = (items: DesktopItem[], prefix: string) => {
      items.forEach((item) => {
        if (item.type === 'folder') {
          const pathLabel = prefix ? `${prefix} / ${item.name}` : item.name;
          options.push({ id: item.id, pathLabel });
          walk(item.items as DesktopItem[], pathLabel);
        }
      });
    };
    walk(desktopItems, '');
    return options;
  }, [desktopItems]);

  const desktopUrls = useMemo(() => {
    const urls = new Set<string>();
    const walk = (items: DesktopItem[]) => {
      items.forEach((item) => {
        if (item.type === 'site') {
          urls.add(normalizeUrl(item.url));
        } else if (item.type === 'folder') {
          walk(item.items as DesktopItem[]);
        }
      });
    };
    walk(desktopItems);
    return urls;
  }, [desktopItems]);

  const bookmarkTree = useMemo(() => buildBookmarkTree(bookmarks), [bookmarks]);

  useEffect(() => {
    setExpandedKeys((prev) =>
      prev.size === 0 ? new Set(bookmarkTree.map((node) => node.key)) : prev
    );
  }, [bookmarkTree]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookmarks.filter((bm) => {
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

  const targetFolderName = targetFolderId
    ? folderOptions.find((folder) => folder.id === targetFolderId)?.pathLabel || '文件夹'
    : '';

  const handleOpenBookmark = (url: string) => {
    const target = normalizeUrl(url);
    if (openInNewTab) {
      window.open(target, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = target;
    }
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
    setSidebarWidth(
      Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, e.clientX - rect.left))
    );
  };

  const handleResizeEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    resizingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const renderTreeNodes = (nodes: BookmarkTreeNode[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const expanded = expandedKeys.has(node.key);
      const hasChildren = node.children.length > 0;
      const active = selectedKey === node.key;

      return (
        <div key={node.key}>
          <button
            type="button"
            onClick={() => {
              setSelectedKey(node.key);
              if (hasChildren) toggleNode(node.key);
            }}
            style={{ paddingLeft: 8 + depth * 14 }}
            className={`w-full flex items-center gap-1 pr-2 py-2 rounded-xl text-xs font-medium transition-colors ${
              active
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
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
            <span className="truncate flex-1 text-left">{node.name}</span>
            <span
              className={`tabular-nums text-[11px] ${
                active ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {node.count}
            </span>
          </button>
          {hasChildren && expanded && renderTreeNodes(node.children, depth + 1)}
        </div>
      );
    });

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[78vh] h-[896px] max-h-[90vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">文龙主页收藏夹</h2>
           
            </div>
          </div>
          <Tooltip delay={0}>
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label="关闭收藏夹"
              onPress={onClose}
              className="text-slate-500 dark:text-slate-400"
            >
              <X className="w-4 h-4" />
            </Button>
            <Tooltip.Content placement="bottom">
              <p>关闭收藏夹</p>
            </Tooltip.Content>
          </Tooltip>
        </div>

        <div className="flex-1 flex min-h-0">
          <aside
            style={{ width: sidebarWidth }}
            className="shrink-0 border-r border-slate-200/80 dark:border-white/10 p-4 overflow-y-auto desk-scroll"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
              收藏目录
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedKey(ALL_KEY)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  selectedKey === ALL_KEY
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Bookmark className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  全部收藏
                </span>
                <span
                  className={`tabular-nums text-[11px] ${
                    selectedKey === ALL_KEY ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {bookmarks.length}
                </span>
              </button>
              {renderTreeNodes(bookmarkTree, 0)}
            </div>
          </aside>

          <div
            role="separator"
            aria-orientation="vertical"
            onPointerDown={handleResizeStart}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeEnd}
            onPointerCancel={handleResizeEnd}
            className="w-1 shrink-0 cursor-col-resize touch-none bg-slate-200/70 dark:bg-white/10 hover:bg-blue-500/60 transition-colors"
          />

          <div className="flex-1 flex flex-col min-w-0">
            <div className="p-4 border-b border-slate-200/80 dark:border-white/10 shrink-0 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">添加到</span>
                <div className="relative min-w-0 flex-1 max-w-xs">
                  <select
                    value={targetFolderId}
                    onChange={(e) => setTargetFolderId(e.target.value)}
                    className="w-full h-9 pl-3 pr-8 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500 appearance-none"
                  >
                    <option value="">桌面根目录</option>
                    {folderOptions.map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.pathLabel}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
                </div>
                <Tooltip delay={0}>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label="重新读取浏览器收藏夹"
                    onPress={onReloadBookmarks}
                    className="text-slate-500 dark:text-slate-400 ml-auto"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${bookmarksLoading ? 'animate-spin' : ''}`} />
                  </Button>
                  <Tooltip.Content placement="bottom">
                    <p>重新读取浏览器收藏夹</p>
                  </Tooltip.Content>
                </Tooltip>
              </div>

              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索收藏的网站标题、域名或备注..."
                  className="w-full h-10 pl-10 pr-9 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
                {searchQuery && (
                  <Tooltip delay={0}>
                    <Button
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      aria-label="清空搜索"
                      onPress={() => setSearchQuery('')}
                      className="absolute right-2 text-slate-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                    <Tooltip.Content placement="bottom">
                      <p>清空搜索</p>
                    </Tooltip.Content>
                  </Tooltip>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto desk-scroll divide-y divide-slate-200/70 dark:divide-white/10 px-5">
              {bookmarksLoading ? (
                <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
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
                <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                  没有找到符合条件的收藏网页
                </div>
              ) : (
                filteredBookmarks.map((bm) => {
                  const alreadyOnDesktop = desktopUrls.has(normalizeUrl(bm.url));
                  const addTooltip = alreadyOnDesktop
                    ? '该网页已在桌面或文件夹中'
                    : targetFolderId
                      ? `添加到「${targetFolderName}」`
                      : '添加到桌面';

                  return (
                    <div
                      key={bm.id}
                      className="group flex items-center justify-between gap-3 py-3.5 px-1"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SiteIcon title={bm.title} url={bm.url} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenBookmark(bm.url)}
                              className="text-sm font-medium hover:text-blue-600 transition-colors truncate text-left"
                            >
                              {bm.title}
                            </button>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                            <span className="truncate">{extractDomain(bm.url)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">{bm.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{bm.description}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Tooltip delay={0}>
                          <Button
                            isIconOnly
                            size="sm"
                            variant="ghost"
                            aria-label={addTooltip}
                            isDisabled={alreadyOnDesktop}
                            onPress={() => onAddToDesktop(bm, targetFolderId || null)}
                            className="text-blue-600 dark:text-blue-400"
                          >
                            <FolderInput className="w-3.5 h-3.5" />
                          </Button>
                          <Tooltip.Content placement="top">
                            <p>{addTooltip}</p>
                          </Tooltip.Content>
                        </Tooltip>
                        <Tooltip delay={0}>
                          <Button
                            isIconOnly
                            size="sm"
                            variant="ghost"
                            aria-label="从浏览器收藏夹删除"
                            onPress={() => setBookmarkToDelete(bm)}
                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                          <Tooltip.Content placement="top">
                            <p>从浏览器收藏夹删除</p>
                          </Tooltip.Content>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </motion.div>
      </motion.div>

      <AlertDialog.Backdrop
        isOpen={bookmarkToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setBookmarkToDelete(null);
        }}
      >
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-[440px]">
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>确认删除浏览器收藏？</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p>
                这会真的删掉你收藏的网页「{bookmarkToDelete?.title || ''}
                」。该操作会从 Edge 浏览器收藏夹中永久移除，且无法撤销。
              </p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  slot="close"
                  variant="ghost"
                  aria-label="取消删除"
                >
                  <X className="size-4" />
                </Button>
                <Tooltip.Content placement="top">
                  <p>取消删除</p>
                </Tooltip.Content>
              </Tooltip>

              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  slot="close"
                  variant="danger"
                  aria-label="确认删除浏览器收藏"
                  onPress={() => {
                    if (bookmarkToDelete) {
                      void onDeleteBookmark(bookmarkToDelete.id);
                    }
                    setBookmarkToDelete(null);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
                <Tooltip.Content placement="top">
                  <p>确认删除</p>
                </Tooltip.Content>
              </Tooltip>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
  );
};
