import React, { useRef, useState } from 'react';
import { Check, Image as ImageIcon, Upload } from 'lucide-react';
import { AppModal } from '../../../components';
import { BUILT_IN_WALLPAPERS } from '../../../data/mockData';
import { AppSettings } from '../../../types';

interface WallpaperModalProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [customUrlInput, setCustomUrlInput] = useState(settings.customWallpaperUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleApplyCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    onUpdateSettings({ wallpaperId: 'custom', customWallpaperUrl: trimmed });
  };

  const handleUploadWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUrlInput('');
        onUpdateSettings({ wallpaperId: 'custom', customWallpaperUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title="选择壁纸"
      icon={<ImageIcon className="w-4 h-4" />}
      dialogClassName="sm:max-w-[760px]"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-3.5">
          {BUILT_IN_WALLPAPERS.map((wp) => {
            const active = settings.wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onUpdateSettings({ wallpaperId: wp.id })}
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

        <div className="pt-4 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
          <h3 className="text-sm font-semibold mb-2">自定义壁纸</h3>
          <div className="flex items-center gap-2.5">
            <form onSubmit={handleApplyCustomUrl} className="flex-1 flex gap-2">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="粘贴壁纸图片 URL（https://...）"
                className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] text-xs outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="px-3.5 h-9 rounded-xl text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                应用链接
              </button>
            </form>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadWallpaper}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-medium border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>本地上传</span>
            </button>
          </div>
        </div>
      </div>
    </AppModal>
  );
};
