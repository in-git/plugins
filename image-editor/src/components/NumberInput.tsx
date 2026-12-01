import React, { useEffect, useState } from 'react';

export interface NumberInputProps {
  label?: string;
  value: number | null;
  min?: number;
  max?: number;
  suffix?: string;
  placeholder?: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  onChange: (value: number | null) => void;
}

export const NumberInput: React.FC<NumberInputProps> = ({
  label,
  value,
  min = 1,
  max = 100000,
  suffix,
  placeholder,
  allowEmpty = false,
  disabled = false,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(value === null ? '' : String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(value === null ? '' : String(value));
    }
  }, [value, isFocused]);

  const commitValue = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      if (allowEmpty) {
        onChange(null);
      } else {
        setDraft(value === null ? '' : String(value));
      }
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(value === null ? '' : String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
    setDraft(String(clamped));
    onChange(clamped);
  };

  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
          {label}
        </span>
      )}
      <div
        className={`flex h-10 items-center rounded-xl border bg-black/[0.03] px-3 transition-colors dark:bg-white/[0.06] ${
          isFocused
            ? 'border-[#007AFF] bg-white ring-3 ring-[#007AFF]/15 dark:border-[#0A84FF] dark:bg-[#1C1C1E] dark:ring-[#0A84FF]/20'
            : 'border-black/[0.08] hover:border-black/[0.15] dark:border-white/[0.1] dark:hover:border-white/[0.18]'
        } ${disabled ? 'opacity-45' : ''}`}
      >
        <input
          type="text"
          inputMode="numeric"
          value={draft}
          disabled={disabled}
          placeholder={placeholder}
          onFocus={(e) => {
            setIsFocused(true);
            e.target.select();
          }}
          onChange={(e) => {
            const next = e.target.value;
            if (/^\d*$/.test(next)) {
              setDraft(next);
            }
          }}
          onBlur={() => {
            setIsFocused(false);
            commitValue(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitValue(draft);
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              setDraft(value === null ? '' : String(value));
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="font-mono-tabular w-full min-w-0 bg-transparent text-[14px] font-medium text-[#1D1D1F] outline-none placeholder:text-[#AEAEB2] dark:text-[#F5F5F7] dark:placeholder:text-[#636366]"
        />
        {suffix && (
          <span className="ml-1.5 shrink-0 text-[12px] font-medium text-[#8E8E93]">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
};
