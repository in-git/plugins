import React from 'react';
import { Download, Info, LayoutGrid } from 'lucide-react';
import type { SettingsTab } from '../useHomePageController';

interface SettingsSidebarProps {
  activeTab: SettingsTab;
  onChangeTab: (tab: SettingsTab) => void;
}

const TABS: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { id: 'behavior', label: '桌面与搜索', icon: <LayoutGrid className="w-4 h-4 shrink-0" /> },
  { id: 'about', label: '关于', icon: <Info className="w-4 h-4 shrink-0" /> },
  { id: 'data', label: '备份与重置', icon: <Download className="w-4 h-4 shrink-0" /> },
];

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  activeTab,
  onChangeTab,
}) => (
  <aside className="w-48 shrink-0 border-r border-slate-200/80 dark:border-[var(--app-dark-border)] p-3.5 bg-slate-100/80 dark:bg-black/30 space-y-1">
    {TABS.map((tab) => (
      <button
        key={tab.id}
        type="button"
        onClick={() => onChangeTab(tab.id)}
        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
          activeTab === tab.id
            ? 'bg-blue-600 text-white'
            : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)]'
        }`}
      >
        {tab.icon}
        <span>{tab.label}</span>
      </button>
    ))}
  </aside>
);
