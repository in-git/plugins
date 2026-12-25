import React, { useMemo, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Link2, Palette, Upload } from 'lucide-react';
import { AppModal } from '../../../components';
import { FONT_STACKS, ThemePreset, getWallpapersFromPresets } from '../../../data/themePresets';
import { AppSettings } from '../../../types';
import { preloadWallpaper } from '../../../utils/wallpaperLoader';

type WallpaperTab = 'themes' | 'gallery' | 'custom' | 'upload';

interface WallpaperModalProps {
  settings: AppSettings;
  themePresets: ThemePreset[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  settings,
  themePresets,
  onUpdateSettings,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<WallpaperTab>('themes');
  const [customUrlInput, setCustomUrlInput] = useState(settings.customWallpaperUrl);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wallpapers = useMemo(() => getWallpapersFromPresets(themePresets), [themePresets]);

  const handleApplyCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    onUpdateSettings({
      wallpaperId: 'custom',
      customWallpaperUrl: trimmed,
      wallpaperUrl: trimmed,
      backgroundType: 'image',
    });
  };

  const handleUploadWallpaper = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUrlInput('');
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
        setActiveTab(id);
        setUploadStatus('idle');
      }}
      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
        activeTab === id
          ? 'bg-[var(--app-accent)] text-white'
          : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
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
        <aside className="w-48 shrink-0 border-r border-slate-200/80 dark:border-[var(--app-dark-border)] p-3.5 bg-slate-100/80 dark:bg-black/30 space-y-1">
          {sidebarButton('themes', '主题配色', <Palette className="w-4 h-4" />)}
          {sidebarButton('gallery', '壁纸选择', <ImageIcon className="w-4 h-4" />)}
          {sidebarButton('custom', '自定义', <Link2 className="w-4 h-4" />)}
          {sidebarButton('upload', '上传文件', <Upload className="w-4 h-4" />)}
        </aside>
      }
      contentClassName="flex-1 overflow-y-auto desk-scroll p-6 space-y-5"
      dialogClassName="w-[min(92vw,150vh)] h-[min(82vh,62vw)] sm:max-w-none"
    >
      {activeTab === 'themes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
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
                  })
                }
                className={`group relative rounded-2xl overflow-hidden border text-left transition-all ${
                  active
                    ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]'
                    : 'border-slate-200 dark:border-[var(--app-dark-border)] hover:border-slate-400 dark:hover:border-[var(--app-dark-border-strong)]'
                }`}
              >
                <div className="aspect-video w-full relative overflow-hidden bg-slate-800">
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
                  <div className="absolute inset-0 bg-slate-950/45 flex items-center justify-center">
                    <span
                      className="text-base font-semibold text-white drop-shadow"
                      style={{ fontFamily: FONT_STACKS[preset.fontFamily] }}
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
                  <span className="text-xs font-medium truncate">{preset.name}</span>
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
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold">壁纸选择</h3>
            <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-1">
              选择一款喜欢的壁纸，立即应用到桌面。
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3.5">
            {wallpapers.map((wp) => {
              const active = settings.wallpaperId === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onMouseEnter={() => preloadWallpaper(wp.src)}
                  onFocus={() => preloadWallpaper(wp.src)}
                  onClick={() =>
                    onUpdateSettings({
                      wallpaperId: wp.id,
                      wallpaperUrl: wp.src,
                      backgroundType: wp.kind,
                    })
                  }
                  className={`group relative rounded-2xl overflow-hidden border text-left transition-all ${
                    active
                      ? 'border-blue-500 ring-2 ring-blue-500/35'
                      : 'border-slate-200 dark:border-[var(--app-dark-border)] hover:border-slate-400 dark:hover:border-[var(--app-dark-border-strong)]'
                  }`}
                >
                  <div className="aspect-video w-full relative overflow-hidden bg-slate-800">
                    {wp.kind === 'image' ? (
                      <img
                        src={wp.src}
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
                  <div className="px-3 py-2 bg-white/95 dark:bg-[var(--app-dark-surface-strong)]">
                    <div className="text-xs font-medium truncate">{wp.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[var(--app-dark-muted)] truncate">
                      {wp.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'custom' && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold">自定义壁纸</h3>
            <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-1">
              粘贴图片链接，使用网络图片作为桌面壁纸。
            </p>
          </div>
          <form
            onSubmit={handleApplyCustomUrl}
            className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] space-y-3"
          >
            <label className="block text-xs font-medium" htmlFor="wallpaper-url">
              图片链接
            </label>
            <div className="flex gap-2">
              <input
                id="wallpaper-url"
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="粘贴壁纸图片 URL（https://...）"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-white dark:bg-[var(--app-dark-surface-strong)] text-xs outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-4 h-10 rounded-xl text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                应用链接
              </button>
            </div>
          </form>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium" htmlFor="background-type">
                背景类型
              </label>
              <select
                id="background-type"
                value={settings.backgroundType}
                onChange={(e) =>
                  onUpdateSettings({
                    backgroundType: e.target.value as AppSettings['backgroundType'],
                  })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-white dark:bg-[var(--app-dark-surface-strong)] text-xs outline-none focus:border-[var(--app-accent)]"
              >
                <option value="image">图片</option>
                <option value="gradient">渐变</option>
                <option value="video">视频</option>
              </select>
            </div>
            {(
              [
                { id: 'video-cover-url', label: '视频封面', key: 'videoCoverUrl', value: settings.videoCoverUrl },
                { id: 'video-url', label: '视频 URL', key: 'videoUrl', value: settings.videoUrl },
                { id: 'font-url', label: '字体 URL', key: 'fontUrl', value: settings.fontUrl },
              ] as const
            ).map((field) => (
              <div key={field.id} className="space-y-1.5">
                <label className="block text-xs font-medium" htmlFor={field.id}>
                  {field.label}
                </label>
                <input
                  id={field.id}
                  type="url"
                  value={field.value}
                  onChange={(e) => onUpdateSettings({ [field.key]: e.target.value.trim() })}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-white dark:bg-[var(--app-dark-surface-strong)] text-xs outline-none focus:border-[var(--app-accent)]"
                />
              </div>
            ))}
          </div>
          {settings.wallpaperId === 'custom' && settings.customWallpaperUrl && (
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)]">
              <div className="text-xs font-medium mb-3">当前自定义壁纸</div>
              <img
                src={settings.customWallpaperUrl}
                alt="当前自定义壁纸"
                className="w-full aspect-video object-cover rounded-xl border border-slate-200/80 dark:border-[var(--app-dark-border)]"
              />
            </div>
          )}
        </div>
      )}

      {activeTab === 'upload' && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold">上传文件</h3>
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
            <div className="text-sm font-medium">点击选择图片，或将文件拖到此处</div>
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
        </div>
      )}
    </AppModal>
  );
};
