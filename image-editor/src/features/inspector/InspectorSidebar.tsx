import React from 'react';
import { Check, Copy, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { IconButton } from '@/src/components';
import logoUrl from '@/src/assets/logo.svg';
import {
  AspectRatioKey,
  CompressionConfig,
  EditorMode,
  ImageDocument,
  InspectorPanel,
  ResizeConfig,
} from '@/src/types/editor';
import { CropSection } from './CropSection';
import { ResizeSection } from './ResizeSection';
import { CompressionSection } from './CompressionSection';
import { ExportSection } from './ExportSection';

export interface InspectorSidebarProps {
  document: ImageDocument | null;
  mode: EditorMode;
  panel: InspectorPanel;
  aspectRatio: AspectRatioKey;
  sizePresetKey: string;
  cropWidth: number;
  cropHeight: number;
  croppedWidth: number;
  croppedHeight: number;
  isCropped: boolean;
  resize: ResizeConfig;
  compression: CompressionConfig;
  filename: string;
  estimatedBytes: number;
  isEstimating: boolean;
  isOptimizingTarget: boolean;
  copied: boolean;
  isDark: boolean;
  onUploadClick: () => void;
  onToggleTheme: () => void;
  onRemoveImage: () => void;
  onToggleCropMode: () => void;
  onSelectAspectRatio: (key: AspectRatioKey) => void;
  onSelectSizePreset: (key: string) => void;
  onCropSizeChange: (kind: 'width' | 'height', value: number) => void;
  onResetCrop: () => void;
  onWidthChange: (width: number) => void;
  onHeightChange: (height: number) => void;
  onToggleLock: () => void;
  onScalePercentChange: (percent: number) => void;
  onResetResize: () => void;
  onFormatChange: (format: CompressionConfig['format']) => void;
  onQualityChange: (quality: number) => void;
  onTargetSizeChange: (kb: number | null) => void;
  onOptimizeToTargetSize: () => void;
  onFilenameChange: (name: string) => void;
  onCopyImage: () => void;
  onExport: () => void;
}

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  document,
  mode,
  panel,
  aspectRatio,
  sizePresetKey,
  cropWidth,
  cropHeight,
  croppedWidth,
  croppedHeight,
  isCropped,
  resize,
  compression,
  filename,
  estimatedBytes,
  isEstimating,
  isOptimizingTarget,
  copied,
  isDark,
  onUploadClick,
  onToggleTheme,
  onRemoveImage,
  onToggleCropMode,
  onSelectAspectRatio,
  onSelectSizePreset,
  onCropSizeChange,
  onResetCrop,
  onWidthChange,
  onHeightChange,
  onToggleLock,
  onScalePercentChange,
  onResetResize,
  onFormatChange,
  onQualityChange,
  onTargetSizeChange,
  onOptimizeToTargetSize,
  onFilenameChange,
  onCopyImage,
  onExport,
}) => {
  const disabled = !document;

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-black/[0.07] bg-white/80 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#1C1C1E]/85 md:absolute md:bottom-4 md:right-4 md:z-30 md:max-h-[calc(100%-2rem)] md:w-[360px] md:overflow-hidden md:rounded-2xl md:border md:border-black/[0.08] md:shadow-[0_20px_60px_rgba(0,0,0,0.18)] md:dark:border-white/[0.1] md:dark:bg-[#1C1C1E]/90 md:dark:shadow-[0_24px_70px_rgba(0,0,0,0.6)]">
      <div className="flex shrink-0 items-center gap-2.5 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
        <img
          src={logoUrl}
          alt=""
          aria-hidden="true"
          className="h-7 w-7 shrink-0"
        />
        <h1 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
          文龙图片编辑器
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-1 border-b border-black/[0.06] px-4 py-2.5 dark:border-white/[0.08]">
        <IconButton
          icon={<Upload className="h-4 w-4" />}
          tooltip="打开本地图片"
          shortcut="⌘O"
          onClick={onUploadClick}
        />
        <IconButton
          icon={isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          tooltip={isDark ? '切换浅色外观' : '切换深色外观'}
          onClick={onToggleTheme}
        />
        <IconButton
          icon={
            copied ? (
              <Check className="h-4 w-4 text-[#16A34A] dark:text-[#34C759]" />
            ) : (
              <Copy className="h-4 w-4" />
            )
          }
          tooltip={copied ? '已复制到剪贴板' : '复制处理后图片到剪贴板'}
          disabled={disabled}
          onClick={onCopyImage}
        />
        <IconButton
          icon={<Trash2 className="h-4 w-4" />}
          tooltip="删除当前图片"
          disabled={disabled}
          onClick={onRemoveImage}
        />
      </div>

      <div className="macos-scroll min-h-0 flex-1 overflow-y-auto">
        {panel === 'crop' && (
          <CropSection
            disabled={disabled}
            mode={mode}
            aspectRatio={aspectRatio}
            sizePresetKey={sizePresetKey}
            cropWidth={cropWidth}
            cropHeight={cropHeight}
            isCropped={isCropped}
            onToggleCropMode={onToggleCropMode}
            onSelectAspectRatio={onSelectAspectRatio}
            onSelectSizePreset={onSelectSizePreset}
            onCropSizeChange={onCropSizeChange}
            onResetCrop={onResetCrop}
          />
        )}

        {panel === 'resize' && (
          <ResizeSection
            disabled={disabled}
            resize={resize}
            baseWidth={croppedWidth}
            baseHeight={croppedHeight}
            onWidthChange={onWidthChange}
            onHeightChange={onHeightChange}
            onToggleLock={onToggleLock}
            onScalePercentChange={onScalePercentChange}
            onResetResize={onResetResize}
          />
        )}

        {panel === 'compress' && (
          <CompressionSection
            disabled={disabled}
            compression={compression}
            originalBytes={document?.originalBytes ?? 0}
            estimatedBytes={estimatedBytes}
            isEstimating={isEstimating}
            isOptimizingTarget={isOptimizingTarget}
            onQualityChange={onQualityChange}
            onTargetSizeChange={onTargetSizeChange}
            onOptimizeToTargetSize={onOptimizeToTargetSize}
          />
        )}
      </div>

      <ExportSection
        disabled={disabled}
        filename={filename}
        format={compression.format}
        originalBytes={document?.originalBytes ?? 0}
        estimatedBytes={estimatedBytes}
        isEstimating={isEstimating}
        outputWidth={resize.width}
        outputHeight={resize.height}
        onFormatChange={onFormatChange}
        onFilenameChange={onFilenameChange}
        onExport={onExport}
      />
    </aside>
  );
};
