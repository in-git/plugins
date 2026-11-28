import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Image as ImageIcon, Upload, X } from 'lucide-react';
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

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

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
        className="w-full max-w-3xl max-h-[82vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">切换壁纸</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                选择喜欢的桌面背景，切换会立即生效
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
            aria-label="关闭壁纸选择"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-2 sm:grid-cols-3 gap-4 overflow-y-auto desk-scroll">
          {BUILT_IN_WALLPAPERS.map((wp) => {
            const active = wp.id === settings.wallpaperId;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onUpdateSettings({ wallpaperId: wp.id })}
                className={`group relative rounded-2xl overflow-hidden border text-left transition-all ${
                  active
                    ? 'border-blue-500 ring-2 ring-blue-500/35'
                    : 'border-slate-200 dark:border-white/15 hover:border-slate-400 dark:hover:border-white/30'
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
                <div className="px-3 py-2 bg-white/95 dark:bg-slate-900/95">
                  <div className="text-xs font-medium truncate">{wp.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {wp.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-6 pb-6 pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <form onSubmit={handleApplyCustomUrl} className="flex-1 flex gap-2">
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => setCustomUrlInput(e.target.value)}
                placeholder="粘贴壁纸图片 URL（https://...）"
                className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs outline-none focus:border-blue-500"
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
              className="flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-medium border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>本地上传</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium">背景模糊度</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  {settings.wallpaperBlur} px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={settings.wallpaperBlur}
                onChange={(e) => onUpdateSettings({ wallpaperBlur: Number(e.target.value) })}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium">暗角遮罩浓度</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                  {settings.wallpaperDim}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={65}
                step={1}
                value={settings.wallpaperDim}
                onChange={(e) => onUpdateSettings({ wallpaperDim: Number(e.target.value) })}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
