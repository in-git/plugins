import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  Folder,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DragDropProvider,
  DragOverlay,
  PointerSensor,
  useDragDropManager,
  useDroppable,
} from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { FolderItem, WebSiteItem } from '../../../types';
import { normalizeUrl } from '../../../utils/url';
import { ItemTileActionButton } from '../../../components/ItemTileCard';
import { DesktopTile, FolderTilePreview } from '../../../components/DesktopTile';
import { SiteIcon } from '../../../components/SiteIcon';
import { Button, HintTooltip } from '../../../components/ui';
import { FavoritesModalSize } from '../favorites/types';
import { loadModalSize, nextModalSize, saveModalSize } from '../favorites/utils';
import { MODAL_SIZE_CLASSES, MODAL_SIZE_META } from './FavoritesModal';

type FolderEntry = FolderItem['items'][number];

const FOLDER_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: (event) =>
      Boolean((event.target as HTMLElement | null)?.closest('[data-no-drag]')),
  }),
];

const FOLDER_ITEM_FOLDER_DRAG_PREFIX = 'folder-item-folder:';
const FOLDER_ITEM_SITE_DRAG_PREFIX = 'folder-item-site:';
const FOLDER_ITEM_CONTAINER_DROP_PREFIX = 'folder-item-container:';

const FOLDER_DRAG_TYPE_FOLDER = 'folder-drag-folder';
const FOLDER_DRAG_TYPE_SITE = 'folder-drag-site';

type FolderDragId =
  | { kind: 'folder'; key: string }
  | { kind: 'site'; key: string }
  | { kind: 'container'; key: string };

const encodeFolderDragId = (prefix: string, key: string) => `${prefix}${key}`;

const parseFolderDragId = (id: string | number | null | undefined): FolderDragId | null => {
  if (id == null) return null;
  const raw = String(id);
  if (raw.startsWith(FOLDER_ITEM_FOLDER_DRAG_PREFIX)) {
    return { kind: 'folder', key: raw.slice(FOLDER_ITEM_FOLDER_DRAG_PREFIX.length) };
  }
  if (raw.startsWith(FOLDER_ITEM_SITE_DRAG_PREFIX)) {
    return { kind: 'site', key: raw.slice(FOLDER_ITEM_SITE_DRAG_PREFIX.length) };
  }
  if (raw.startsWith(FOLDER_ITEM_CONTAINER_DROP_PREFIX)) {
    return { kind: 'container', key: raw.slice(FOLDER_ITEM_CONTAINER_DROP_PREFIX.length) };
  }
  return null;
};

type FolderDragManager = ReturnType<typeof useDragDropManager>;

const DragManagerBridge: React.FC<{ onManager: (manager: FolderDragManager) => void }> = ({
  onManager,
}) => {
  const manager = useDragDropManager();
  useEffect(() => {
    onManager(manager);
    return () => onManager(null);
  }, [manager, onManager]);
  return null;
};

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
  onHandoffDesktopItem?: (
    itemId: string,
    clientX: number,
    clientY: number,
    pointerId: number,
  ) => void;
  onDeleteItemInFolder: (folderId: string, itemId: string) => void;
}

interface DraggableFolderItemProps {
  entry: FolderEntry;
  index: number;
  group: string;
  isLightSurface: boolean;
  onOpen: () => void;
  onMoveOut: () => void;
  onDelete: () => void;
}

