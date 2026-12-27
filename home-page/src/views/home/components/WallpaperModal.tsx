import React, { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Palette, Upload } from 'lucide-react';
import { AppModal } from '../../../components';
import { APP_MODAL_SIDEBAR_CLASS } from '../../../components/AppModal';
import { FONT_SIZE_ADJUST, FONT_STACKS, ThemePreset } from '../../../data/themePresets';
import { fetchRemoteWallpapers, getCachedDefaultWallpapers } from '../../../services/themeApi';
import { AppSettings, WallpaperOption } from '../../../types';
import { resolveCachedWallpaperUrl, useCachedImageUrl } from '../../../utils/wallpaperCache';
import { preloadWallpaper } from '../../../utils/wallpaperLoader';
import { createWallpaperPlaceholderBackground } from '../../../utils/wallpaperPlaceholder';

type WallpaperTab = 'themes' | 'gallery' | 'upload';

interface WallpaperModalProps {
  settings: AppSettings;
  themePresets: ThemePreset[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

interface GalleryWallpaperCardProps {
  wallpaper: WallpaperOption;
  active: boolean;
  placeholderBackground: string;
  onSelect: () => void;
}

const GalleryWallpaperCard: React.FC<GalleryWallpaperCardProps> = ({
  wallpaper: wp,
  active,
  placeholderBackground,
  onSelect,
}) => {
  const previewSrc = useCachedImageUrl(wp.thumbSrc || wp.src);
  return (
    <button
      type="button"
      onMouseEnter={() => void resolveCachedWallpaperUrl(wp.src)}
      onFocus={() => void resolveCachedWallpaperUrl(wp.src)}
      onClick={onSelect}
      className={`group relative rounded-2xl overflow-hidden border text-left transition-all ${
        active
          ? 'border-blue-500 ring-2 ring-blue-500/35'
          : 'border-slate-200 dark:border-[var(--app-dark-border)] hover:border-slate-400 dark:hover:border-[var(--app-dark-border-strong)]'
      }`}
    >
      <div
        className="aspect-video w-full relative overflow-hidden bg-slate-800"
        style={{ background: placeholderBackground }}
      >
        {wp.kind === 'image' ? (
          <img
            src={previewSrc}
            alt={wp.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full" style={{ background: wp.src }} />
        )}
        {active && (
          <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
            <Check className="w-3 h-3" />
          </div>
        )}
      </div>
    </button>
  );
};

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  settings,
  themePresets,
  onUpdateSettings,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<WallpaperTab>('themes');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cachedWallpapers] = useState(() => getCachedDefaultWallpapers());
  const [wallpapers, setWallpapers] = useState<WallpaperOption[]>(
    () => cachedWallpapers?.items ?? []
  );
  const [page, setPage] = useState(cachedWallpapers?.page ?? 1);
  const [pageCount, setPageCount] = useState(cachedWallpapers?.pageCount ?? 1);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const loadingMoreRef = useRef(false);
  const loadMoreAbortRef = useRef<AbortController | null>(null);

  const hasMore = page < pageCount;

  useEffect(() => {
    if (activeTab !== 'gallery') return;
    const cached = getCachedDefaultWallpapers();
    if (cached?.fresh) {
      setWallpapers(cached.items);
      setPage(cached.page);
      setPageCount(cached.pageCount);
      setLoadMoreError(false);
      return;
    }
    const controller = new AbortController();
    setGalleryLoading(!cached);
    setLoadMoreError(false);
    fetchRemoteWallpapers(1, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setWallpapers(result.items);
        setPage(result.page);
        setPageCount(result.pageCount);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setGalleryLoading(false);
      });
    return () => controller.abort();
  }, [activeTab]);

  useEffect(() => () => loadMoreAbortRef.current?.abort(), []);

