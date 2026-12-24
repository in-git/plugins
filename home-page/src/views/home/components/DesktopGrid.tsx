import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  Image as ImageIcon,
  SlidersHorizontal,
  UserRound,
  Wrench,
} from 'lucide-react';
import {
  DesktopItem,
  GridDensity,
  SystemActionItem,
  SystemActionKind,
  WebSiteItem,
} from '../../../types';
import { DesktopTile, FolderTilePreview } from '../../../components/DesktopTile';
import { normalizeUrl } from '../../../utils/url';

interface DesktopGridProps {
  items: DesktopItem[];
  density: GridDensity;
  openInNewTab: boolean;
  isLightSurface: boolean;
  onReorderItems: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onMoveItemToFolder: (itemId: string, folderId: string) => void;
  onOpenFolder: (folderId: string) => void;
  onTriggerAction: (action: SystemActionKind) => void;
  onContextMenuItem: (e: React.MouseEvent, item: DesktopItem) => void;
  onMoreClickItem: (e: React.MouseEvent, item: DesktopItem) => void;
}

type DropTarget = {
  id: string;
  mode: 'before' | 'after' | 'inside';
} | null;

const LONG_PRESS_MS = 450;

const DENSITY_GRID: Record<GridDensity, string> = {
  compact: 'grid-cols-6 xl:grid-cols-8 gap-x-4 gap-y-5',
  comfortable: 'grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-x-6 gap-y-7',
  spacious: 'grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-8 gap-y-8',
};

const ACTION_VISUALS: Record<
  SystemActionKind,
  { Icon: React.ComponentType<{ className?: string }>; bgClass: string }
> = {
  favorites: {
    Icon: Bookmark,
    bgClass: 'bg-blue-600 text-white',
  },
  toolbox: {
    Icon: Wrench,
    bgClass: 'bg-teal-600 text-white',
  },
  wallpaper: {
    Icon: ImageIcon,
    bgClass: 'bg-indigo-600 text-white',
  },
  settings: {
    Icon: SlidersHorizontal,
    bgClass: 'bg-slate-700 text-white',
  },
  profile: {
    Icon: UserRound,
    bgClass: 'bg-violet-600 text-white',
  },
};

