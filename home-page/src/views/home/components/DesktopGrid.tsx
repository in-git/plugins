import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  Cloud,
  Image as ImageIcon,
  SlidersHorizontal,
  UserRound,
  Wrench,
} from 'lucide-react';
import {
  DragDropProvider,
  DragOverlay,
  PointerSensor,
  useDragDropManager,
  useDraggable,
  useDroppable,
} from '@dnd-kit/react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import {
  DesktopItem,
  GridDensity,
  SystemActionItem,
  SystemActionKind,
  WebSiteItem,
} from '../../../types';
import { DesktopTile, FolderTilePreview } from '../../../components/DesktopTile';
import { SiteIcon } from '../../../components/SiteIcon';
import { normalizeUrl } from '../../../utils/url';

export type DesktopDragHandoff = (
  itemId: string,
  clientX: number,
  clientY: number,
  pointerId: number,
) => void;

interface DesktopGridProps {
  onRegisterDragHandoff?: (fn: DesktopDragHandoff | null) => void;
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
};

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
  'cloud-favorites': {
    Icon: Cloud,
    bgClass: 'bg-sky-600 text-white',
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

const DESKTOP_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Delay({ value: 450, tolerance: 8 }),
      new PointerActivationConstraints.Distance({ value: 8 }),
    ],
    preventActivation: (event) =>
      Boolean((event.target as HTMLElement | null)?.closest('[data-no-drag]')),
  }),
];

const resolveDropTarget = (
  sourceId: string | null,
  target: { id: string | number; element?: Element } | null | undefined,
  clientX: number,
  items: DesktopItem[],
): DropTarget | null => {
  if (!sourceId || !target || !target.element) return null;
  const targetId = String(target.id);
  if (sourceId === targetId) return null;

  const sourceItem = items.find((it) => it.id === sourceId);
  const targetItem = items.find((it) => it.id === targetId);
  if (!sourceItem || !targetItem) return null;

  const rect = target.element.getBoundingClientRect();
  if (rect.width === 0) return null;
  const relX = (clientX - rect.left) / rect.width;
  const canDropIntoFolder =
    (sourceItem.type === 'site' || sourceItem.type === 'folder') &&
    targetItem.type === 'folder' &&
    relX > 0.15 &&
    relX < 0.85;

  return canDropIntoFolder
    ? { id: targetId, mode: 'inside' }
    : { id: targetId, mode: relX < 0.5 ? 'before' : 'after' };
};

const renderActionIcon = (item: SystemActionItem) => {
  const { Icon, bgClass } = ACTION_VISUALS[item.action];
  return (
    <div
      className={`w-[90%] h-[90%] rounded-2xl flex items-center justify-center shadow-sm ${bgClass}`}
    >
      <Icon className="w-[42%] h-[42%] stroke-[1.9]" />
    </div>
  );
};

const DragMirror: React.FC<{ item: DesktopItem; isLightSurface: boolean }> = ({
  item,
  isLightSurface,
}) => {
  const label = item.type === 'folder' ? item.name : item.title;
  const icon =
    item.type === 'site' ? (
      <SiteIcon title={item.title} url={item.url} size="lg" />
    ) : item.type === 'folder' ? (
      <FolderTilePreview folder={item} isLightSurface={isLightSurface} />
    ) : (
      renderActionIcon(item)
    );
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1 rounded-xl border border-blue-500/30 bg-transparent shadow-xl px-1 pointer-events-none">
      <div className="w-14 h-14 flex items-center justify-center">{icon}</div>
      <span className="w-full text-center text-[11px] truncate">{label}</span>
    </div>
  );
};

