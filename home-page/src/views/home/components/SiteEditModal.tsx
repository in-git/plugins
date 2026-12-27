import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Pencil, X } from 'lucide-react';
import { FolderItem, WebSiteItem } from '../../../types';
import { normalizeUrl } from '../../../utils/url';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';

const ROOT_FOLDER_VALUE = '__root__';

interface SiteEditModalProps {
  site: WebSiteItem;
  initialFolderId?: string | null;
  folderOptions: Array<{ folder: FolderItem; pathLabel: string }>;
  description?: string;
  onSaveSite: (payload: {
    siteId: string;
    title: string;
    url: string;
    targetFolderId: string | null;
    sourceFolderId: string | null;
  }) => void;
  onClose: () => void;
}

export const SiteEditModal: React.FC<SiteEditModalProps> = ({
  site,
  initialFolderId = null,
  folderOptions,
  description = '修改网站名称、地址或存放位置',
  onSaveSite,
  onClose,
}) => {
  const [title, setTitle] = useState(site.title);
  const [url, setUrl] = useState(site.url);
  const [targetFolderId, setTargetFolderId] = useState<string>(initialFolderId || '');

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanUrl = normalizeUrl(url);
    if (!cleanTitle || !cleanUrl) return;

    onSaveSite({
      siteId: site.id,
      title: cleanTitle,
      url: cleanUrl,
      targetFolderId: targetFolderId || null,
      sourceFolderId: initialFolderId || null,
    });
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 dark:bg-black/55 backdrop-blur-md p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-[min(92vw,560px)] max-h-[min(82vh,380px,60vw)] flex flex-col rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_80px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden text-[var(--app-modal-text)]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--app-modal-border)] bg-[var(--app-modal-bar)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm  tracking-tight">编辑网页</h2>
              <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors"
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-5 space-y-4 overflow-y-auto desk-scroll flex-1 min-h-0">
            <div>
              <label className="block text-xs  text-slate-500 dark:text-[var(--app-dark-muted)] mb-1.5">
                网站名称
              </label>
              <input
                type="text"
                autoFocus
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：GitHub"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs  text-slate-500 dark:text-[var(--app-dark-muted)] mb-1.5">
                网页地址
              </label>
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] text-xs outline-none focus:border-blue-500"
              />
            </div>

            {folderOptions.length > 0 && (
              <div>
                <label className="block text-xs  text-slate-500 dark:text-[var(--app-dark-muted)] mb-1.5">
                  存放位置
                </label>
                <Select
                  value={targetFolderId || ROOT_FOLDER_VALUE}
                  onValueChange={(value) =>
                    setTargetFolderId(value === ROOT_FOLDER_VALUE ? '' : value)
                  }
                >
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue placeholder="选择存放位置" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ROOT_FOLDER_VALUE}>桌面根目录</SelectItem>
                    {folderOptions.map(({ folder, pathLabel }) => (
                      <SelectItem key={folder.id} value={folder.id}>
                        文件夹：{pathLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-3.5 shrink-0 border-t border-slate-200/80 dark:border-[var(--app-dark-border)] bg-slate-50/60 dark:bg-[var(--app-dark-surface-soft)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs  text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs  bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              保存
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
