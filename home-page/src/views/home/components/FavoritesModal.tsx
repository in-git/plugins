import React from 'react';
import { motion } from 'motion/react';
import { Bookmark, X } from 'lucide-react';
import { Button, HintTooltip } from '../../../components/ui';
import { FavoritesContent } from '../favorites/FavoritesContent';
import { FavoritesDialogs } from '../favorites/FavoritesDialogs';
import { FavoritesSidebar } from '../favorites/FavoritesSidebar';
import { FavoritesToolbar } from '../favorites/FavoritesToolbar';
import { BOOKMARK_DND_MIME, BOOKMARK_FOLDER_DND_MIME } from '../favorites/constants';
import { FavoritesModalProps } from '../favorites/types';
import { useFavoritesController } from '../favorites/useFavoritesController';

export const FavoritesModal: React.FC<FavoritesModalProps> = (props) => {
  const controller = useFavoritesController(props);
  const { onClose, draggingBookmark, handleOverlayDrop } = controller;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        onDragOver={(e) => {
          const types = Array.from(e.dataTransfer.types);
          if (types.includes(BOOKMARK_DND_MIME) || types.includes(BOOKMARK_FOLDER_DND_MIME)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={handleOverlayDrop}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-6"
      >
        {draggingBookmark && (
          <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium shadow-xl">
            选座桌面或者侧边栏
          </div>
        )}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          onDragOver={(e) => e.stopPropagation()}
          onDrop={(e) => e.stopPropagation()}
          className="w-[min(90vw,108.2vh)] h-[min(82vh,68.2vw)] max-h-[90vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-[var(--app-dark-text)]"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0 bg-slate-50/90 dark:bg-slate-950/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Bookmark className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold tracking-tight">文龙办公主页收藏夹</h2>
              </div>
            </div>
            <HintTooltip label="关闭收藏夹" side="bottom">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="关闭收藏夹"
                onClick={onClose}
                className="text-slate-500 dark:text-[var(--app-dark-muted)]"
              >
                <X className="w-4 h-4" />
              </Button>
            </HintTooltip>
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
    </>
  );
};
