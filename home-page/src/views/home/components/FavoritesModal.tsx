import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  FolderInput,
  Plus,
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
  onClose: () => void;
  onAddToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
  onAddNewBookmark: (entry: Omit<BookmarkEntry, 'id' | 'addedAt'>) => void;
  onDeleteBookmark: (id: string) => void;
}

const EMPTY_FORM = { title: '', url: '', category: '常用工具', description: '' };

export const FavoritesModal: React.FC<FavoritesModalProps> = ({
  bookmarks,
  desktopItems,
  defaultTargetFolderId = null,
  openInNewTab,
  onClose,
  onAddToDesktop,
  onAddNewBookmark,
  onDeleteBookmark,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('全部收藏');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [targetFolderId, setTargetFolderId] = useState(defaultTargetFolderId || '');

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

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bm of bookmarks) {
      counts.set(bm.category, (counts.get(bm.category) || 0) + 1);
    }
    return [
      { name: '全部收藏', count: bookmarks.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ];
  }, [bookmarks]);

  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set([
          '常用工具',
          '效率工具',
          '开发工具',
          '设计资源',
          '其他',
          ...bookmarks.map((bm) => bm.category),
        ])
      ),
    [bookmarks]
  );

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookmarks.filter((bm) => {
      if (selectedCategory !== '全部收藏' && bm.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        bm.title.toLowerCase().includes(q) ||
        bm.url.toLowerCase().includes(q) ||
        bm.description.toLowerCase().includes(q)
      );
    });
  }, [bookmarks, selectedCategory, searchQuery]);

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

  const handleAddNew = (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const url = form.url.trim();
    if (!title || !url) return;

    onAddNewBookmark({
      title,
      url: normalizeUrl(url),
      category: form.category.trim() || '其他',
      description: form.description.trim(),
    });
    setSelectedCategory(form.category.trim() || '其他');
    setForm(EMPTY_FORM);
    setShowAddForm(false);
  };

  return (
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
        className="w-full max-w-4xl h-[78vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">文龙主页收藏夹</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                可添加收藏，也可将收藏网页放到桌面或文件夹
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
            aria-label="关闭收藏夹"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0">
          <aside className="w-52 shrink-0 border-r border-slate-200/80 dark:border-white/10 p-4 space-y-4 overflow-y-auto desk-scroll">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  收藏目录
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:opacity-80 transition-opacity"
                >
                  <Plus className="w-3 h-3" />
                  <span>新增收藏</span>
                </button>
              </div>

              <div className="space-y-1">
                {categories.map((cat) => {
                  const active = selectedCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span
                        className={`tabular-nums text-[11px] ${
                          active ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleAddNew}
                className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-2.5"
              >
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  新增收藏
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="网站名称"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  required
                  value={form.url}
                  onChange={(e) => setForm((prev) => ({ ...prev, url: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500"
                />
                <div className="relative">
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full h-9 px-3 pr-8 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500 appearance-none"
                  >
                    {categoryOptions.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
                </div>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="备注（可选）"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500"
                />
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="submit"
                    className="flex-1 h-8 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    保存收藏
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setForm(EMPTY_FORM);
                    }}
                    className="px-3 h-8 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </form>
            )}
          </aside>

          <div className="flex-1 flex flex-col min-w-0">
            <div className="p-4 border-b border-slate-200/80 dark:border-white/10 shrink-0 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  添加到
                </span>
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
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors ml-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增收藏</span>
                </button>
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
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto desk-scroll divide-y divide-slate-200/70 dark:divide-white/10 px-5">
              {filteredBookmarks.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                  没有找到符合条件的收藏网页
                </div>
              ) : (
                filteredBookmarks.map((bm) => {
                  const alreadyOnDesktop = desktopUrls.has(normalizeUrl(bm.url));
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
                        <button
                          type="button"
                          disabled={alreadyOnDesktop}
                          onClick={() => onAddToDesktop(bm, targetFolderId || null)}
                          title={
                            alreadyOnDesktop
                              ? '该网页已在桌面或文件夹中'
                              : targetFolderId
                                ? `添加到「${targetFolderName}」`
                                : '添加到桌面'
                          }
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            alreadyOnDesktop
                              ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                              : 'text-blue-600 dark:text-blue-400 hover:bg-blue-500/10'
                          }`}
                        >
                          {alreadyOnDesktop ? (
                            <span>已在桌面</span>
                          ) : (
                            <>
                              <FolderInput className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">
                                {targetFolderId ? `添加到「${targetFolderName}」` : '添加到桌面'}
                              </span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(bm.id)}
                          title="从收藏夹移除"
                          className="p-1.5 rounded-lg text-slate-400 opacity-0 group-hover:opacity-100 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
  );
};
