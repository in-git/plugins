import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, FolderOpen, Plus, Search, X } from 'lucide-react';
import { SEARCH_ENGINES } from '../../../data/mockData';
import { BookmarkEntry, DesktopItem, SearchEngineId, WebSiteItem } from '../../../types';
import { extractDomain, looksLikeUrl, normalizeUrl } from '../../../utils/url';
import { SiteIcon } from '../../../components/SiteIcon';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';

interface ClockAndSearchProps {
  showClock: boolean;
  showSearchBar: boolean;
  searchEngine: SearchEngineId;
  openInNewTab: boolean;
  isLightSurface: boolean;
  desktopItems: DesktopItem[];
  bookmarks: BookmarkEntry[];
  onChangeSearchEngine: (engine: SearchEngineId) => void;
  onOpenFolder: (folderId: string) => void;
  onAddBookmarkToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export const ClockAndSearch: React.FC<ClockAndSearchProps> = ({
  showClock,
  showSearchBar,
  searchEngine,
  openInNewTab,
  isLightSurface,
  desktopItems,
  bookmarks,
  onChangeSearchEngine,
  onOpenFolder,
  onAddBookmarkToDesktop,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
  const matchItemRefs = useRef<Array<HTMLElement | null>>([]);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const weekday = WEEKDAYS[now.getDay()];

  const openUrl = (url: string) => {
    if (openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    if (looksLikeUrl(trimmed)) {
      openUrl(normalizeUrl(trimmed));
    } else {
      openUrl(SEARCH_ENGINES[searchEngine].buildUrl(trimmed));
    }
    setFocused(false);
  };

  // Recursive quick match search across desktop, nested folders and browser bookmarks
  type DesktopMatch =
    | { kind: 'site'; site: WebSiteItem; folderName?: string }
    | { kind: 'folder'; id: string; name: string; count: number };
  type BookmarkMatch = { kind: 'bookmark'; bookmark: BookmarkEntry };

  const trimmedQuery = query.trim().toLowerCase();
  const desktopMatches: DesktopMatch[] = [];
  const bookmarkMatches: BookmarkMatch[] = [];

  if (trimmedQuery) {
    const walk = (items: DesktopItem[], parentFolderName?: string) => {
      for (const item of items) {
        if (item.type === 'site') {
          if (
            item.title.toLowerCase().includes(trimmedQuery) ||
            item.url.toLowerCase().includes(trimmedQuery)
          ) {
            desktopMatches.push({ kind: 'site', site: item, folderName: parentFolderName });
          }
        } else if (item.type === 'folder') {
          if (item.name.toLowerCase().includes(trimmedQuery)) {
            desktopMatches.push({
              kind: 'folder',
              id: item.id,
              name: item.name,
              count: item.items.length,
            });
          }
          walk(item.items, item.name);
        }
      }
    };
    walk(desktopItems);

    for (const bookmark of bookmarks) {
      const searchable = [
        bookmark.title,
        bookmark.url,
        bookmark.description,
        bookmark.category,
        ...(bookmark.path ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (searchable.includes(trimmedQuery)) {
        bookmarkMatches.push({ kind: 'bookmark', bookmark });
      }
    }
  }

  const hasQuickMatches = desktopMatches.length > 0 || bookmarkMatches.length > 0;

  const visibleDesktopMatches = desktopMatches.slice(0, 6);
  const visibleBookmarkMatches = bookmarkMatches.slice(0, 6);
  const quickMatches: Array<DesktopMatch | BookmarkMatch> = [
    ...visibleDesktopMatches,
    ...visibleBookmarkMatches,
  ];

  const addedBookmarkUrls = useMemo(() => {
    const urls = new Set<string>();
    const collect = (items: DesktopItem[]) => {
      for (const item of items) {
        if (item.type === 'site') urls.add(normalizeUrl(item.url));
        else if (item.type === 'folder') collect(item.items);
      }
    };
    collect(desktopItems);
    return urls;
  }, [desktopItems]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  useEffect(() => {
    if (!focused) setActiveIndex(-1);
  }, [focused]);

  useEffect(() => {
    if (activeIndex < 0) return;
    matchItemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const activateMatch = (match: DesktopMatch | BookmarkMatch) => {
    if (match.kind === 'folder') {
      onOpenFolder(match.id);
      setFocused(false);
      setQuery('');
      return;
    }
    const url = match.kind === 'site' ? match.site.url : match.bookmark.url;
    openUrl(normalizeUrl(url));
    setFocused(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!focused || quickMatches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % quickMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? quickMatches.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < quickMatches.length) {
      e.preventDefault();
      activateMatch(quickMatches[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setFocused(false);
      setActiveIndex(-1);
    }
  };

  useLayoutEffect(() => {
    if (!focused || !hasQuickMatches) return;

    const updatePosition = () => {
      const rect = searchBarRef.current?.getBoundingClientRect();
      if (!rect) return;
      setDropdownPosition({ top: rect.bottom + 8, left: rect.left, width: rect.width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [focused, hasQuickMatches]);

  const textColor = isLightSurface ? 'text-slate-900' : 'text-white';
  const subTextColor = isLightSurface ? 'text-slate-600' : 'text-white/75';
  const matchSectionHeaderClass = `px-4 py-2 text-[11px] font-medium border-b ${
    isLightSurface ? 'text-slate-500 border-slate-100' : 'text-slate-400 border-white/10'
  }`;
  const matchItemClass = (index: number) =>
    `w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors cursor-pointer ${
      isLightSurface ? 'hover:bg-slate-100' : 'hover:bg-white/10'
    } ${
      activeIndex === index ? (isLightSurface ? 'bg-slate-100' : 'bg-white/10') : ''
    }`;
  const shadowStyle = isLightSurface
    ? undefined
    : { textShadow: '0 2px 18px rgba(0, 0, 0, 0.35)' };

  if (!showClock && !showSearchBar) return null;

  return (
    <div ref={containerRef} className="w-full max-w-2xl mx-auto flex flex-col items-center">
      {showClock && (
        <div className="text-center mb-5 select-none" style={shadowStyle}>
          <div
            className={`font-mono-tabular text-6xl font-semibold tracking-tight leading-none ${textColor}`}
          >
            {hours}:{minutes}
          </div>
          <div className={`mt-2 text-sm font-medium tracking-wide ${subTextColor}`}>
            <span>
              {month}月{day}日
            </span>
            <span className="mx-2 opacity-60">·</span>
            <span>{weekday}</span>
          </div>
        </div>
      )}

      {showSearchBar && (
        <div ref={searchBarRef} className="relative z-30 w-full">
          <form
            onSubmit={handleSubmit}
            className={`relative z-40 flex items-center w-full h-12 rounded-2xl border backdrop-blur-xl transition-all duration-150 ${
              isLightSurface
                ? 'bg-white/80 border-slate-900/10 text-slate-900 shadow-lg shadow-slate-900/5 focus-within:bg-white/95 focus-within:border-blue-500/50'
                : 'bg-slate-900/55 border-white/15 text-white shadow-xl shadow-black/20 focus-within:bg-slate-900/75 focus-within:border-white/30'
            }`}
          >
            <Select
              value={searchEngine}
              onValueChange={(value) => onChangeSearchEngine(value as SearchEngineId)}
            >
              <SelectTrigger
                aria-label="选择搜索引擎"
                className={`h-12 w-auto min-w-[92px] shrink-0 rounded-none border-0 bg-transparent pl-4 pr-2 text-xs font-medium shadow-none focus:border-0 dark:bg-transparent ${
                  isLightSurface ? 'text-slate-700' : 'text-white/90'
                }`}
              >
                <SelectValue placeholder="搜索引擎" />
              </SelectTrigger>
              <SelectContent
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  inputRef.current?.focus();
                }}
                className={
                  isLightSurface
                    ? 'border-slate-200 bg-white/95 text-slate-800'
                    : 'border-white/15 bg-slate-900/95 text-slate-100'
                }
              >
                {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => (
                  <SelectItem key={engineId} value={engineId}>
                    {SEARCH_ENGINES[engineId].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div
              className={`w-px h-5 shrink-0 ${
                isLightSurface ? 'bg-slate-300/70' : 'bg-white/15'
              }`}
            />

            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setFocused(true)}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={SEARCH_ENGINES[searchEngine].placeholder}
              className={`flex-1 h-full bg-transparent px-3.5 text-sm outline-none ${
                isLightSurface
                  ? 'placeholder:text-slate-400 text-slate-900'
                  : 'placeholder:text-white/45 text-white'
              }`}
            />

            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className={`p-1.5 mr-1 rounded-lg transition-colors ${
                  isLightSurface
                    ? 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60'
                    : 'text-white/50 hover:text-white hover:bg-white/10'
                }`}
                aria-label="清空搜索"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <span
                className={`hidden sm:inline-block mr-2.5 text-[11px] font-mono-tabular px-1.5 py-0.5 rounded border ${
                  isLightSurface
                    ? 'border-slate-300/80 text-slate-400'
                    : 'border-white/15 text-white/40'
                }`}
              >
                /
              </span>
            )}

            <button
              type="submit"
              className={`mr-1.5 p-2 rounded-xl transition-colors shrink-0 ${
                isLightSurface
                  ? 'text-slate-600 hover:text-blue-600 hover:bg-slate-200/60'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
              aria-label="搜索"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Desktop & bookmarks quick matches dropdown */}
          {focused && hasQuickMatches && (
            <div
              style={{
                top: dropdownPosition.top,
                left: dropdownPosition.left,
                width: dropdownPosition.width,
              }}
              className={`fixed rounded-2xl border backdrop-blur-2xl shadow-2xl overflow-hidden z-[35] ${
                isLightSurface
                  ? 'bg-white/95 border-slate-200 text-slate-800'
                  : 'bg-slate-900/95 border-white/15 text-slate-100'
              }`}
            >
              <div className="max-h-80 overflow-y-auto desk-scroll py-1">
                {visibleDesktopMatches.length > 0 && (
                  <>
                    <div className={matchSectionHeaderClass}>桌面直达</div>
                    {visibleDesktopMatches.map((match, index) =>
                      match.kind === 'folder' ? (
                        <button
                          key={`match-folder-${match.id}`}
                          type="button"
                          ref={(el) => {
                            matchItemRefs.current[index] = el;
                          }}
                          onClick={() => {
                            onOpenFolder(match.id);
                            setFocused(false);
                            setQuery('');
                          }}
                          className={matchItemClass(index)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                isLightSurface
                                  ? 'bg-blue-50 text-blue-600'
                                  : 'bg-blue-500/20 text-blue-300'
                              }`}
                            >
                              <FolderOpen className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{match.name}</div>
                              <div className="text-xs opacity-60 tabular-nums">
                                文件夹 · {match.count} 项
                              </div>
                            </div>
                          </div>
                          <span className="text-xs opacity-60 shrink-0">打开文件夹</span>
                        </button>
                      ) : (
                        <button
                          key={`match-site-${match.site.id}`}
                          type="button"
                          ref={(el) => {
                            matchItemRefs.current[index] = el;
                          }}
                          onClick={() => {
                            openUrl(normalizeUrl(match.site.url));
                            setFocused(false);
                          }}
                          className={matchItemClass(index)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <SiteIcon
                              title={match.site.title}
                              url={match.site.url}
                              accentColor={match.site.accentColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{match.site.title}</div>
                              <div className="text-xs opacity-60 truncate">
                                {extractDomain(match.site.url)}
                                {match.folderName ? ` · 位于 ${match.folderName}` : ''}
                              </div>
                            </div>
                          </div>
                          <ArrowUpRight className="w-4 h-4 opacity-50 shrink-0" />
                        </button>
                      )
                    )}
                  </>
                )}

                {visibleBookmarkMatches.length > 0 && (
                  <>
                    <div
                      className={`${matchSectionHeaderClass} ${
                        visibleDesktopMatches.length > 0 ? 'border-t mt-1' : ''
                      }`}
                    >
                      收藏夹
                    </div>
                    {visibleBookmarkMatches.map(({ bookmark }, index) => {
                      const itemIndex = visibleDesktopMatches.length + index;
                      const added = addedBookmarkUrls.has(normalizeUrl(bookmark.url));
                      return (
                        <div
                          key={`match-bookmark-${bookmark.id}`}
                          ref={(el) => {
                            matchItemRefs.current[itemIndex] = el;
                          }}
                          onClick={() => {
                            openUrl(normalizeUrl(bookmark.url));
                            setFocused(false);
                          }}
                          className={matchItemClass(itemIndex)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <SiteIcon title={bookmark.title} url={bookmark.url} size="sm" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{bookmark.title}</div>
                              <div className="text-xs opacity-60 truncate">
                                {extractDomain(bookmark.url)}
                                {bookmark.category ? ` · ${bookmark.category}` : ''}
                              </div>
                            </div>
                          </div>
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={added ? '已添加到桌面' : '添加到桌面'}
                              title={added ? '已添加到桌面' : '添加到桌面'}
                              disabled={added}
                              onClick={() => onAddBookmarkToDesktop(bookmark, null)}
                              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                added
                                  ? 'text-green-600 dark:text-green-400 cursor-default'
                                  : isLightSurface
                                    ? 'text-slate-400 hover:bg-slate-200 hover:text-blue-600'
                                    : 'text-white/60 hover:bg-white/15 hover:text-white'
                              }`}
                            >
                              {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            </button>
                            <ArrowUpRight className="w-4 h-4 opacity-50 shrink-0" />
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
