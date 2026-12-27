import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, FolderOpen, Plus, Search, X } from 'lucide-react';
import { SEARCH_ENGINES } from '../../../data/mockData';
import type { CloudBookmarksData } from '../../../services/syncHistoryApi';
import { BookmarkEntry, DesktopItem, SearchEngineId, WebSiteItem } from '../../../types';
import {
  extractDomain,
  getRootDomain,
  looksLikeUrl,
  matchesDomainQuery,
  normalizeUrl,
} from '../../../utils/url';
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
  searchSurface: string;
  isLightSurface: boolean;
  desktopItems: DesktopItem[];
  bookmarks: BookmarkEntry[];
  cloudBookmarks?: CloudBookmarksData | null;
  onChangeSearchEngine: (engine: SearchEngineId) => void;
  onOpenFolder: (folderId: string) => void;
  onAddBookmarkToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const isLightSearchSurface = (value: string): boolean => {
  const match = value.trim().match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!match) return false;
  const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return r * 0.299 + g * 0.587 + b * 0.114 > 160;
};

export const ClockAndSearch: React.FC<ClockAndSearchProps> = ({
  showClock,
  showSearchBar,
  searchEngine,
  openInNewTab,
  searchSurface,
  isLightSurface,
  desktopItems,
  bookmarks,
  cloudBookmarks,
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

  const searchableBookmarks = useMemo(() => {
    const merged = [...bookmarks];
    const seen = new Set(bookmarks.map((bm) => normalizeUrl(bm.url)));
    for (const bm of cloudBookmarks?.bookmarks ?? []) {
      const key = normalizeUrl(bm.url);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push({ ...bm, id: `cloud-${bm.id}` });
      }
    }
    return merged;
  }, [bookmarks, cloudBookmarks]);

  const trimmedQuery = query.trim().toLowerCase();
  const desktopMatches: DesktopMatch[] = [];
  const bookmarkMatches: BookmarkMatch[] = [];

  if (trimmedQuery) {
    const desktopSites: Array<{ site: WebSiteItem; folderName?: string }> = [];
    const walk = (items: DesktopItem[], parentFolderName?: string) => {
      for (const item of items) {
        if (item.type === 'site') {
          desktopSites.push({ site: item, folderName: parentFolderName });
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

    const matchedDomains = new Set(
      [...desktopSites.map(({ site }) => site.url), ...searchableBookmarks.map((bm) => bm.url)]
        .filter((url) => matchesDomainQuery(url, trimmedQuery))
        .map((url) => getRootDomain(url))
    );

    for (const { site, folderName } of desktopSites) {
      if (
        matchedDomains.has(getRootDomain(site.url)) ||
        site.title.toLowerCase().includes(trimmedQuery) ||
        site.url.toLowerCase().includes(trimmedQuery)
      ) {
        desktopMatches.push({ kind: 'site', site, folderName });
      }
    }

    for (const bookmark of searchableBookmarks) {
      const searchable = [
        bookmark.title,
        bookmark.url,
        bookmark.description,
        bookmark.category,
        ...(bookmark.path ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (
        matchedDomains.has(getRootDomain(bookmark.url)) ||
        searchable.includes(trimmedQuery)
      ) {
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

  const matchSectionHeaderClass = `px-4 py-2 text-xs  border-b ${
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
  const searchLight = isLightSearchSurface(searchSurface);
  const searchTextColor = searchLight ? '#0f172a' : '#f8fafc';
  const searchBoxStyle = {
    backgroundColor: `color-mix(in srgb, ${searchSurface} 45%, transparent)`,
    color: searchTextColor,
  };

  if (!showClock && !showSearchBar) return null;

  return (
    <div ref={containerRef} className="w-full max-w-2xl mx-auto flex flex-col items-center">
      {showClock && (
        <div
          className="text-center mb-5 select-none"
          style={{ ...shadowStyle, color: 'var(--app-surface-text)' }}
        >
          <div className="font-mono-tabular text-6xl  tracking-tight leading-none">
            {hours}:{minutes}
          </div>
          <div className="mt-2 text-sm  tracking-wide opacity-75">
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
            style={searchBoxStyle}
            className={`relative z-40 flex items-center w-full h-12 rounded-2xl border backdrop-blur-lg transition-all duration-150 ${
              searchLight
                ? 'border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_4px_16px_rgba(15,23,42,0.10)]'
                : 'border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_16px_rgba(0,0,0,0.20)]'
            }`}
          >
            <Select
              value={searchEngine}
              onValueChange={(value) => onChangeSearchEngine(value as SearchEngineId)}
            >
              <SelectTrigger
                aria-label="选择搜索引擎"
                style={{ color: searchTextColor }}
                className="h-12 w-auto min-w-[92px] shrink-0 rounded-none border-0 bg-transparent pl-4 pr-2 text-xs  opacity-90 shadow-none focus:border-0 dark:bg-transparent"
              >
                <SelectValue placeholder="搜索引擎" />
              </SelectTrigger>
              <SelectContent
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  inputRef.current?.focus();
                }}
                style={{
                  backgroundColor: `color-mix(in srgb, ${searchSurface} 45%, transparent)`,
                  color: searchLight ? '#000000' : '#ffffff',
                  borderColor: searchLight ? 'rgba(0, 0, 0, 0.15)' : 'rgba(255, 255, 255, 0.25)',
                }}
              >
                {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => (
                  <SelectItem
                    key={engineId}
                    value={engineId}
                    style={{ color: searchLight ? '#000000' : '#ffffff' }}
                    className={
                      searchLight
                        ? 'focus:bg-black/10 focus:text-black dark:focus:bg-black/10 dark:focus:text-black'
                        : 'focus:bg-white/15 focus:text-white dark:focus:bg-white/15 dark:focus:text-white'
                    }
                  >
                    {SEARCH_ENGINES[engineId].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div
              className={`w-px h-5 shrink-0 ${
                searchLight ? 'bg-slate-300/70' : 'bg-white/15'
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
              style={{ color: searchTextColor }}
              className={`flex-1 h-full bg-transparent px-3.5 text-sm outline-none ${
                searchLight ? 'placeholder:text-slate-500' : 'placeholder:text-white/70'
              }`}
            />

            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                style={{ color: searchTextColor }}
                className={`p-1.5 mr-1 rounded-lg opacity-50 transition-colors hover:opacity-100 ${
                  searchLight ? 'hover:bg-slate-200/60' : 'hover:bg-white/10'
                }`}
                aria-label="清空搜索"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <span
                style={{ color: searchTextColor }}
                className={`hidden sm:inline-block mr-2.5 text-xs font-mono-tabular px-1.5 py-0.5 rounded border opacity-40 ${
                  searchLight ? 'border-slate-300/80' : 'border-white/15'
                }`}
              >
                /
              </span>
            )}

            <button
              type="submit"
              style={{ color: searchTextColor }}
              className={`mr-1.5 p-2 rounded-xl opacity-80 transition-colors shrink-0 hover:opacity-100 hover:text-blue-600 ${
                searchLight ? 'hover:bg-slate-200/60' : 'hover:bg-white/10'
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
                              <div className="text-sm  truncate">{match.name}</div>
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
                              <div className="text-sm  truncate">{match.site.title}</div>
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
                              <div className="text-sm  truncate">{bookmark.title}</div>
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
