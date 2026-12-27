import React, { useCallback, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  DragDropProvider,
  DragOverlay,
  PointerSensor,
  useDragDropManager,
} from '@dnd-kit/react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { Bookmark, Cloud, Folder, Maximize2, Minimize2, Square, X } from 'lucide-react';
import { SiteIcon } from '../../../components/SiteIcon';
import { Button, HintTooltip } from '../../../components/ui';
import { FavoritesContent } from '../favorites/FavoritesContent';
import { FavoritesDialogs } from '../favorites/FavoritesDialogs';
import { FavoritesSidebar } from '../favorites/FavoritesSidebar';
import { FavoritesToolbar } from '../favorites/FavoritesToolbar';
import { FavoritesModalProps, FavoritesModalSize } from '../favorites/types';
import { useFavoritesController } from '../favorites/useFavoritesController';
import { parseFavoritesDragId } from '../favorites/utils';

const FAVORITES_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: (event) =>
      Boolean((event.target as HTMLElement | null)?.closest('[data-no-drag]')),
  }),
];

export const MODAL_SIZE_CLASSES: Record<FavoritesModalSize, string> = {
  small: 'w-[min(68vw,860px)] h-[min(62vh,560px)]',
  medium: 'w-[min(82vw,1100px)] h-[min(74vh,700px)]',
  large: 'w-[min(92vw,150vh)] h-[min(82vh,62vw)] max-h-[90vh]',
};

export const MODAL_SIZE_META: Record<FavoritesModalSize, { label: string; icon: React.ReactNode }> = {
  small: { label: '小窗口', icon: <Minimize2 className="w-4 h-4" /> },
  medium: { label: '中窗口', icon: <Square className="w-4 h-4" /> },
  large: { label: '大窗口', icon: <Maximize2 className="w-4 h-4" /> },
};

type FavoritesManager = ReturnType<typeof useDragDropManager>;

const DragManagerBridge: React.FC<{ onManager: (manager: FavoritesManager) => void }> = ({
  onManager,
}) => {
  const manager = useDragDropManager();
  useEffect(() => {
    onManager(manager);
    return () => onManager(null);
  }, [manager, onManager]);
  return null;
};

export const FavoritesModal: React.FC<FavoritesModalProps> = (props) => {
  const controller = useFavoritesController(props);
  const {
    mode,
    onClose,
    modalRef,
    dragEndAtRef,
    handleFavoritesDragEnd,
    modalSize,
    cycleModalSize,
    folderById,
    bookmarks,
    isBookmarkAdded,
    isFolderAdded,
    onAddToDesktop,
    addFolderToDesktop,
  } = controller;
  const { onHandoffDesktopItem } = props;
  const managerRef = useRef<FavoritesManager>(null);
  const handedOffRef = useRef(false);
  const setManager = useCallback((manager: FavoritesManager) => {
    managerRef.current = manager;
  }, []);
  const sizeMeta = MODAL_SIZE_META[modalSize];

  const renderDragOverlay = (source: { id: string | number }) => {
    const parsed = parseFavoritesDragId(source.id);
    if (!parsed) return null;
    const folder = parsed.type === 'folder' ? folderById.get(parsed.key) : undefined;
    const bookmark = parsed.type === 'bookmark'
      ? bookmarks.find((bm) => bm.id === parsed.key)
      : undefined;
    const label = folder?.name ?? bookmark?.title;
    if (!label) return null;
    return (
      <div className="flex items-center gap-2.5 max-w-[280px] px-3 py-2 rounded-xl border border-blue-500/30 bg-transparent shadow-xl text-sm">
        {bookmark ? (
          <SiteIcon title={bookmark.title} url={bookmark.url} size="sm" />
        ) : (
          <Folder className="w-4 h-4 text-amber-500 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </div>
    );
  };

  return (
    <DragDropProvider
      sensors={FAVORITES_SENSORS}
      onDragStart={() => {
        handedOffRef.current = false;
      }}
      onDragMove={(event) => {
        if (handedOffRef.current || !onHandoffDesktopItem) return;
        const sourceId = event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const parsed = sourceId ? parseFavoritesDragId(sourceId) : null;
        if (parsed?.type !== 'bookmark' && parsed?.type !== 'folder') return;
        const native = event.nativeEvent as PointerEvent | undefined;
        const x = native?.clientX ?? event.operation.position.current.x;
        const y = native?.clientY ?? event.operation.position.current.y;
        const rect = modalRef.current?.getBoundingClientRect();
        if (!rect || x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return;
        let itemId: string | null = null;
        if (parsed.type === 'bookmark') {
          const bm = bookmarks.find((item) => item.id === parsed.key);
          if (!bm || isBookmarkAdded(bm)) return;
          itemId = onAddToDesktop(bm, null);
        } else {
          const node = folderById.get(parsed.key);
          if (!node || isFolderAdded(parsed.key)) return;
          itemId = addFolderToDesktop(node);
        }
        handedOffRef.current = true;
        managerRef.current?.actions.stop({ canceled: true });
        onHandoffDesktopItem(itemId, x, y, native?.pointerId ?? 1);
      }}
      onDragEnd={(event) => {
        if (handedOffRef.current) {
          handedOffRef.current = false;
          return;
        }
        const sourceId = event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const targetId = event.operation.target?.id != null ? String(event.operation.target.id) : null;
        const native = event.nativeEvent as MouseEvent | undefined;
        const x = native?.clientX ?? event.operation.position.current.x;
        const y = native?.clientY ?? event.operation.position.current.y;
        handleFavoritesDragEnd(sourceId, targetId, x, y, event.canceled);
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
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`${MODAL_SIZE_CLASSES[modalSize]} transition-[width,height] duration-200 ease-out flex flex-col rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_80px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden text-[var(--app-modal-text)]`}
        >
          <div className="flex items-center justify-between px-6 py-2 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                {mode === 'cloud' ? <Cloud className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              </div>
              <div>
                <h2 className="text-base  tracking-tight">
                  {mode === 'cloud' ? '云端收藏夹' : '收藏夹'}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <HintTooltip label={`${sizeMeta.label} `} side="bottom">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`切换窗口大小，当前${sizeMeta.label}`}
                  onClick={cycleModalSize}
                  className="text-slate-500 dark:text-[var(--app-dark-muted)]"
                >
                  {sizeMeta.icon}
                </Button>
              </HintTooltip>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={mode === 'cloud' ? '关闭云端收藏夹' : '关闭收藏夹'}
                onClick={onClose}
                className="text-slate-500 dark:text-[var(--app-dark-muted)]"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 flex min-h-0">
            <FavoritesSidebar controller={controller} />
            <div className="flex-1 flex flex-col min-w-0">
              <FavoritesToolbar controller={controller} />
              <FavoritesContent controller={controller} />
            </div>
          </div>
        </motion.div>
      </motion.div>

      <DragOverlay>{(source) => renderDragOverlay(source)}</DragOverlay>
      <FavoritesDialogs controller={controller} />
    </DragDropProvider>
  );
};
