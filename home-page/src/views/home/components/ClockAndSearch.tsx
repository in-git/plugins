import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, FolderOpen, Search, X } from 'lucide-react';
import { SEARCH_ENGINES } from '../../../data/mockData';
import { BookmarkEntry, DesktopItem, SearchEngineId, WebSiteItem } from '../../../types';
import { extractDomain, looksLikeUrl, normalizeUrl } from '../../../utils/url';
import { SiteIcon } from '../../../components/SiteIcon';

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
}) => {
  const [now, setNow] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineMenuRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    const handleEngineMenuOutside = (e: MouseEvent) => {
      if (engineMenuRef.current && !engineMenuRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleEngineMenuOutside);
    return () => document.removeEventListener('mousedown', handleEngineMenuOutside);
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
  const matchItemClass = `w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors ${
    isLightSurface ? 'hover:bg-slate-100' : 'hover:bg-white/10'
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
            {/* Custom Search Engine Dropdown */}
            <div ref={engineMenuRef} className="relative shrink-0 flex items-center">
              <button
                type="button"
                aria-label="选择搜索引擎"
                aria-haspopup="listbox"
                aria-expanded={engineMenuOpen}
                onClick={() => setEngineMenuOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 h-12 pl-4 pr-3 text-xs font-medium outline-none rounded-l-2xl transition-colors ${
                  isLightSurface
                    ? 'text-slate-700 hover:text-slate-950'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <span>{SEARCH_ENGINES[searchEngine].name}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
                    engineMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {engineMenuOpen && (
                <div
                  role="listbox"
                  aria-label="搜索引擎"
                  className={`absolute left-2 top-14 z-40 w-40 overflow-hidden rounded-2xl border shadow-xl backdrop-blur-xl ${
                    isLightSurface
                      ? 'border-slate-200 bg-white/95 text-slate-800'
                      : 'border-white/15 bg-slate-900/95 text-slate-100'
                  }`}
                >
                  <div
                    className={`px-3.5 py-2 text-[11px] font-medium border-b ${
                      isLightSurface
                        ? 'text-slate-500 border-slate-100'
                        : 'text-slate-400 border-white/10'
                    }`}
                  >
                    搜索引擎
                  </div>
                  <div className="py-1">
                    {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => {
                      const active = engineId === searchEngine;
                      return (
                        <button
                          key={engineId}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            onChangeSearchEngine(engineId);
                            setEngineMenuOpen(false);
                            inputRef.current?.focus();
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors ${
                            isLightSurface ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                          }`}
                        >
                          <span className="font-medium">{SEARCH_ENGINES[engineId].name}</span>
                          {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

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
                {desktopMatches.length > 0 && (
                  <>
                    <div className={matchSectionHeaderClass}>桌面直达</div>
                    {desktopMatches.slice(0, 6).map((match) =>
                      match.kind === 'folder' ? (
                        <button
                          key={`match-folder-${match.id}`}
                          type="button"
                          onClick={() => {
                            onOpenFolder(match.id);
                            setFocused(false);
                            setQuery('');
                          }}
                          className={matchItemClass}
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
                          onClick={() => {
                            openUrl(normalizeUrl(match.site.url));
                            setFocused(false);
                          }}
                          className={matchItemClass}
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

                {bookmarkMatches.length > 0 && (
                  <>
                    <div
                      className={`${matchSectionHeaderClass} ${
                        desktopMatches.length > 0 ? 'border-t mt-1' : ''
                      }`}
                    >
                      收藏夹
                    </div>
                    {bookmarkMatches.slice(0, 6).map(({ bookmark }) => (
                      <button
                        key={`match-bookmark-${bookmark.id}`}
                        type="button"
                        onClick={() => {
                          openUrl(normalizeUrl(bookmark.url));
                          setFocused(false);
                        }}
                        className={matchItemClass}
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
                        <ArrowUpRight className="w-4 h-4 opacity-50 shrink-0" />
                      </button>
                    ))}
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