interface DraggableTileProps {
  item: DesktopItem;
  isLightSurface: boolean;
  dropMode: DropTarget['mode'] | undefined;
  onClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onMoreClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const DraggableTile: React.FC<DraggableTileProps> = ({
  item,
  isLightSurface,
  dropMode,
  onClick,
  onContextMenu,
  onMoreClick,
}) => {
  const { ref: draggableRef, isDragging } = useDraggable({ id: item.id });
  const { ref: droppableRef, isDropTarget } = useDroppable({ id: item.id });
  const itemLabel = item.type === 'folder' ? item.name : item.title;
  const hint = isDropTarget ? dropMode : undefined;

  return (
    <motion.div
      layout={!isDragging}
      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
      ref={(node) => {
        draggableRef(node);
        droppableRef(node);
      }}
      className={`relative ${isDragging ? 'opacity-40' : ''}`}
    >
      <DesktopTile
        title={itemLabel}
        count={item.type === 'folder' ? item.items.length : undefined}
        isLightSurface={isLightSurface}
        isInsideTarget={hint === 'inside'}
        onOpen={onClick}
        onContextMenu={onContextMenu}
        tooltip={item.type === 'site' ? item.title : itemLabel}
        onMore={item.type !== 'action' ? onMoreClick : undefined}
        icon={
          item.type === 'folder' ? (
            <FolderTilePreview folder={item} isLightSurface={isLightSurface} />
          ) : item.type === 'action' ? (
            renderActionIcon(item)
          ) : undefined
        }
        site={item.type === 'site' ? item : undefined}
        indicators={
          hint === 'before' || hint === 'after' ? (
            <span
              className={`absolute top-2 bottom-7 w-1.5 rounded-full border border-slate-900/50 bg-[var(--app-accent)] dark:border-white/60 pointer-events-none z-20 ${
                hint === 'before' ? '-left-2.5' : '-right-2.5'
              }`}
            />
          ) : undefined
        }
      />
    </motion.div>
  );
};

const DragHandoffBridge: React.FC<{
  register?: (fn: DesktopDragHandoff | null) => void;
}> = ({ register }) => {
  const manager = useDragDropManager();

  useEffect(() => {
    if (!manager || !register) return;
    const handoff: DesktopDragHandoff = (itemId, clientX, clientY, pointerId) => {
      let tries = 0;
      const attempt = () => {
        const element = manager.registry.draggables.get(itemId)?.element;
        if (!element) {
          if (++tries < 60) requestAnimationFrame(attempt);
          return;
        }
        const fire = (type: string, x: number, y: number) =>
          element.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              composed: true,
              pointerId,
              pointerType: 'mouse',
              isPrimary: true,
              button: 0,
              buttons: type === 'pointerup' ? 0 : 1,
              clientX: x,
              clientY: y,
            }),
          );
        const rect = element.getBoundingClientRect();
        fire('pointerdown', rect.left + rect.width / 2, rect.top + rect.height / 2);
        fire('pointermove', clientX, clientY);
      };
      requestAnimationFrame(attempt);
    };
    register(handoff);
    return () => register(null);
  }, [manager, register]);

  return null;
};

export const DesktopGrid: React.FC<DesktopGridProps> = ({
  onRegisterDragHandoff,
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
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(
    () => () => {
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    },
    [],
  );

  const updateDropTarget = (next: DropTarget | null) => {
    dropTargetRef.current = next;
    setDropTarget(next);
  };

  const suppressNextClick = () => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 200);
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

  return (
    <DragDropProvider
      sensors={DESKTOP_SENSORS}
      onDragStart={() => {
        suppressNextClick();
      }}
      onDragMove={(event) => {
        const sourceId =
          event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const native = event.nativeEvent as MouseEvent | null;
        const clientX =
          native && typeof native.clientX === 'number'
            ? native.clientX
            : event.operation.position.current.x;
        updateDropTarget(
          resolveDropTarget(sourceId, event.operation.target, clientX, itemsRef.current),
        );
      }}
      onDragEnd={(event) => {
        const sourceId =
          event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const target = event.canceled
          ? null
          : event.nativeEvent instanceof PointerEvent
            ? resolveDropTarget(
                sourceId,
                event.operation.target,
                event.nativeEvent.clientX,
                itemsRef.current,
              )
            : dropTargetRef.current;

        if (sourceId && target && sourceId !== target.id) {
          if (target.mode === 'inside') {
            onMoveItemToFolder(sourceId, target.id);
          } else {
            onReorderItems(sourceId, target.id, target.mode === 'after' ? 'after' : 'before');
          }
        }

        suppressNextClick();
        updateDropTarget(null);
      }}
    >
      <DragHandoffBridge register={onRegisterDragHandoff} />
      <div className="w-full max-w-5xl mx-auto px-6">
        <div className={`grid ${DENSITY_GRID[density]} items-start justify-items-center`}>
          {items.map((item, index) => (
            <DraggableTile
              key={item.id || `desktop-item-${index}`}
              item={item}
              isLightSurface={isLightSurface}
              dropMode={dropTarget?.id === item.id ? dropTarget.mode : undefined}
              onClick={() => handleItemClick(item)}
              onContextMenu={(e) => {
                if (item.type === 'action') return;
                e.preventDefault();
                e.stopPropagation();
                onContextMenuItem(e, item);
              }}
              onMoreClick={(e) => onMoreClickItem(e, item)}
            />
          ))}
        </div>
      </div>
      <DragOverlay>
        {(source) => {
          const item = itemsRef.current.find((it) => it.id === String(source.id));
          return item ? <DragMirror item={item} isLightSurface={isLightSurface} /> : null;
        }}
      </DragOverlay>
    </DragDropProvider>
  );
};

