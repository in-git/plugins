import React from 'react';
import { Target } from 'lucide-react';
import { IconButton, NumberInput, SectionBlock, SliderControl } from '@/src/components';
import { QUALITY_PRESETS } from '@/src/constants/editorPresets';
import { CompressionConfig } from '@/src/types/editor';
import { formatBytes, formatSavings } from '@/src/utils/formatters';

export interface CompressionSectionProps {
  disabled: boolean;
  compression: CompressionConfig;
  originalBytes: number;
  estimatedBytes: number;
  isEstimating: boolean;
  isOptimizingTarget: boolean;
  showTitle?: boolean;
  onQualityChange: (quality: number) => void;
  onTargetSizeChange: (kb: number | null) => void;
  onOptimizeToTargetSize: () => void;
}

export const CompressionSection: React.FC<CompressionSectionProps> = ({
  disabled,
  compression,
  originalBytes,
  estimatedBytes,
  isEstimating,
  isOptimizingTarget,
  showTitle = true,
  onQualityChange,
  onTargetSizeChange,
  onOptimizeToTargetSize,
}) => {
  const savings = formatSavings(originalBytes, estimatedBytes);

  return (
    <SectionBlock title={showTitle ? '压缩设置' : undefined}>
      <div className="space-y-5">
        {/* Quality Slider */}
        <SliderControl
          label="压缩质量"
          min={5}
          max={100}
          step={1}
          value={compression.quality}
          defaultValue={82}
          valueDisplay={`${compression.quality}%`}
          disabled={disabled}
          onChange={onQualityChange}
        />

        {/* Quick Quality Presets */}
        <div className="grid grid-cols-4 gap-2">
          {QUALITY_PRESETS.map((preset) => {
            const isActive = compression.quality === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                disabled={disabled}
                onClick={() => onQualityChange(preset.value)}
                className={`h-10 whitespace-nowrap rounded-xl text-[13px] font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 ${
                  isActive
                    ? 'bg-[#007AFF]/12 text-[#007AFF] ring-1 ring-[#007AFF]/30 dark:bg-[#0A84FF]/18 dark:text-[#0A84FF] dark:ring-[#0A84FF]/40'
                    : 'bg-black/[0.045] text-[#3A3A3C] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:text-[#D1D1D6] dark:hover:bg-white/[0.13]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Target Size Auto-Compressor */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <NumberInput
              label="目标体积"
              value={compression.targetSizeKB}
              min={5}
              max={25000}
              allowEmpty
              placeholder="例如 200"
              suffix="KB"
              disabled={disabled}
              onChange={onTargetSizeChange}
            />
          </div>
          <div className="pb-1">
            <IconButton
              icon={<Target className="h-4 w-4" />}
              tooltip="自动匹配质量以压缩至目标体积以内"
              tooltipPlacement="left"
              variant="tinted"
              size="md"
              disabled={
                disabled ||
                isOptimizingTarget ||
                !compression.targetSizeKB ||
                compression.targetSizeKB <= 0
              }
              onClick={onOptimizeToTargetSize}
            />
          </div>
        </div>

        {/* Clean Unboxed File Size Readout */}
        <div className="space-y-2 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#6E6E73] dark:text-[#AEAEB2]">原始文件</span>
            <span className="font-mono-tabular font-medium text-[#3A3A3C] dark:text-[#D1D1D6]">
              {disabled ? '—' : formatBytes(originalBytes)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[#6E6E73] dark:text-[#AEAEB2]">预计导出</span>
            <span className="font-mono-tabular flex items-center gap-1.5 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {disabled
                ? '—'
                : isEstimating || isOptimizingTarget
                ? '计算中…'
                : formatBytes(estimatedBytes)}
              {!disabled &&
                !isEstimating &&
                !isOptimizingTarget &&
                estimatedBytes > 0 && (
                  <span
                    className={
                      savings.isSmaller
                        ? 'text-[#16A34A] dark:text-[#34C759]'
                        : 'text-[#D97706] dark:text-[#FF9F0A]'
                    }
                  >
                    ({savings.label})
                  </span>
                )}
            </span>
          </div>
        </div>
      </div>
    </SectionBlock>
  );
};
