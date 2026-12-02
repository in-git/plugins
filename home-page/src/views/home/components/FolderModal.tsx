import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpFromLine,
  Check,
  ChevronRight,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { FolderItem, WebSiteItem } from '../../../types';
import { normalizeUrl } from '../../../utils/url';
import { ItemTileActionButton } from '../../../components/ItemTileCard';
import { DesktopTile, FolderTilePreview } from '../../../components/DesktopTile';
import { HintTooltip } from '../../../components/ui';

const FOLDER_ITEM_DND_MIME = 'application/x-wenlong-folder-item';

interface FolderModalProps {
  folder: FolderItem;
  breadcrumbs: FolderItem[];
  openInNewTab: boolean;
  isLightSurface: boolean;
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
  onDeleteItemInFolder: (folderId: string, itemId: string) => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  folder,
  breadcrumbs,
  openInNewTab,
  isLightSurface,
  onClose,
  onSelectFolder,
  onRenameFolder,
  onReorderInFolder,
  onMoveItemIntoFolder,
  onMoveItemOutToDesktop,
  onDeleteItemInFolder,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(folder.name);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    mode: 'before' | 'after' | 'inside';
  } | null>(null);
  const [isDraggingOut, setIsDraggingOut] = useState(false);
  const draggedIdRef = useRef<string | null>(null);
  const dropTargetRef = useRef<{ id: string; mode: 'before' | 'after' | 'inside' } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const updateDraggedId = (id: string | null) => {
    draggedIdRef.current = id;
    setDraggedId(id);
  };

  const updateDropTarget = (target: { id: string; mode: 'before' | 'after' | 'inside' } | null) => {
    dropTargetRef.current = target;
    setDropTarget(target);
  };

  useEffect(() => {
    setDraftName(folder.name);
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
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes(FOLDER_ITEM_DND_MIME)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          setIsDraggingOut(true);
        }
      }}
      onDrop={(e) => {
        setIsDraggingOut(false);
        if (e.defaultPrevented) return;
        const itemId = e.dataTransfer.getData(FOLDER_ITEM_DND_MIME);
        if (!itemId) return;
        e.preventDefault();
        e.stopPropagation();
        onMoveItemOutToDesktop(itemId);
        updateDraggedId(null);
        updateDropTarget(null);
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: isDraggingOut ? 0.1 : 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          setIsDraggingOut(false);
          e.stopPropagation();
        }}
        onDrop={(e) => {
          setIsDraggingOut(false);
          e.stopPropagation();
        }}
        className="w-[min(90vw,96vh)] h-[min(60vh,56.3vw)] max-h-[90vh] rounded-3xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-[var(--app-dark-text)] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-slate-200/70 dark:border-[var(--app-dark-border)] shrink-0 bg-slate-50/90 dark:bg-slate-950/50">
          {breadcrumbs.length > 1 && (
            <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mb-3 overflow-x-auto">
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
                          ? 'font-medium text-slate-800 dark:text-[var(--app-dark-text)] cursor-default'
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
                    className="px-3 py-1.5 text-lg font-semibold rounded-lg bg-slate-100 dark:bg-[var(--app-dark-surface-soft)] border border-blue-500/60 outline-none w-56"
                  />
                  <HintTooltip label="保存名称">
                    <button
                      type="button"
                      onClick={commitName}
                      className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </HintTooltip>
                </div>
              ) : (
                <HintTooltip label="点击重命名文件夹">
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="group flex items-center gap-2 text-left min-w-0 hover:opacity-80 transition-opacity"
                  >
                    <h2 className="text-lg font-semibold tracking-tight truncate">{folder.name}</h2>
                    <Pencil className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
                  </button>
                </HintTooltip>
              )}
              <span className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] tabular-nums shrink-0">
                · {folder.items.length} 项
              </span>
            </div>

            <HintTooltip label="关闭文件夹">
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/70 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors"
                aria-label="关闭文件夹"
              >
                <X className="w-4 h-4" />
              </button>
            </HintTooltip>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto desk-scroll p-6">
          {folder.items.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                当前文件夹为空，你可以从桌面拖入网页或文件夹。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-8 gap-y-10 justify-items-center">
              {folder.items.map((entry, index) => {
                const isDragging = draggedId === entry.id;
                const isTarget = dropTarget?.id === entry.id;
                const isInsideTarget = isTarget && dropTarget?.mode === 'inside';

                return (
                  <motion.div
                    key={entry.id || `folder-item-${index}`}
                    layout
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    draggable
                    onDragStartCapture={(e) => {
                      setIsDraggingOut(false);
                      updateDraggedId(entry.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', entry.id);
                      e.dataTransfer.setData(FOLDER_ITEM_DND_MIME, entry.id);
                    }}
                    onDragOverCapture={(e) => {
                      e.preventDefault();
                      const sourceId = draggedIdRef.current;
                      if (!sourceId || sourceId === entry.id) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relX = (e.clientX - rect.left) / rect.width;
                      if (entry.type === 'folder' && relX > 0.18 && relX < 0.82) {
                        updateDropTarget({ id: entry.id, mode: 'inside' });
                      } else {
                        updateDropTarget({
                          id: entry.id,
                          mode: relX < 0.5 ? 'before' : 'after',
                        });
                      }
                    }}
                    onDropCapture={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const sourceId =
                        draggedIdRef.current || e.dataTransfer.getData(FOLDER_ITEM_DND_MIME);
                      if (sourceId && sourceId !== entry.id) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const relX = (e.clientX - rect.left) / rect.width;
                        if (entry.type === 'folder' && relX > 0.18 && relX < 0.82) {
                          onMoveItemIntoFolder(sourceId, entry.id);
                        } else {
                          onReorderInFolder(
                            folder.id,
                            sourceId,
                            entry.id,
                            relX < 0.5 ? 'before' : 'after'
                          );
                        }
                      }
                      updateDraggedId(null);
                      updateDropTarget(null);
                    }}
                    onDragEndCapture={() => {
                      setIsDraggingOut(false);
                      updateDraggedId(null);
                      updateDropTarget(null);
                    }}
                    className={`group relative ${isDragging ? 'opacity-35 scale-95' : ''}`}
                  >
                    <DesktopTile
                      title={entry.type === 'folder' ? entry.name : entry.title}
                      count={entry.type === 'folder' ? entry.items.length : undefined}
                      isLightSurface={isLightSurface}
                      isInsideTarget={isInsideTarget}
                      tooltip={entry.type === 'site' ? `${entry.title} — ${entry.url}` : entry.name}
                      onOpen={() =>
                        entry.type === 'folder'
                          ? onSelectFolder(entry.id)
                          : handleOpenSite(entry)
                      }
                      dragCursor
                      icon={
                        entry.type === 'folder' ? <FolderTilePreview folder={entry} /> : undefined
                      }
                      site={entry.type === 'site' ? entry : undefined}
                      indicators={
                        <>
                          {isTarget && dropTarget?.mode === 'before' && (
                            <div className="absolute -left-1.5 top-1 bottom-1 w-1 rounded-full bg-blue-500 pointer-events-none" />
                          )}
                          {isTarget && dropTarget?.mode === 'after' && (
                            <div className="absolute -right-1.5 top-1 bottom-1 w-1 rounded-full bg-blue-500 pointer-events-none" />
                          )}
                        </>
                      }
                      actions={
                        <>
                          <ItemTileActionButton
                            className="h-6 w-6"
                            label="发送到桌面"
                            onClick={() => onMoveItemOutToDesktop(entry.id)}
                          >
                            <ArrowUpFromLine className="w-3.5 h-3.5" />
                          </ItemTileActionButton>
                          <ItemTileActionButton
                            className="h-6 w-6"
                            label={entry.type === 'folder' ? '删除子文件夹' : '删除网页'}
                            tone="danger"
                            onClick={() => onDeleteItemInFolder(folder.id, entry.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </ItemTileActionButton>
                        </>
                      }
                    />
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
