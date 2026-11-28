import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpFromLine,
  Bookmark,
  Check,
  ChevronRight,
  Folder,
  FolderMinus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { FolderItem, WebSiteItem } from '../../../types';
import { extractDomain, normalizeUrl } from '../../../utils/url';
import { SiteIcon } from '../../../components/SiteIcon';

interface FolderModalProps {
  folder: FolderItem;
  breadcrumbs: FolderItem[];
  openInNewTab: boolean;
  onClose: () => void;
  onSelectFolder: (folderId: string) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
  onReorderInFolder: (
    folderId: string,
    draggedId: string,
    targetId: string,
    position: 'before' | 'after'
  ) => void;
  onMoveItemIntoFolder: (itemId: string, targetFolderId: string) => void;
  onMoveItemOutToDesktop: (itemId: string) => void;
  onEditSite: (site: WebSiteItem, folderId: string) => void;
  onDeleteItemInFolder: (folderId: string, itemId: string) => void;
  onOpenFavoritesForFolder: (folderId: string) => void;
  onDissolveFolder: (folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  folder,
  breadcrumbs,
  openInNewTab,
  onClose,
  onSelectFolder,
  onRenameFolder,
  onReorderInFolder,
  onMoveItemIntoFolder,
  onMoveItemOutToDesktop,
  onEditSite,
  onDeleteItemInFolder,
  onOpenFavoritesForFolder,
  onDissolveFolder,
  onDeleteFolder,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(folder.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    mode: 'before' | 'after' | 'inside';
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(folder.name);
    setConfirmDelete(false);
  }, [folder.id, folder.name]);

