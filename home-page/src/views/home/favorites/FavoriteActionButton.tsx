import React from 'react';
import { cn } from '@/lib/utils';
import { Button, HintTooltip } from '../../../components/ui';

export type FavoriteActionTone = 'default' | 'primary' | 'success' | 'danger';

export interface FavoriteActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  icon: React.ReactNode;
  tone?: FavoriteActionTone;
}

export const FavoriteActionButton: React.FC<FavoriteActionButtonProps> = ({
  label,
  icon,
  tone = 'default',
  className,
  disabled,
  onClick,
  ...rest
}) => (
  <HintTooltip label={label} side="top">
    <Button
      type="button"
      data-no-drag
      size="icon-sm"
      variant="ghost"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className={cn(
        'shrink-0 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-white/10 dark:hover:text-blue-400',
        tone === 'primary' && 'text-blue-600 dark:text-blue-400',
        tone === 'success' && 'text-green-600 dark:text-green-400',
        tone === 'danger' && 'hover:text-red-600 dark:hover:text-red-400',
        disabled &&
          'cursor-not-allowed opacity-40 hover:bg-transparent hover:text-slate-400 dark:hover:bg-transparent dark:hover:text-slate-500',
        className
      )}
      {...rest}
    >
      {icon}
    </Button>
  </HintTooltip>
);
