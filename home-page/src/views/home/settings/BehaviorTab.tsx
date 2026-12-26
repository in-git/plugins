import React from 'react';
import { GridDensity } from '../../../types';
import { FONT_SIZE_PRESETS, TILE_SIZE_PRESETS } from './constants';
import { SegmentedSwitch } from './SegmentedSwitch';
import { SettingsController } from './useSettingsController';

interface BehaviorTabProps {
  controller: SettingsController;
}

export const BehaviorTab: React.FC<BehaviorTabProps> = ({ controller }) => {
  const { settings, activeTileSize, onUpdateSettings } = controller;

  return (
    <div className="space-y-5">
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

      <div className="flex items-center justify-between py-2 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]">
        <div className="text-sm font-medium">字体大小</div>
        <SegmentedSwitch
          options={FONT_SIZE_PRESETS.map((size) => ({
            id: String(size),
            label: size === 12 ? '小' : size === 14 ? '中' : '大',
          }))}
          value={String(settings.fontSize)}
          onChange={(id) => onUpdateSettings({ fontSize: Number(id) })}
        />
      </div>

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
  );
};