  const loadMore = async () => {
    if (loadingMoreRef.current || galleryLoading || !hasMore) return;
    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const result = await fetchRemoteWallpapers(page + 1, controller.signal);
      if (controller.signal.aborted) return;
      setWallpapers((prev) => {
        const ids = new Set(prev.map((item) => item.id));
        return [...prev, ...result.items.filter((item) => !ids.has(item.id))];
      });
      setPage(result.page);
      setPageCount(result.pageCount);
    } catch {
      if (!controller.signal.aborted) setLoadMoreError(true);
    } finally {
      if (!controller.signal.aborted) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  };

  const handleGalleryScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (activeTab !== 'gallery') return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 120) return;
    void loadMore();
  };

  const handleUploadWallpaper = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({
          wallpaperId: 'custom',
          customWallpaperUrl: reader.result,
          wallpaperUrl: reader.result,
          backgroundType: 'image',
        });
        setUploadStatus('success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleUploadWallpaper(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleUploadWallpaper(e.dataTransfer.files?.[0]);
  };

  const sidebarButton = (
    id: WallpaperTab,
    label: string,
    icon: React.ReactNode
  ) => (
    <button
      type="button"
      onClick={() => {
        loadMoreAbortRef.current?.abort();
        loadingMoreRef.current = false;
        setLoadingMore(false);
        setActiveTab(id);
        setUploadStatus('idle');
      }}
      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs  transition-colors ${
        activeTab === id
          ? 'bg-[var(--app-accent)] text-white'
          : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span>{label}</span>
    </button>
  );

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title="壁纸设置"
      icon={<ImageIcon className="w-4 h-4" />}
      sidebar={
        <aside className={APP_MODAL_SIDEBAR_CLASS}>
          {sidebarButton('themes', '主题配色', <Palette className="w-4 h-4" />)}
          {sidebarButton('gallery', '壁纸选择', <ImageIcon className="w-4 h-4" />)}
          {sidebarButton('upload', '自定义', <Upload className="w-4 h-4" />)}
        </aside>
      }
      contentClassName="flex-1 overflow-y-auto desk-scroll p-6 space-y-5"
      onContentScroll={handleGalleryScroll}
      dialogClassName="w-[min(92vw,150vh)] h-[min(82vh,62vw)] sm:max-w-none"
    >
      {activeTab === 'themes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-5 gap-3.5">
          {themePresets.map((preset) => {
            const active = settings.themePresetId === preset.id;
            const previewUrl = preset.wallpaperUrl;
            return (
              <button
                key={preset.id}
                type="button"
                onMouseEnter={() => preloadWallpaper(preset.wallpaperUrl)}
                onFocus={() => preloadWallpaper(preset.wallpaperUrl)}
                onClick={() =>
                  onUpdateSettings({
                    themePresetId: preset.id,
                    wallpaperId: preset.wallpaperId,
                    wallpaperUrl: preset.wallpaperUrl,
                    backgroundType: preset.backgroundType,
                    videoCoverUrl: preset.videoCoverUrl,
                    videoUrl: preset.videoUrl,
                    accentColor: preset.accentColor,
                    secondaryColor: preset.secondaryColor,
                    fontFamily: preset.fontFamily,
                    fontUrl: preset.fontUrl,
                    searchSurface: preset.searchSurface,
                    screenBarSurface: preset.screenBarSurface,
                    surfaceMode: preset.surfaceMode,
                    surfaceTextColor: preset.surfaceTextColor,
                  })
                }
                className={`group relative rounded-2xl overflow-hidden border text-left transition-all ${
                  active
                    ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]'
                    : 'border-slate-200 dark:border-[var(--app-dark-border)] hover:border-slate-400 dark:hover:border-[var(--app-dark-border-strong)]'
                }`}
              >
                <div
                  className="aspect-video w-full relative overflow-hidden bg-slate-800"
                  style={{
                    background: createWallpaperPlaceholderBackground({
                      seed: preset.id,
                      accentColor: preset.accentColor,
                      secondaryColor: preset.secondaryColor,
                      surfaceMode: preset.surfaceMode,
                    }),
                  }}
                >
                  {preset.backgroundType === 'gradient' ? (
                    <div className="w-full h-full" style={{ background: previewUrl }} />
                  ) : (
                    <img
                      src={preset.videoCoverUrl || previewUrl}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div
                    className={`absolute inset-0 bg-slate-950/45 flex items-center justify-center transition-opacity duration-300 ${
                      active
                        ? 'opacity-0'
                        : 'group-hover:opacity-0 group-focus-visible:opacity-0'
                    }`}
                  >
                    <span
                      className="text-base  text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]"
                      style={{
                        fontFamily: FONT_STACKS[preset.fontFamily],
                        fontSizeAdjust: FONT_SIZE_ADJUST[preset.fontFamily],
                      }}
                    >
                      Aa {preset.name}
                    </span>
                  </div>
                  {active && (
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--app-accent)] text-white flex items-center justify-center shadow">
                      <Check className="w-3 h-3" />
                    </div>
                  )}
                </div>
                <div className="px-3 py-2 bg-white/95 dark:bg-[var(--app-dark-surface-strong)] flex items-center justify-between gap-2">
                  <span className="text-xs  truncate">{preset.name}</span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ background: preset.accentColor }}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ background: preset.secondaryColor }}
                    />
                  </span>
                </div>
              </button>
            );
          })}
          </div>
        </div>
      )}

      {activeTab === 'gallery' && (
        <div>
          {galleryLoading ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
              加载中...
            </div>
          ) : wallpapers.length ? (
            <>
              <div className="grid grid-cols-5 gap-3.5">
                {wallpapers.map((wp) => (
                  <GalleryWallpaperCard
                    key={wp.id}
                    wallpaper={wp}
                    active={settings.wallpaperId === wp.id}
                    placeholderBackground={createWallpaperPlaceholderBackground({
                      seed: wp.id,
                      accentColor: settings.accentColor,
                      secondaryColor: settings.secondaryColor,
                      surfaceMode: settings.surfaceMode,
                    })}
                    onSelect={() =>
                      onUpdateSettings({
                        wallpaperId: wp.id,
                        wallpaperUrl: wp.src,
                        backgroundType: wp.kind,
                      })
                    }
                  />
                ))}
              </div>
              {hasMore && (
                <div className="py-4 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadMore()}
                    className="px-4 py-2 rounded-xl text-xs  border border-slate-200 dark:border-[var(--app-dark-border)] text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] disabled:opacity-60 transition-colors"
                  >
                    {loadingMore ? '加载中...' : loadMoreError ? '加载失败，点击重试' : '加载更多'}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
              暂无壁纸
            </div>
          )}
        </div>
      )}

      {activeTab === 'upload' && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm ">自定义</h3>
            <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-1">
              从本地选择一张图片，上传后立即应用为桌面壁纸。
            </p>
          </div>
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-14 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/10'
                : 'border-slate-300 dark:border-[var(--app-dark-border)] bg-slate-50/60 dark:bg-[var(--app-dark-surface-soft)] hover:border-blue-400 dark:hover:border-blue-500/60'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[var(--app-dark-surface-strong)] shadow-sm flex items-center justify-center">
              <Upload className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-sm ">点击选择图片，或将文件拖到此处</div>
            <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
              支持 PNG、JPG、WebP 等常见图片格式
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          {uploadStatus === 'success' && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400">图片已上传并应用为壁纸</div>
          )}
          <div className="space-y-4 pt-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className=" ">桌面亮度</span>
                <span className="font-mono-tabular text-slate-500 dark:text-[var(--app-dark-muted)]">
                  {Math.min(settings.wallpaperBrightness, 100)}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                step={1}
                value={Math.min(settings.wallpaperBrightness, 100)}
                onChange={(e) =>
                  onUpdateSettings({ wallpaperBrightness: Number(e.target.value) })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className=" ">灰度</span>
                <span className="font-mono-tabular text-slate-500 dark:text-[var(--app-dark-muted)]">
                  {settings.wallpaperGrayscale}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.wallpaperGrayscale}
                onChange={(e) =>
                  onUpdateSettings({ wallpaperGrayscale: Number(e.target.value) })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}
    </AppModal>
  );
};