export const DesktopGrid: React.FC<DesktopGridProps> = ({
  items,
  density,
  openInNewTab,
  isLightSurface,
  onReorderItems,
  onMoveItemToFolder,
  onOpenFolder,
  onTriggerAction,
  onContextMenuItem,
  onMoreClickItem,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget>(null);
  const draggedIdRef = useRef<string | null>(null);
  const suppressClickRef = useRef(false);

  const pressTimerRef = useRef<number | null>(null);
  const suppressTimerRef = useRef<number | null>(null);
  const dropTargetRef = useRef<DropTarget>(null);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    },
    [],
  );

  const finishPointerDrag = (commit: boolean) => {
    const sourceId = draggedIdRef.current;
    const target = dropTargetRef.current;

    if (commit && sourceId && target?.id && sourceId !== target.id) {
      const targetItem = items.find((it) => it.id === target.id) || null;
      if (target.mode === 'inside' && targetItem?.type === 'folder') {
        onMoveItemToFolder(sourceId, target.id);
      } else {
        onReorderItems(sourceId, target.id, target.mode === 'after' ? 'after' : 'before');
      }
    }

    clearPressTimer();
    draggedIdRef.current = null;
    dropTargetRef.current = null;
    setDraggedId(null);
    setDropTarget(null);

    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 200);
  };

  const handlePointerDown = (e: React.PointerEvent, item: DesktopItem) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-no-drag]')) return;
    clearPressTimer();
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
    suppressClickRef.current = false;
    dropTargetRef.current = null;

    const target = e.currentTarget as HTMLElement;
    const pointerId = e.pointerId;
    pressTimerRef.current = window.setTimeout(() => {
      if (!target.isConnected) return;
      suppressClickRef.current = true;
      draggedIdRef.current = item.id;
      dropTargetRef.current = null;
      setDraggedId(item.id);
      setDropTarget(null);
      target.setPointerCapture?.(pointerId);
      pressTimerRef.current = null;
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const sourceId = draggedIdRef.current;
    if (!sourceId) return;
    e.preventDefault();

    const element = document.elementFromPoint(e.clientX, e.clientY);
    const tile = element?.closest('[data-tile-id]') as HTMLElement | null;
    const targetId = tile?.dataset.tileId;
    if (!targetId || targetId === sourceId) {
      dropTargetRef.current = null;
      setDropTarget(null);
      return;
    }

    const targetItem = items.find((it) => it.id === targetId) || null;
    if (!targetItem) {
      dropTargetRef.current = null;
      setDropTarget(null);
      return;
    }

    const rect = tile!.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const sourceItem = items.find((it) => it.id === sourceId) || null;
    const canDropIntoFolder =
      (sourceItem?.type === 'site' || sourceItem?.type === 'folder') &&
      targetItem.type === 'folder' &&
      relX > 0.15 &&
      relX < 0.85;
    const next: DropTarget = canDropIntoFolder
      ? { id: targetId, mode: 'inside' }
      : { id: targetId, mode: relX < 0.5 ? 'before' : 'after' };

    dropTargetRef.current = next;
    setDropTarget(next);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    finishPointerDrag(true);
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    finishPointerDrag(false);
  };

  const handleOpenSite = (site: WebSiteItem) => {
    const url = normalizeUrl(site.url);
    if (openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  const handleItemClick = (item: DesktopItem) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (item.type === 'folder') {
      onOpenFolder(item.id);
    } else if (item.type === 'site') {
      handleOpenSite(item);
    } else {
      onTriggerAction(item.action);
    }
  };

  const renderActionIcon = (item: SystemActionItem) => {
    const { Icon, bgClass } = ACTION_VISUALS[item.action];
    return (
      <div
        className={`w-[90%] h-[90%]  rounded-2xl flex items-center justify-center shadow-sm ${bgClass}`}
      >
        <Icon className="w-[42%] h-[42%] stroke-[1.9]" />
      </div>
    );
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-6">
      <div className={`grid ${DENSITY_GRID[density]} items-start justify-items-center`}>
        {items.map((item, index) => {
          const isDragging = draggedId === item.id;
          const isTarget = dropTarget?.id === item.id;
          const isInsideTarget = isTarget && dropTarget?.mode === 'inside';
          const itemLabel = item.type === 'folder' ? item.name : item.title;

          return (
            <motion.div
              key={item.id || `desktop-item-${index}`}
              layout
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              data-tile-id={item.id}
              onPointerDown={(e) => handlePointerDown(e, item)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onContextMenu={(e) => {
                if (item.type === 'action') return;
                e.preventDefault();
                e.stopPropagation();
                onContextMenuItem(e, item);
              }}
              className={`relative transition-opacity duration-150 ${
                isDragging ? 'cursor-grabbing opacity-35 scale-95' : 'cursor-pointer opacity-100'
              }`}
            >
              <DesktopTile
                title={itemLabel}
                count={item.type === 'folder' ? item.items.length : undefined}
                isLightSurface={isLightSurface}
                isInsideTarget={isInsideTarget}
                onOpen={() => handleItemClick(item)}
                tooltip={item.type === 'site' ? item.title : itemLabel}
                onMore={item.type !== 'action' ? (e) => onMoreClickItem(e, item) : undefined}
                icon={
                  item.type === 'folder'
                    ? <FolderTilePreview folder={item} isLightSurface={isLightSurface} />
                    : item.type === 'action'
                      ? renderActionIcon(item)
                      : undefined
                }
                site={item.type === 'site' ? item : undefined}
                indicators={
                  <>
                    {isTarget && dropTarget?.mode === 'before' && (
                      <div className="absolute -left-2.5 top-2 bottom-7 w-1 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.75)] pointer-events-none z-20" />
                    )}
                    {isTarget && dropTarget?.mode === 'after' && (
                      <div className="absolute -right-2.5 top-2 bottom-7 w-1 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.75)] pointer-events-none z-20" />
                    )}
                  </>
                }
              />
            </motion.div>
          );
        })}
      </div>

    </div>
  );
};
