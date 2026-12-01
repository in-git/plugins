import React from 'react';
import { Tooltip, TooltipPlacement } from './Tooltip';

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  icon: React.ReactNode;
  tooltip: string;
  shortcut?: string;
  tooltipPlacement?: TooltipPlacement;
  active?: boolean;
  variant?: 'ghost' | 'secondary' | 'tinted' | 'primary';
  size?: 'sm' | 'md' | 'lg';
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  tooltip,
  shortcut,
  tooltipPlacement = 'bottom',
  active = false,
  variant = 'ghost',
  size = 'md',
  disabled = false,
  className = '',
  type = 'button',
  ...rest
}) => {
  const sizeClasses = {
    sm: 'h-7 w-7 rounded-md',
    md: 'h-8 w-8 rounded-lg',
    lg: 'h-9 w-9 rounded-xl',
  }[size];

  const variantClasses = (() => {
    if (active) {
      return 'bg-[#007AFF] text-white shadow-xs hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]';
    }
    switch (variant) {
      case 'primary':
        return 'bg-[#007AFF] text-white shadow-xs hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]';
      case 'tinted':
        return 'bg-[#007AFF]/10 text-[#007AFF] hover:bg-[#007AFF]/18 dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/25';
      case 'secondary':
        return 'bg-black/[0.05] text-[#1D1D1F] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]';
      case 'ghost':
      default:
        return 'text-[#3A3A3C] hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#D1D1D6] dark:hover:bg-white/[0.08] dark:hover:text-white';
    }
  })();

  return (
    <Tooltip
      content={tooltip}
      shortcut={shortcut}
      placement={tooltipPlacement}
      disabled={disabled}
    >
      <button
        type={type}
        disabled={disabled}
        aria-label={tooltip}
        aria-pressed={active}
        className={`inline-flex shrink-0 items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-35 ${sizeClasses} ${variantClasses} ${className}`}
        {...rest}
      >
        {icon}
      </button>
    </Tooltip>
  );
};
