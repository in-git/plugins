import React from 'react';
import { ExternalLink } from 'lucide-react';
import brandIcon from '../../../../assets/home.svg';

export const AboutTab: React.FC = () => (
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
);
