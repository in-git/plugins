import React from 'react';
import { SECTIONS } from '../data/landingData';

interface SideDotNavProps {
  activeSection: number;
  onNavigate: (index: number) => void;
}

export function SideDotNav({ activeSection, onNavigate }: SideDotNavProps) {
  return (
    <nav
      aria-label="页面分段导航"
      className="hidden lg:flex fixed right-6 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-3.5"
    >
      {SECTIONS.map((section, index) => {
        const isActive = activeSection === index;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onNavigate(index)}
            aria-label={`跳转到${section.label}`}
            aria-current={isActive ? 'step' : undefined}
            className="group flex items-center gap-3 py-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#165DFF]"
          >
            <span
              className={`text-xs font-medium transition-opacity duration-150 pointer-events-none whitespace-nowrap ${
                isActive
                  ? 'opacity-100 text-slate-900 dark:text-white'
                  : 'opacity-0 group-hover:opacity-100 text-slate-500 dark:text-slate-400'
              }`}
            >
              {section.label}
            </span>
            <span
              className={`block rounded-full transition-all duration-200 ${
                isActive
                  ? 'w-2.5 h-2.5 bg-[#165DFF] ring-4 ring-[#165DFF]/25'
                  : 'w-2 h-2 bg-slate-300 group-hover:bg-slate-500 dark:bg-white/25 dark:group-hover:bg-white/60'
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