const DraggableFolderItem: React.FC<DraggableFolderItemProps> = ({
  entry,
  index,
  group,
  isLightSurface,
  onOpen,
  onMoveOut,
  onDelete,
}) => {
  const isFolder = entry.type === 'folder';
  const dragId = encodeFolderDragId(
    isFolder ? FOLDER_ITEM_FOLDER_DRAG_PREFIX : FOLDER_ITEM_SITE_DRAG_PREFIX,
    entry.id,
  );
  const dropId = encodeFolderDragId(FOLDER_ITEM_CONTAINER_DROP_PREFIX, entry.id);
  const {
    ref: sortableRef,
    isDragging,
    isDropTarget: isSortTarget,
  } = useSortable({
    id: dragId,
    index,
    group: `${group}:${isFolder ? 'folder' : 'site'}`,
    type: isFolder ? FOLDER_DRAG_TYPE_FOLDER : FOLDER_DRAG_TYPE_SITE,
    accept: isFolder ? FOLDER_DRAG_TYPE_FOLDER : FOLDER_DRAG_TYPE_SITE,
  });
  const { ref: containerRef, isDropTarget: isContainerTarget } = useDroppable({
    id: dropId,
    accept: FOLDER_DRAG_TYPE_SITE,
    disabled: !isFolder,
  });
  const highlighted = isSortTarget || isContainerTarget;

  return (
    <div
      ref={(node) => {
        sortableRef(node);
        containerRef(node);
      }}
      className={`group relative rounded-xl transition-colors ${
        isDragging ? 'cursor-grabbing opacity-50' : 'cursor-pointer'
      } ${highlighted ? 'bg-blue-500/10' : ''}`}
    >
      <DesktopTile
        title={entry.type === 'folder' ? entry.name : entry.title}
        count={entry.type === 'folder' ? entry.items.length : undefined}
        isLightSurface={isLightSurface}
        tooltip={entry.type === 'site' ? entry.title : entry.name}
        onOpen={onOpen}
        dragging={isDragging}
        icon={
          entry.type === 'folder' ? (
            <FolderTilePreview folder={entry} isLightSurface={isLightSurface} />
          ) : undefined
        }
        site={entry.type === 'site' ? entry : undefined}
        actions={
          <>
            <ItemTileActionButton
              className="h-6 w-6"
              label="发送到桌面"
              onClick={onMoveOut}
            >
              <Plus className="w-3.5 h-3.5" />
            </ItemTileActionButton>
            <ItemTileActionButton
              className="h-6 w-6"
              label={entry.type === 'folder' ? '删子文件夹' : '删除网页'}
              tone="danger"
              onClick={onDelete}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </ItemTileActionButton>
          </>
        }
      />
    </div>
  );
};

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
  onHandoffDesktopItem,
  onDeleteItemInFolder,
}) => {
  const [modalSize, setModalSize] = useState<FavoritesModalSize>(loadModalSize);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(folder.name);
  const dragEndAtRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const folderRef = useRef(folder);
  folderRef.current = folder;
  const managerRef = useRef<FolderDragManager>(null);
  const handedOffRef = useRef(false);
  const setManager = useCallback((manager: FolderDragManager) => {
    managerRef.current = manager;
  }, []);

  const sortIndexes = useMemo(() => {
    const map = new Map<string, number>();
    let folderIndex = 0;
    let siteIndex = 0;
    for (const entry of folder.items) {
      map.set(entry.id, entry.type === 'folder' ? folderIndex++ : siteIndex++);
    }
    return map;
  }, [folder.items]);

  useEffect(() => saveModalSize(modalSize), [modalSize]);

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

  const handleOpenEntry = (entry: FolderEntry) => {
    if (Date.now() - dragEndAtRef.current < 250) return;
    if (entry.type === 'folder') {
      onSelectFolder(entry.id);
    } else {
      handleOpenSite(entry);
    }
  };

  const isInsideModal = (clientX: number, clientY: number) => {
    const rect = modalRef.current?.getBoundingClientRect();
    return Boolean(
      rect &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
    );
  };

  const renderDragOverlay = (source: { id: string | number }) => {
    const parsed = parseFolderDragId(source.id);
    const entry =
      parsed && parsed.kind !== 'container'
        ? folderRef.current.items.find((it) => it.id === parsed.key)
        : undefined;
    if (!entry) return null;
    const label = entry.type === 'folder' ? entry.name : entry.title;
    return (
      <div className="flex items-center gap-2.5 max-w-[280px] px-3 py-2 rounded-xl border border-blue-500/30 bg-transparent shadow-xl text-sm">
        {entry.type === 'site' ? (
          <SiteIcon title={entry.title} url={entry.url} size="sm" />
        ) : (
          <Folder className="w-4 h-4 text-amber-500 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </div>
    );
  };

  const sizeMeta = MODAL_SIZE_META[modalSize];

  return (
    <DragDropProvider
      sensors={FOLDER_SENSORS}
      onDragStart={() => {
        handedOffRef.current = false;
      }}
      onDragMove={(event) => {
        if (handedOffRef.current || !onHandoffDesktopItem) return;
        const source = parseFolderDragId(event.operation.source?.id);
        if (!source || source.kind === 'container') return;
        const native = event.nativeEvent as PointerEvent | undefined;
        const x = native?.clientX ?? event.operation.position.current.x;
        const y = native?.clientY ?? event.operation.position.current.y;
        if (isInsideModal(x, y)) return;
        handedOffRef.current = true;
        onMoveItemOutToDesktop(source.key);
        managerRef.current?.actions.stop({ canceled: true });
        onHandoffDesktopItem(source.key, x, y, native?.pointerId ?? 1);
      }}
      onDragEnd={(event) => {
        if (handedOffRef.current) {
          handedOffRef.current = false;
          return;
        }
        dragEndAtRef.current = Date.now();
        const source = parseFolderDragId(event.operation.source?.id);
        const target = parseFolderDragId(event.operation.target?.id);
        const native = event.nativeEvent as MouseEvent | undefined;
        const x = native?.clientX ?? event.operation.position.current.x;
        const y = native?.clientY ?? event.operation.position.current.y;

        if (event.canceled || !source || source.kind === 'container') return;

        if (!isInsideModal(x, y)) {
          onMoveItemOutToDesktop(source.key);
          return;
        }

        if (!target || target.key === source.key) return;

        if (target.kind === 'container') {
          onMoveItemIntoFolder(source.key, target.key);
        } else if (source.kind === target.kind) {
          const items = folderRef.current.items;
          const fromIndex = items.findIndex((it) => it.id === source.key);
          const toIndex = items.findIndex((it) => it.id === target.key);
          if (fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex) {
            onReorderInFolder(
              folderRef.current.id,
              source.key,
              target.key,
              fromIndex < toIndex ? 'after' : 'before',
            );
          }
        }
      }}
    >
      <DragManagerBridge onManager={setManager} />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={() => {
          if (Date.now() - dragEndAtRef.current >= 250) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 dark:bg-black/55 backdrop-blur-md p-6"
      >
        <motion.div
          ref={modalRef}
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`${MODAL_SIZE_CLASSES[modalSize]} transition-[width,height] duration-200 ease-out rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_80px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden text-[var(--app-modal-text)] flex flex-col`}
        >
          <div className="px-6 py-4 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]">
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
                      className="px-3 py-1.5 text-base  rounded-lg bg-slate-100 dark:bg-[var(--app-dark-surface-soft)] border border-blue-500/60 outline-none w-56"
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
                  <HintTooltip label="重命名">
                    <button
                      type="button"
                      onClick={() => setEditingName(true)}
                      className="group flex items-center gap-2 text-left min-w-0 hover:opacity-80 transition-opacity"
                    >
                      <h2 className="text-base  tracking-tight truncate">{folder.name}</h2>
                      <Pencil className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
                    </button>
                  </HintTooltip>
                )}
                <span className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] tabular-nums shrink-0">
                  {folder.items.length} 项
                </span>
              </div>

              <div className="flex items-center gap-1">
                <HintTooltip label={`${sizeMeta.label}`} side="bottom">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`切换窗口大小，当前${sizeMeta.label}`}
                    onClick={() => setModalSize(nextModalSize)}
                    className="text-slate-500 dark:text-[var(--app-dark-muted)]"
                  >
                    {sizeMeta.icon}
                  </Button>
                </HintTooltip>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="关闭文件夹"
                  onClick={onClose}
                  className="text-slate-500 dark:text-[var(--app-dark-muted)]"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {breadcrumbs.length > 1 && (
            <div className="px-6 py-2 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]">
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-[var(--app-dark-muted)] overflow-x-auto">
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
                            ? '  text-slate-800 dark:text-[var(--app-dark-text)] cursor-default'
                            : 'hover:text-blue-600 transition-colors'
                        }`}
                      >
                        {crumb.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto desk-scroll p-6">
            {folder.items.length === 0 ? (
              <div className="py-20 text-center">
                <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                  当前文件夹为空，你可以从桌面拖入网页或文件夹。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-8 gap-y-10 justify-items-center">
                {folder.items.map((entry, index) => (
                  <DraggableFolderItem
                    key={entry.id || `folder-item-${index}`}
                    entry={entry}
                    index={sortIndexes.get(entry.id) ?? index}
                    group={folder.id}
                    isLightSurface={isLightSurface}
                    onOpen={() => handleOpenEntry(entry)}
                    onMoveOut={() => onMoveItemOutToDesktop(entry.id)}
                    onDelete={() => onDeleteItemInFolder(folder.id, entry.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
      <DragOverlay>{(source) => renderDragOverlay(source)}</DragOverlay>
    </DragDropProvider>
  );
};
