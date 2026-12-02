import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Info,
  LayoutGrid,
  RotateCcw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { AppModal } from '../../../components';
import { AppSettings, GridDensity } from '../../../types';
import brandIcon from '../../../../assets/home.svg';

interface SegmentedOption {
  id: string;
  label: string;
}

const SegmentedSwitch: React.FC<{
  options: SegmentedOption[];
  value: string;
  onChange: (id: string) => void;
}> = ({ options, value, onChange }) => (
  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
    {options.map((opt) => (
      <button
        key={opt.id}
        type="button"
        onClick={() => onChange(opt.id)}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
          value === opt.id
            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-[var(--app-dark-text)] shadow-sm'
            : 'text-slate-500 dark:text-[var(--app-dark-muted)] hover:text-slate-900 dark:hover:text-[var(--app-dark-text)]'
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

const TILE_SIZE_PRESETS = [56, 72, 84] as const;

interface SettingsModalProps {
  settings: AppSettings;
  initialTab?: 'behavior' | 'about' | 'data';
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportData: () => void;
  onImportData: (jsonText: string) => boolean;
  onResetAll: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  initialTab = 'behavior',
  onUpdateSettings,
  onExportData,
  onImportData,
  onResetAll,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'behavior' | 'about' | 'data'>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileImportInputRef = useRef<HTMLInputElement>(null);

  const activeTileSize = TILE_SIZE_PRESETS.reduce<number>(
    (closest, size) =>
      Math.abs(size - settings.tileSize) < Math.abs(closest - settings.tileSize) ? size : closest,
    72
  );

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
      title="设置"
      icon={<SlidersHorizontal className="w-4 h-4" />}
      sidebar={
        <aside className="w-48 shrink-0 border-r border-slate-200/80 dark:border-[var(--app-dark-border)] p-3.5 bg-slate-100/80 dark:bg-black/30 space-y-1">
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
      dialogClassName="w-[min(90vw,86.8vh)] h-[min(62vh,64.3vw)] sm:max-w-none"
    >
            {activeTab === 'behavior' && (
              <div className="space-y-5">
                {/* Grid Density */}
                <div className="flex items-center justify-between py-2">
                  <div className="text-sm font-medium">图标密度</div>
                  <SegmentedSwitch
                    options={[
                      { id: 'compact', label: '紧凑' },
                      { id: 'comfortable', label: '舒适' },
                      { id: 'spacious', label: '宽松' },
                    ]}
                    value={settings.gridDensity}
                    onChange={(id) => onUpdateSettings({ gridDensity: id as GridDensity })}
                  />
                </div>

                {/* Tile Size */}
                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div className="text-sm font-medium">图标大小</div>
                  <SegmentedSwitch
                    options={TILE_SIZE_PRESETS.map((size) => ({
                      id: String(size),
                      label: size === 56 ? '小' : size === 72 ? '中' : '大',
                    }))}
                    value={String(activeTileSize)}
                    onChange={(id) => onUpdateSettings({ tileSize: Number(id) })}
                  />
                </div>

                {/* Toggle Switches */}
                <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
                  <div className="text-sm font-medium">显示时钟</div>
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
                  <div className="text-sm font-medium">显示搜索栏</div>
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
                  <div className="text-sm font-medium">新标签页打开</div>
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
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
                  <div className="text-sm font-medium">联系作者</div>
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
                  <div className="text-sm font-medium">导出配置</div>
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
                    <div className="text-sm font-medium">导入配置</div>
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
                  <div className="text-sm font-medium text-red-700 dark:text-red-400">
                    恢复默认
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
