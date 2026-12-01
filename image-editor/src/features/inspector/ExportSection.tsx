import React from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { IconButton, SegmentedControl } from '@/src/components';
import { FORMAT_OPTIONS } from '@/src/constants/editorPresets';
import { ExportFormat } from '@/src/types/editor';
import {
  formatBytes,
  getExtensionForFormat,
  sanitizeFilename,
} from '@/src/utils/formatters';

export interface ExportSectionProps {
  disabled: boolean;
  filename: string;
  format: ExportFormat;
  estimatedBytes: number;
  outputWidth: number;
  outputHeight: number;
  copied: boolean;
  onFormatChange: (format: ExportFormat) => void;
  onFilenameChange: (name: string) => void;
  onCopyImage: () => void;
  onExport: () => void;
}

export const ExportSection: React.FC<ExportSectionProps> = ({
  disabled,
  filename,
  format,
  estimatedBytes,
  outputWidth,
  outputHeight,
  copied,
  onFormatChange,
  onFilenameChange,
  onCopyImage,
  onExport,
}) => {
  const ext = getExtensionForFormat(format);
  const fullPreviewName = `${sanitizeFilename(filename)}.${ext}`;
  const selectedFormatMeta = FORMAT_OPTIONS.find((opt) => opt.value === format);

  return (
    <div className="mt-auto border-t border-black/[0.07] bg-white/65 px-5 py-4 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#1C1C1E]/65">
      <div className="space-y-3.5">
        {/* Format Selector */}
        <div className="space-y-2">
          <span className="block text-[13px] font-medium text-[#3A3A3C] dark:text-[#E5E5EA]">
            导出格式
          </span>
          <SegmentedControl
            ariaLabel="导出图片格式"
            size="lg"
            options={FORMAT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
            value={format}
            onChange={onFormatChange}
          />
          {selectedFormatMeta && (
            <p className="px-0.5 text-[12px] leading-relaxed text-[#8E8E93]">
              {selectedFormatMeta.hint}
            </p>
          )}
        </div>

        {/* Custom Filename Input */}
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-[#3A3A3C] dark:text-[#E5E5EA]">
              文件名
            </span>
            <span className="font-mono-tabular text-[12px] text-[#8E8E93]">
              {disabled ? '—' : `${outputWidth}×${outputHeight}`}
            </span>
          </div>
          <div className="flex h-11 items-center rounded-xl border border-black/[0.09] bg-black/[0.03] px-3 transition-colors focus-within:border-[#007AFF] focus-within:bg-white focus-within:ring-3 focus-within:ring-[#007AFF]/15 dark:border-white/[0.1] dark:bg-white/[0.06] dark:focus-within:border-[#0A84FF] dark:focus-within:bg-[#1C1C1E]">
            <input
              type="text"
              value={filename}
              disabled={disabled}
              placeholder="输入文件名"
              onChange={(e) => onFilenameChange(e.target.value)}
              className="w-full min-w-0 bg-transparent text-[14px] font-medium text-[#1D1D1F] outline-none placeholder:text-[#AEAEB2] dark:text-[#F5F5F7]"
            />
            <span className="font-mono-tabular ml-2 shrink-0 text-[13px] font-medium text-[#8E8E93]">
              .{ext}
            </span>
          </div>
        </label>

        {/* Export & Copy Actions */}
        <div className="flex items-center gap-2.5">
          <IconButton
            icon={
              copied ? (
                <Check className="h-4 w-4 text-[#16A34A] dark:text-[#34C759]" />
              ) : (
                <Copy className="h-4 w-4" />
              )
            }
            tooltip={copied ? '已复制到剪贴板' : '复制处理后图片到剪贴板'}
            tooltipPlacement="top"
            variant="secondary"
            size="lg"
            className="h-11 w-11 rounded-xl"
            disabled={disabled}
            onClick={onCopyImage}
          />

          <button
            type="button"
            disabled={disabled}
            onClick={onExport}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#007AFF] px-4 text-[13px] font-medium text-white shadow-[0_6px_18px_rgba(0,122,255,0.28)] transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#0066D6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span className="truncate">
              导出 {estimatedBytes > 0 ? `(${formatBytes(estimatedBytes)})` : ''}
            </span>
          </button>
        </div>

        <p
          title={fullPreviewName}
          className="font-mono-tabular truncate text-center text-[12px] text-[#8E8E93]"
        >
          输出：{fullPreviewName}
        </p>
      </div>
    </div>
  );
};
