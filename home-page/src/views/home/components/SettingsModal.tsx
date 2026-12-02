import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  RotateCcw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { AppModal } from '../../../components';
import { BUILT_IN_WALLPAPERS, SEARCH_ENGINES } from '../../../data/mockData';
import { AppSettings, GridDensity, SearchEngineId } from '../../../types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import brandIcon from '../../../../assets/home.svg';

interface SettingsModalProps {
  settings: AppSettings;
  initialTab?: 'wallpaper' | 'behavior' | 'about' | 'data';
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportData: () => void;
  onImportData: (jsonText: string) => boolean;
  onResetAll: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  initialTab = 'wallpaper',
  onUpdateSettings,
  onExportData,
  onImportData,
  onResetAll,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'wallpaper' | 'behavior' | 'about' | 'data'>(initialTab);
  const [customUrlInput, setCustomUrlInput] = useState(settings.customWallpaperUrl);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileWallpaperInputRef = useRef<HTMLInputElement>(null);
  const fileImportInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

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

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = onImportData(reader.result);
        setImportStatus(ok ? 'success' : 'error');
        window.setTimeout(() => setImportStatus('idle'), 2600);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title="主页设置"
      description="壁纸切换、桌面布局密度与浏览器交互偏好"
      icon={<SlidersHorizontal className="w-4 h-4" />}
      sidebar={
        <aside className="w-48 shrink-0 border-r border-slate-200/80 dark:border-[var(--app-dark-border)] p-3.5 bg-slate-100/80 dark:bg-black/30 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('wallpaper')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeTab === 'wallpaper'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
            }`}
          >
            <ImageIcon className="w-4 h-4 shrink-0" />
            <span>壁纸与外观</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('behavior')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeTab === 'behavior'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span>桌面与搜索</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeTab === 'about'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
            }`}
          >
            <Info className="w-4 h-4 shrink-0" />
            <span>关于</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('data')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
              activeTab === 'data'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>备份与重置</span>
          </button>
        </aside>
      }
      contentClassName="flex-1 overflow-y-auto desk-scroll p-6 space-y-6"
      dialogClassName="sm:max-w-[896px] h-[640px]"
    >
            {activeTab === 'wallpaper' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold mb-1">预设壁纸</h3>
                  <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mb-3.5">
                    点击即可实时切换桌面背景
                  </p>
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
                      ref={fileWallpaperInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadWallpaper}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileWallpaperInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-medium border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>本地上传</span>
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200/70 dark:border-[var(--app-dark-border)] space-y-4">
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-medium">背景模糊度</span>
                        <span className="font-mono-tabular text-slate-500 dark:text-[var(--app-dark-muted)]">
                          {settings.wallpaperBlur} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={settings.wallpaperBlur}
                        onChange={(e) =>
                          onUpdateSettings({ wallpaperBlur: Number(e.target.value) })
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-medium">暗角遮罩浓度</span>
                        <span className="font-mono-tabular text-slate-500 dark:text-[var(--app-dark-muted)]">
                          {settings.wallpaperDim}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={65}
                        step={1}
                        value={settings.wallpaperDim}
                        onChange={(e) =>
                          onUpdateSettings({ wallpaperDim: Number(e.target.value) })
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <div className="text-xs font-medium">组件文字与磨砂色调</div>
                      <div className="text-[11px] text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                        自动模式会根据所选壁纸明暗自适应文字对比度
                      </div>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
                      {(
                        [
                          { id: 'auto', label: '自动' },
                          { id: 'dark', label: '深色' },
                          { id: 'light', label: '浅色' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ surfaceTheme: opt.id })}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                            settings.surfaceTheme === opt.id
                              ? 'bg-white dark:bg-[var(--app-dark-surface-strong)] text-slate-900 dark:text-[var(--app-dark-text)] shadow-sm'
                              : 'text-slate-500 dark:text-[var(--app-dark-muted)] hover:text-slate-900 dark:hover:text-[var(--app-dark-text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'behavior' && (
              <div className="space-y-5">
                {/* Grid Density */}
                <div className="flex items-center justify-between py-2">
                  <div>
                    <div className="text-sm font-medium">桌面图标排列密度</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      调整桌面网格列数与图标间距
                    </div>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
                    {(
                      [
                        { id: 'compact', label: '紧凑' },
                        { id: 'comfortable', label: '舒适' },
                        { id: 'spacious', label: '宽松' },
                      ] as Array<{ id: GridDensity; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ gridDensity: opt.id })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          settings.gridDensity === opt.id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-[var(--app-dark-text)] shadow-sm'
                            : 'text-slate-500 dark:text-[var(--app-dark-muted)] hover:text-slate-900 dark:hover:text-[var(--app-dark-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Engine */}
                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div>
                    <div className="text-sm font-medium">默认搜索引擎</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      输入非网址关键词时调用该引擎搜索
                    </div>
                  </div>
                  <Select
                    value={settings.searchEngine}
                    onValueChange={(value) =>
                      onUpdateSettings({ searchEngine: value as SearchEngineId })
                    }
                  >
                    <SelectTrigger className="h-8 w-32 text-xs">
                      <SelectValue placeholder="选择搜索引擎" />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((id) => (
                        <SelectItem key={id} value={id}>
                          {SEARCH_ENGINES[id].name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Toggle Switches */}
                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div>
                    <div className="text-sm font-medium">显示时间与日期</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      在桌面顶部显示极简数字时钟
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showClock}
                    onClick={() => onUpdateSettings({ showClock: !settings.showClock })}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      settings.showClock ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        settings.showClock ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div>
                    <div className="text-sm font-medium">显示搜索栏</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      支持快捷搜索网页与按 / 键聚焦检索桌面图标
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showSearchBar}
                    onClick={() => onUpdateSettings({ showSearchBar: !settings.showSearchBar })}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      settings.showSearchBar ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        settings.showSearchBar ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div>
                    <div className="text-sm font-medium">在新标签页打开网页</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      关闭后将在当前标签页直接跳转
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.openInNewTab}
                    onClick={() => onUpdateSettings({ openInNewTab: !settings.openInNewTab })}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      settings.openInNewTab ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        settings.openInNewTab ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'about' && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] space-y-2">
                  <div className="flex items-center gap-2">
                    <img src={brandIcon} alt="文龙办公主页 Logo" className="w-6 h-6" />
                    <div className="text-sm font-medium">文龙办公主页</div>
                  </div>
                  <p className="text-xs leading-5 text-slate-500 dark:text-[var(--app-dark-muted)]">
                    简洁高效的 Edge 新标签页，支持桌面文件夹、收藏夹与壁纸管理。
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">联系作者</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      吴文龙 · B站主页
                    </div>
                  </div>
                  <a
                    href="https://space.bilibili.com/3706965849016893"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>访问 B站</span>
                  </a>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">导出桌面配置与收藏</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      下载包含桌面网页、文件夹、壁纸和偏好的 JSON 备份文件
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onExportData}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>导出 JSON</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">导入历史配置</div>
                    <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                      从导出的 JSON 备份恢复桌面布局与设置
                    </div>
                    {importStatus === 'success' && (
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                        配置导入成功
                      </div>
                    )}
                    {importStatus === 'error' && (
                      <div className="text-xs text-red-600 dark:text-red-400 mt-1">
                        文件格式无效，请检查后重试
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileImportInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileImportInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>选择文件</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-red-700 dark:text-red-400">
                      恢复默认桌面与设置
                    </div>
                    <div className="text-xs text-red-600/80 dark:text-red-400/75 mt-0.5">
                      将清除本地自定义图标、文件夹和壁纸偏好，恢复为初始示例数据
                    </div>
                  </div>
                  {confirmReset ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-[var(--app-dark-surface-soft)]"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetAll();
                          setConfirmReset(false);
                        }}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700"
                      >
                        确认重置
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/30 hover:bg-red-500/10 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>恢复默认</span>
                    </button>
                  )}
                </div>
              </div>
            )}
    </AppModal>
  );
};
