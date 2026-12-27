import React from 'react';
import { motion } from 'motion/react';
import { DragDropProvider, PointerSensor } from '@dnd-kit/react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { Bookmark, Maximize2, Minimize2, Square, X } from 'lucide-react';
import { Button, HintTooltip } from '../../../components/ui';
import { FavoritesContent } from '../favorites/FavoritesContent';
import { FavoritesDialogs } from '../favorites/FavoritesDialogs';
import { FavoritesSidebar } from '../favorites/FavoritesSidebar';
import { FavoritesToolbar } from '../favorites/FavoritesToolbar';
import { FavoritesModalProps, FavoritesModalSize } from '../favorites/types';
import { useFavoritesController } from '../favorites/useFavoritesController';

const FAVORITES_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: (event) =>
      Boolean((event.target as HTMLElement | null)?.closest('[data-no-drag]')),
  }),
];

interface FavoritesDragEventLike {
  nativeEvent?: Event;
  operation: { position: { current: { x: number; y: number } } };
}

const getDragCoordinates = (event: FavoritesDragEventLike) => {
  const native = event.nativeEvent as MouseEvent | undefined;
  if (native && typeof native.clientX === 'number' && typeof native.clientY === 'number') {
    return { x: native.clientX, y: native.clientY };
  }
  return { x: event.operation.position.current.x, y: event.operation.position.current.y };
};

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

export const FavoritesModal: React.FC<FavoritesModalProps> = (props) => {
  const controller = useFavoritesController(props);
  const {
    onClose,
    draggingBookmark,
    modalRef,
    dragEndAtRef,
    handleFavoritesDragStart,
    handleFavoritesDragMove,
    handleFavoritesDragEnd,
    modalSize,
    cycleModalSize,
  } = controller;
  const sizeMeta = MODAL_SIZE_META[modalSize];

  return (
    <DragDropProvider
      sensors={FAVORITES_SENSORS}
      onDragStart={handleFavoritesDragStart}
      onDragMove={(event) => {
        const { x, y } = getDragCoordinates(event);
        handleFavoritesDragMove(x, y);
      }}
      onDragEnd={(event) => {
        const sourceId = event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const { x, y } = getDragCoordinates(event);
        handleFavoritesDragEnd(sourceId, x, y, event.canceled);
      }}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={() => {
          if (Date.now() - dragEndAtRef.current >= 250) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 dark:bg-black/50 backdrop-blur-xs p-6"
      >
        {draggingBookmark && (
          <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs  shadow-xl">
            选座桌面或者侧边栏
          </div>
        )}
        <motion.div
          ref={modalRef}
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className={`${MODAL_SIZE_CLASSES[modalSize]} transition-[width,height] duration-200 ease-out flex flex-col rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)] backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.18)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)] overflow-hidden text-[var(--app-modal-text)]`}
        >
          <div className="flex items-center justify-between px-6 py-2 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Bookmark className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base  tracking-tight">收藏夹</h2>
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
                aria-label="关闭收藏夹"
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

      <FavoritesDialogs controller={controller} />
    </DragDropProvider>
  );
};
