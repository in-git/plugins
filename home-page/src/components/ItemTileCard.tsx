import React from 'react';
import { cn } from '@/lib/utils';
import { HintTooltip } from './ui/tooltip';

export interface ItemTileActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'default' | 'danger';
}

export const ItemTileActionButton: React.FC<ItemTileActionButtonProps> = ({
  label,
  tone = 'default',
  className,
  children,
  ...rest
}) => (
  <HintTooltip label={label}>
    <button
      type="button"
      aria-label={label}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
        tone === 'danger'
          ? 'text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-[var(--app-dark-text)] dark:hover:bg-red-500/20 dark:hover:text-red-400'
          : 'text-slate-600 hover:bg-slate-200 hover:text-slate-950 dark:text-[var(--app-dark-text)] dark:hover:bg-white/20 dark:hover:text-[var(--app-dark-text)]',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  </HintTooltip>
);
