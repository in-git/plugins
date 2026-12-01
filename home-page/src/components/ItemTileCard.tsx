import React from 'react';
import { cn } from '@/lib/utils';

type ItemTileCardBaseProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>;

export interface ItemTileCardProps extends ItemTileCardBaseProps {
  title: string;
  icon: React.ReactNode;
  subtitle?: string;
  tooltip?: string;
  onOpen?: () => void;
  actions?: React.ReactNode;
  indicators?: React.ReactNode;
}

export const ItemTileCard: React.FC<ItemTileCardProps> = ({
  title,
  icon,
  subtitle,
  tooltip,
  onOpen,
  actions,
  indicators,
  className,
  onClick,
  children,
  ...rest
}) => (
  <div
    {...rest}
    title={tooltip}
    onClick={onClick}
    className={cn(
      'group relative flex aspect-square w-full flex-col items-center justify-center rounded-2xl border p-3 text-center transition-colors cursor-pointer',
      'border-slate-200/70 bg-slate-50/70 hover:bg-slate-100/90 dark:border-[var(--app-dark-border)] dark:bg-white/[0.06] dark:hover:bg-[var(--app-dark-surface-soft)]',
      className
    )}
  >
    {indicators}
    <button
      type="button"
      onClick={(e) => {
        if (!onOpen) return;
        e.stopPropagation();
        onOpen();
      }}
      className="flex h-full w-full flex-col items-center justify-center focus-visible:outline-none"
    >
      {icon}
      <span className="mt-2.5 w-full truncate text-xs font-medium">{title}</span>
      {subtitle && (
        <span className="mt-0.5 w-full truncate text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
          {subtitle}
        </span>
      )}
    </button>
    {children}
    {actions && (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-x-2 bottom-2 z-10 flex items-center justify-center gap-1 rounded-xl border border-slate-200/80 bg-white/95 px-1.5 py-1.5 shadow-lg shadow-slate-900/10 backdrop-blur-sm dark:border-[var(--app-dark-border)] dark:bg-[var(--app-dark-surface-strong)] dark:shadow-black/30 translate-y-3 opacity-0 pointer-events-none group-hover:translate-y-0 group-hover:opacity-100 group-hover:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100 focus-within:pointer-events-auto transition-all duration-200 ease-out"
      >
        {actions}
      </div>
    )}
  </div>
);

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
  <button
    type="button"
    title={label}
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
);
