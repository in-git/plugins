import React from 'react';

export interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueDisplay?: string;
  defaultValue?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  valueDisplay,
  defaultValue,
  onChange,
  disabled = false,
}) => {
  const ratio = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#3A3A3C] dark:text-[#E5E5EA]">
          {label}
        </span>
        <span
          onDoubleClick={() => {
            if (defaultValue !== undefined && !disabled) {
              onChange(defaultValue);
            }
          }}
          title={defaultValue !== undefined ? '双击恢复默认值' : undefined}
          className="font-mono-tabular text-[13px] font-medium text-[#6E6E73] dark:text-[#AEAEB2]"
        >
          {valueDisplay ?? value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, var(--apple-blue) 0%, var(--apple-blue) ${ratio}%, rgba(120,120,128,0.22) ${ratio}%, rgba(120,120,128,0.22) 100%)`,
        }}
        className="apple-slider w-full disabled:cursor-not-allowed disabled:opacity-40"
      />
    </div>
  );
};
