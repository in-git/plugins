import React from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { SettingsController } from './useSettingsController';

interface DataTabProps {
  controller: SettingsController;
}

export const DataTab: React.FC<DataTabProps> = ({ controller }) => {
  const {
    confirmReset,
    setConfirmReset,
    importStatus,
    fileImportInputRef,
    handleImportFile,
    onExportData,
    onResetAll,
  } = controller;

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
        <div className="text-sm font-medium">导出配置</div>
        <button
          type="button"
          onClick={onExportData}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>导出 JSON</span>
        </button>
      </div>

      <div className="p-4 rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-between">
        <div>
          <div className="text-sm font-medium">导入配置</div>
          {importStatus === 'success' && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
              配置导入成功
            </div>
          )}
          {importStatus === 'error' && (
            <div className="text-xs text-red-600 dark:text-red-400 mt-1">
              文件格式无效，请检查后重试
            </div>
          )}
        </div>
        <input
          ref={fileImportInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileImportInputRef.current?.click()}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-[var(--app-dark-border)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>选择文件</span>
        </button>
      </div>

      <div className="p-4 rounded-2xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 flex items-center justify-between">
        <div className="text-sm font-medium text-red-700 dark:text-red-400">恢复默认</div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-[var(--app-dark-surface-soft)]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700"
            >
              确认重置
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/30 hover:bg-red-500/10 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢复默认</span>
          </button>
        )}
      </div>
    </div>
  );
};
