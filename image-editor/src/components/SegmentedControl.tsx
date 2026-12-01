import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const heightClass = {
    sm: 'h-7 text-xs',
    md: 'h-8 text-[13px]',
    lg: 'h-10 text-[13px]',
  }[size];
  const radiusClass = size === 'lg' ? 'rounded-[11px]' : 'rounded-[9px]';
  const itemRadiusClass = size === 'lg' ? 'rounded-[9px]' : 'rounded-[7px]';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`grid auto-cols-fr grid-flow-col gap-0.5 ${radiusClass} bg-black/[0.055] p-0.5 dark:bg-white/[0.08] ${className}`}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            className={`${heightClass} whitespace-nowrap shrink-0 ${itemRadiusClass} px-2.5 font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#007AFF] ${
              isActive
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.06)] dark:bg-[#3A3A3C] dark:text-white dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#AEAEB2] dark:hover:text-white'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
