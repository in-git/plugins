import React, { useState } from 'react';
import { Crop, RotateCcw } from 'lucide-react';
import {
  IconButton,
  NumberInput,
  SectionBlock,
  SegmentedControl,
} from '@/src/components';
import { ASPECT_RATIO_OPTIONS, CROP_SIZE_PRESETS } from '@/src/constants/editorPresets';
import { AspectRatioKey, EditorMode } from '@/src/types/editor';

type CropTab = 'scenario' | 'custom' | 'ratio';

const CROP_TABS: { value: CropTab; label: string }[] = [
  { value: 'scenario', label: '应用场景' },
  { value: 'custom', label: '自定义尺寸' },
  { value: 'ratio', label: '比例裁剪' },
];

export interface CropSectionProps {
  disabled: boolean;
  mode: EditorMode;
  aspectRatio: AspectRatioKey;
  sizePresetKey: string;
  cropWidth: number;
  cropHeight: number;
  isCropped: boolean;
  showTitle?: boolean;
  onToggleCropMode: () => void;
  onSelectAspectRatio: (key: AspectRatioKey) => void;
  onSelectSizePreset: (key: string) => void;
  onCropSizeChange: (kind: 'width' | 'height', value: number) => void;
  onResetCrop: () => void;
}

/** 按目标比例计算预览矩形的尺寸，限制在 24px 见方内 */
function getPreviewSize(width: number, height: number) {
  const box = 24;
  const ratio = width / height;
  return ratio >= 1
    ? { width: box, height: Math.max(7, Math.round(box / ratio)) }
    : { width: Math.max(7, Math.round(box * ratio)), height: box };
}

export const CropSection: React.FC<CropSectionProps> = ({
  disabled,
  mode,
  aspectRatio,
  sizePresetKey,
  cropWidth,
  cropHeight,
  isCropped,
  showTitle = true,
  onToggleCropMode,
  onSelectAspectRatio,
  onSelectSizePreset,
  onCropSizeChange,
  onResetCrop,
}) => {
  const inCropMode = mode === EditorMode.CROP;
  const [tab, setTab] = useState<CropTab>(() => {
    if (sizePresetKey !== 'custom') return 'scenario';
    if (aspectRatio !== 'free') return 'ratio';
    return 'custom';
  });

  return (
    <SectionBlock
      title={showTitle ? '裁剪' : undefined}
      action={
        <div className="flex items-center gap-1.5">
          {isCropped && (
            <IconButton
              icon={<RotateCcw className="h-4 w-4" />}
              tooltip="恢复未裁剪区域"
              tooltipPlacement="left"
              size="md"
              variant="secondary"
              disabled={disabled}
              onClick={onResetCrop}
            />
          )}
          <IconButton
            icon={<Crop className="h-4 w-4" />}
            tooltip={inCropMode ? '退出裁剪模式' : '开启画布裁剪框'}
            shortcut="C"
            tooltipPlacement="left"
            size="md"
            variant="tinted"
            active={inCropMode}
            disabled={disabled}
            onClick={onToggleCropMode}
          />
        </div>
      }
    >
      <div className="space-y-4">
        <SegmentedControl
          ariaLabel="裁剪方式"
          size="lg"
          options={CROP_TABS}
          value={tab}
          onChange={setTab}
        />

        {/* Visual Size Presets */}
        {tab === 'scenario' && (
          <div role="radiogroup" aria-label="平台尺寸预设" className="grid grid-cols-2 gap-2">
          {CROP_SIZE_PRESETS.map((preset) => {
            const isActive = sizePresetKey === preset.key;
            const preview = getPreviewSize(preset.width, preset.height);
            return (
              <button
                key={preset.key}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={disabled}
                onClick={() => onSelectSizePreset(preset.key)}
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 ${
                  isActive
                    ? 'border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF] shadow-[0_4px_14px_rgba(0,122,255,0.16)] dark:border-[#0A84FF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                    : 'border-black/[0.08] bg-black/[0.025] text-[#3A3A3C] hover:border-black/[0.16] hover:bg-black/[0.05] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#D1D1D6] dark:hover:border-white/[0.18] dark:hover:bg-white/[0.08]'
                }`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/70 dark:bg-white/[0.07]">
                  <span
                    style={{ width: preview.width, height: preview.height }}
                    className={`rounded-[3px] border-2 ${
                      isActive
                        ? 'border-[#007AFF] dark:border-[#0A84FF]'
                        : 'border-[#8E8E93] dark:border-[#AEAEB2]'
                    }`}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold">
                    {preset.label}
                  </span>
                  <span className="font-mono-tabular block text-[11px] opacity-70">
                    {preset.width}×{preset.height}
                  </span>
                </span>
              </button>
            );
          })}
          </div>
        )}

        {/* Custom Crop Size */}
        {tab === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
          <NumberInput
            label="宽度"
            value={disabled ? null : Math.max(1, Math.round(cropWidth))}
            min={1}
            max={12000}
            suffix="px"
            disabled={disabled}
            onChange={(value) => {
              if (value !== null) onCropSizeChange('width', value);
            }}
          />
          <NumberInput
            label="高度"
            value={disabled ? null : Math.max(1, Math.round(cropHeight))}
            min={1}
            max={12000}
            suffix="px"
            disabled={disabled}
            onChange={(value) => {
              if (value !== null) onCropSizeChange('height', value);
            }}
          />
          </div>
        )}

        {/* Aspect Ratio Grid */}
        {tab === 'ratio' && (
          <div className="grid grid-cols-4 gap-2">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const isActive = sizePresetKey === 'custom' && aspectRatio === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={disabled}
                onClick={() => onSelectAspectRatio(opt.key)}
                className={`h-10 whitespace-nowrap rounded-xl text-[13px] font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 ${
                  isActive
                    ? 'bg-[#007AFF] text-white shadow-[0_4px_12px_rgba(0,122,255,0.28)] dark:bg-[#0A84FF]'
                    : 'bg-black/[0.045] text-[#3A3A3C] hover:bg-black/[0.08] dark:bg-white/[0.07] dark:text-[#D1D1D6] dark:hover:bg-white/[0.13]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          </div>
        )}
      </div>
    </SectionBlock>
  );
};
