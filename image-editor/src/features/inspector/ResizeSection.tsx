import React from 'react';
import { Link2, RotateCcw, Unlink2 } from 'lucide-react';
import {
  IconButton,
  NumberInput,
  SectionBlock,
  SliderControl,
} from '@/src/components';
import { SCALE_PRESETS } from '@/src/constants/editorPresets';
import { ResizeConfig } from '@/src/types/editor';

export interface ResizeSectionProps {
  disabled: boolean;
  resize: ResizeConfig;
  baseWidth: number;
  baseHeight: number;
  showTitle?: boolean;
  onWidthChange: (width: number) => void;
  onHeightChange: (height: number) => void;
  onToggleLock: () => void;
  onScalePercentChange: (percent: number) => void;
  onResetResize: () => void;
}

export const ResizeSection: React.FC<ResizeSectionProps> = ({
  disabled,
  resize,
  baseWidth,
  baseHeight,
  showTitle = true,
  onWidthChange,
  onHeightChange,
  onToggleLock,
  onScalePercentChange,
  onResetResize,
}) => {
  const currentPercent =
    baseWidth > 0 ? Math.round((resize.width / baseWidth) * 100) : 100;
  const clampedSliderPercent = Math.max(10, Math.min(200, currentPercent));
  const isModified =
    resize.width !== baseWidth || resize.height !== baseHeight;

  return (
    <SectionBlock
      title={showTitle ? '缩放尺寸' : undefined}
      action={
        <div className="flex items-center gap-1.5">
          {isModified && (
            <IconButton
              icon={<RotateCcw className="h-4 w-4" />}
              tooltip="恢复原始像素尺寸"
              tooltipPlacement="left"
              size="md"
              variant="secondary"
              disabled={disabled}
              onClick={onResetResize}
            />
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Width x Height + Aspect Lock Icon+Tooltip */}
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <NumberInput
              label="宽度"
              value={disabled ? null : resize.width}
              min={1}
              max={12000}
              suffix="px"
              disabled={disabled}
              onChange={(val) => {
                if (val !== null) onWidthChange(val);
              }}
            />
          </div>

          <div className="pb-1">
            <IconButton
              icon={
                resize.lockAspectRatio ? (
                  <Link2 className="h-4 w-4" />
                ) : (
                  <Unlink2 className="h-4 w-4" />
                )
              }
              tooltip={
                resize.lockAspectRatio ? '已锁定宽高比（点击解锁）' : '已解锁宽高比（点击锁定）'
              }
              tooltipPlacement="top"
              size="md"
              active={resize.lockAspectRatio}
              variant="secondary"
              disabled={disabled}
              onClick={onToggleLock}
            />
          </div>

          <div className="flex-1">
            <NumberInput
              label="高度"
              value={disabled ? null : resize.height}
              min={1}
              max={12000}
              suffix="px"
              disabled={disabled}
              onChange={(val) => {
                if (val !== null) onHeightChange(val);
              }}
            />
          </div>
        </div>

        {/* Scale Percentage Slider */}
        <SliderControl
          label="缩放比例"
          min={10}
          max={200}
          step={1}
          value={clampedSliderPercent}
          defaultValue={100}
          valueDisplay={`${currentPercent}%`}
          disabled={disabled}
          onChange={onScalePercentChange}
        />

        {/* Quick Scale Presets */}
        <div className="grid grid-cols-4 gap-2">
          {SCALE_PRESETS.map((pct) => {
            const isActive = currentPercent === pct;
            return (
              <button
                key={pct}
                type="button"
                disabled={disabled}
                onClick={() => onScalePercentChange(pct)}
                className={`font-mono-tabular h-10 rounded-xl text-[13px] font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 ${
                  isActive
                    ? 'bg-[#007AFF]/12 text-[#007AFF] ring-1 ring-[#007AFF]/30 dark:bg-[#0A84FF]/18 dark:text-[#0A84FF] dark:ring-[#0A84FF]/40'
                    : 'bg-black/[0.045] text-[#3A3A3C] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:text-[#D1D1D6] dark:hover:bg-white/[0.13]'
                }`}
              >
                {pct}%
              </button>
            );
          })}
        </div>
      </div>
    </SectionBlock>
  );
};
