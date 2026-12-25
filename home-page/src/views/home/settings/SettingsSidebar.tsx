import React from 'react';
import { Download, Info, LayoutGrid } from 'lucide-react';
import { APP_MODAL_SIDEBAR_CLASS } from '../../../components/AppModal';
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
  <aside className={APP_MODAL_SIDEBAR_CLASS}>
    {TABS.map((tab) => (
      <button
        key={tab.id}
        type="button"
        onClick={() => onChangeTab(tab.id)}
        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
          activeTab === tab.id
            ? 'bg-blue-600 text-white'
            : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        {tab.icon}
        <span>{tab.label}</span>
      </button>
    ))}
  </aside>
);
