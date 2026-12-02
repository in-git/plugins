import React, { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { SegmentedControl } from '@/src/components';
import { FORMAT_OPTIONS } from '@/src/constants/editorPresets';
import { ExportFormat } from '@/src/types/editor';
import {
  formatBytes,
  formatSavings,
  getExtensionForFormat,
} from '@/src/utils/formatters';

export interface ExportSectionProps {
  disabled: boolean;
  filename: string;
  format: ExportFormat;
  originalBytes: number;
  estimatedBytes: number;
  isEstimating: boolean;
  outputWidth: number;
  outputHeight: number;
  onFormatChange: (format: ExportFormat) => void;
  onFilenameChange: (name: string) => void;
  onExport: () => void;
}

export const ExportSection: React.FC<ExportSectionProps> = ({
  disabled,
  filename,
  format,
  originalBytes,
  estimatedBytes,
  isEstimating,
  outputWidth,
  outputHeight,
  onFormatChange,
  onFilenameChange,
  onExport,
}) => {
  const ext = getExtensionForFormat(format);
  const savings = formatSavings(originalBytes, estimatedBytes);
  const pendingSize = disabled || isEstimating || originalBytes <= 0;
  const [isSizeExpanded, setIsSizeExpanded] = useState(false);

  return (
    <div className="mt-auto border-t border-black/[0.07] bg-white/65 px-5 py-4 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#1C1C1E]/65">
      <div className="space-y-3.5">
        {/* File Size Summary */}
        <div className="space-y-2">
          <div className="flex h-7 items-center justify-between">
            <span className="text-[13px] font-medium text-[#3A3A3C] dark:text-[#E5E5EA]">
              文件体积
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-mono-tabular text-[13px] font-semibold ${
                  savings.isSmaller
                    ? 'text-[#16A34A] dark:text-[#34C759]'
                    : 'text-[#D97706] dark:text-[#FF9F0A]'
                }`}
              >
                {pendingSize ? '—' : savings.label}
              </span>
              <button
                type="button"
                aria-label={isSizeExpanded ? '收起体积详情' : '展开体积详情'}
                aria-expanded={isSizeExpanded}
                onClick={() => setIsSizeExpanded((expanded) => !expanded)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#8E8E93] transition-colors duration-150 hover:bg-black/[0.06] hover:text-[#3A3A3C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] dark:hover:bg-white/[0.08] dark:hover:text-[#D1D1D6]"
              >
                <Plus
                  className={`h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isSizeExpanded ? 'rotate-45' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {isSizeExpanded && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#6E6E73] dark:text-[#AEAEB2]">原始文件</span>
                <span className="font-mono-tabular font-medium text-[#3A3A3C] dark:text-[#D1D1D6]">
                  {disabled ? '—' : formatBytes(originalBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#6E6E73] dark:text-[#AEAEB2]">预计导出</span>
                <span className="font-mono-tabular font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {pendingSize ? '—' : formatBytes(estimatedBytes)}
                </span>
              </div>
            </div>
          )}
        </div>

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

        {/* Export Action */}
        <div className="flex flex-col items-center gap-2 py-1">
          <button
            type="button"
            disabled={disabled}
            onClick={onExport}
            aria-label="导出图片"
            title="导出图片"
            className="inline-flex h-24 w-24 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-[0_16px_40px_rgba(0,122,255,0.38)] ring-4 ring-[#007AFF]/12 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#0066D6] hover:ring-[#007AFF]/22 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#007AFF] disabled:pointer-events-none disabled:opacity-40 dark:bg-[#0A84FF] dark:shadow-[0_16px_44px_rgba(10,132,255,0.42)] dark:ring-[#0A84FF]/15 dark:hover:bg-[#409CFF]"
          >
            <Download className="h-9 w-9" />
          </button>
          <span className="font-mono-tabular text-[12px] font-medium text-[#6E6E73] dark:text-[#AEAEB2]">
            {pendingSize ? '—' : formatBytes(estimatedBytes)}
          </span>
        </div>
      </div>
    </div>
  );
};