  useEffect(() => {
    if (editingName) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingName]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingName) {
          setEditingName(false);
          setDraftName(folder.name);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editingName, folder.name, onClose]);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== folder.name) {
      onRenameFolder(folder.id, trimmed);
    } else {
      setDraftName(folder.name);
    }
    setEditingName(false);
  };

  const handleOpenSite = (site: WebSiteItem) => {
    const url = normalizeUrl(site.url);
    if (openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-200/70 dark:border-white/10 shrink-0">
          {breadcrumbs.length > 1 && (
            <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mb-3 overflow-x-auto">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.id}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />}
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onSelectFolder(crumb.id)}
                      className={`truncate max-w-[160px] ${
                        isLast
                          ? 'font-medium text-slate-800 dark:text-slate-100 cursor-default'
                          : 'hover:text-blue-600 transition-colors'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={commitName}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitName();
                      if (e.key === 'Escape') {
                        setDraftName(folder.name);
                        setEditingName(false);
                      }
                    }}
                    maxLength={24}
                    className="px-3 py-1.5 text-lg font-semibold rounded-lg bg-slate-100 dark:bg-white/10 border border-blue-500/60 outline-none w-56"
                  />
                  <button
                    type="button"
                    onClick={commitName}
                    className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                    title="保存名称"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="group flex items-center gap-2 text-left min-w-0 hover:opacity-80 transition-opacity"
                  title="点击重命名文件夹"
                >
                  <h2 className="text-lg font-semibold tracking-tight truncate">{folder.name}</h2>
                  <Pencil className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
                </button>
              )}
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                · {folder.items.length} 项
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              aria-label="关闭文件夹"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto desk-scroll p-6 max-h-[58vh]">
          {folder.items.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                当前文件夹为空，你可以从桌面拖入网页或文件夹。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4">
              {folder.items.map((entry) => {
                const isDragging = draggedId === entry.id;
                const isTarget = dropTarget?.id === entry.id;
                const isInsideTarget = isTarget && dropTarget?.mode === 'inside';

                return (
                  <motion.div
                    key={entry.id}
                    layout
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(entry.id);
                      (e as unknown as React.DragEvent).dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      const ev = e as unknown as React.DragEvent;
                      ev.preventDefault();
                      if (!draggedId || draggedId === entry.id) return;
                      const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                      const relX = (ev.clientX - rect.left) / rect.width;
                      if (entry.type === 'folder' && relX > 0.18 && relX < 0.82) {
                        setDropTarget({ id: entry.id, mode: 'inside' });
                      } else {
                        setDropTarget({
                          id: entry.id,
                          mode: relX < 0.5 ? 'before' : 'after',
                        });
                      }
                    }}
                    onDrop={(e) => {
                      const ev = e as unknown as React.DragEvent;
                      ev.preventDefault();
                      if (draggedId && draggedId !== entry.id && dropTarget) {
                        if (dropTarget.mode === 'inside' && entry.type === 'folder') {
                          onMoveItemIntoFolder(draggedId, entry.id);
                        } else {
                          const pos = dropTarget.mode === 'after' ? 'after' : 'before';
                          onReorderInFolder(folder.id, draggedId, entry.id, pos);
                        }
                      }
                      setDraggedId(null);
                      setDropTarget(null);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDropTarget(null);
                    }}
                    className={`group relative flex flex-col items-center p-3 rounded-2xl border transition-colors cursor-grab active:cursor-grabbing ${
                      isInsideTarget
                        ? 'border-blue-500 bg-blue-500/15 ring-2 ring-blue-500/30'
                        : 'border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 hover:bg-slate-100/90 dark:hover:bg-white/10'
                    } ${isDragging ? 'opacity-35 scale-95' : ''}`}
                  >
                    {isTarget && dropTarget?.mode === 'before' && (
                      <div className="absolute -left-1.5 top-1 bottom-1 w-1 rounded-full bg-blue-500 pointer-events-none" />
                    )}
                    {isTarget && dropTarget?.mode === 'after' && (
                      <div className="absolute -right-1.5 top-1 bottom-1 w-1 rounded-full bg-blue-500 pointer-events-none" />
                    )}

                    <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveItemOutToDesktop(entry.id);
                        }}
                        title="移出到桌面"
                        className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/15 hover:text-slate-900 dark:hover:text-white transition-colors"
                      >
                        <ArrowUpFromLine className="w-3 h-3" />
                      </button>
                      {entry.type === 'site' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditSite(entry, folder.id);
                          }}
                          title="编辑网页"
                          className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/15 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteItemInFolder(folder.id, entry.id);
                        }}
                        title={entry.type === 'folder' ? '删除子文件夹' : '删除网页'}
                        className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/15 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        entry.type === 'folder'
                          ? onSelectFolder(entry.id)
                          : handleOpenSite(entry)
                      }
                      className="flex flex-col items-center w-full mt-1 focus-visible:outline-none"
                    >
                      {entry.type === 'folder' ? (
                        <div className="w-12 h-12 rounded-2xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <Folder className="w-6 h-6" />
                        </div>
                      ) : (
                        <SiteIcon
                          title={entry.title}
                          url={entry.url}
                          accentColor={entry.accentColor}
                          size="md"
                        />
                      )}
                      <span className="mt-2.5 text-xs font-medium truncate w-full text-center">
                        {entry.type === 'folder' ? entry.name : entry.title}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500 truncate w-full text-center tabular-nums">
                        {entry.type === 'folder'
                          ? `${entry.items.length} 项`
                          : extractDomain(entry.url)}
                      </span>
                    </button>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-200/70 dark:border-white/10 bg-slate-50/60 dark:bg-black/20 text-xs shrink-0">
          <span className="text-slate-500 dark:text-slate-400">
            提示：可拖拽调整顺序，或将图标拖入子文件夹
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenFavoritesForFolder(folder.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors"
              title="从收藏夹选择网页添加到当前文件夹"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>从收藏夹添加</span>
            </button>
            <button
              type="button"
              onClick={() => onDissolveFolder(folder.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              title="移除文件夹，将其中的内容保留到上一级"
            >
              <FolderMinus className="w-3.5 h-3.5" />
              <span>解散文件夹</span>
            </button>
            {confirmDelete ? (
              <button
                type="button"
                onClick={() => onDeleteFolder(folder.id)}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors font-medium"
              >
                确认删除（含内含内容）
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除文件夹</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
