import React from 'react';
import { SegmentedOption } from './types';

interface SegmentedSwitchProps {
  options: SegmentedOption[];
  value: string;
  onChange: (id: string) => void;
}

export const SegmentedSwitch: React.FC<SegmentedSwitchProps> = ({
  options,
  value,
  onChange,
}) => (
  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        onClick={() => onChange(option.id)}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
          value === option.id
            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-[var(--app-dark-text)] shadow-sm'
            : 'text-slate-500 dark:text-[var(--app-dark-muted)] hover:text-slate-900 dark:hover:text-[var(--app-dark-text)]'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);
