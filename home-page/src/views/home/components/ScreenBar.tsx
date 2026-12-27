import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import {
  DragDropProvider,
  PointerSensor,
  useDraggable,
  useDroppable,
} from '@dnd-kit/react';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { VirtualScreen } from '../../../types';
import { HintTooltip } from '../../../components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ScreenIcon } from './screenPresets';

interface ScreenBarProps {
  screens: VirtualScreen[];
  activeScreenId: string;
  isLightSurface: boolean;
  onSelectScreen: (id: string) => void;
  onReorderScreens: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onCreateScreen: () => void;
  onEditScreen: (id: string) => void;
}

type DropTarget = { id: string; position: 'before' | 'after' };

const screenBarBackground = (isLightSurface: boolean) =>
  isLightSurface ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.1)';

const SCREEN_SENSORS = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: (event) =>
      Boolean((event.target as HTMLElement | null)?.closest('[data-screen-edit]')),
  }),
];

const resolveDropPosition = (
  sourceId: string | null,
  target: { id: string | number; element?: Element } | null | undefined,
  clientX: number,
): DropTarget | null => {
  if (!sourceId || !target || !target.element) return null;
  const targetId = String(target.id);
  if (sourceId === targetId) return null;
  const rect = target.element.getBoundingClientRect();
  if (rect.width === 0) return null;
  return { id: targetId, position: clientX < rect.left + rect.width / 2 ? 'before' : 'after' };
};

const hitTestScreen = (clientX: number, clientY: number) => {
  const node = document
    .elementFromPoint(clientX, clientY)
    ?.closest('[data-screen-chip-id]') as HTMLElement | null;
  return node?.dataset.screenChipId ? { id: node.dataset.screenChipId, element: node } : null;
};

interface DraggableScreenProps {
  screen: VirtualScreen;
  active: boolean;
  isLightSurface: boolean;
  dropPosition: DropTarget['position'] | undefined;
  onClick: () => void;
  onEdit: () => void;
}

const DraggableScreen: React.FC<DraggableScreenProps> = ({
  screen,
  active,
  isLightSurface,
  dropPosition,
  onClick,
  onEdit,
}) => {
  const { ref: draggableRef, isDragging } = useDraggable({ id: screen.id });
  const { ref: droppableRef } = useDroppable({ id: screen.id });

  return (
    <div
      ref={(node) => {
        draggableRef(node);
        droppableRef(node);
      }}
      data-screen-chip-id={screen.id}
      className="group relative flex shrink-0 items-center"
    >
      {dropPosition && (
        <span
          className={cn(
            'pointer-events-none absolute -top-1 -bottom-1 z-30 w-1 rounded-full border bg-[var(--app-accent)]',
            dropPosition === 'before' ? '-left-1.5' : '-right-1.5',
            isLightSurface ? 'border-slate-900/50' : 'border-white/60'
          )}
        />
      )}
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'relative flex h-9 max-w-[168px] items-center gap-2 rounded-xl border border-transparent px-2.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
          isDragging ? 'cursor-grabbing' : 'cursor-pointer',
          isLightSurface
            ? active
              ? 'bg-[var(--app-screen-bar-surface)] hover:brightness-110'
              : 'bg-white/40 opacity-75 hover:border-blue-400/40 hover:bg-blue-500/15 hover:text-slate-900 hover:opacity-100 hover:shadow-sm'
            : active
              ? 'bg-[var(--app-screen-bar-surface)] hover:brightness-110'
              : 'bg-white/5 opacity-75 hover:border-blue-400/40 hover:bg-blue-500/30 hover:text-white hover:opacity-100 hover:shadow-sm'
        )}
      >
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
          <ScreenIcon
            icon={screen.icon}
            isLightSurface={isLightSurface}
            color={screenBarBackground(isLightSurface)}
          />
        </span>
        <span className="min-w-0 flex-1 truncate text-left">{screen.title}</span>
      </button>

      <HintTooltip label="编辑分屏">
        <button
          type="button"
          data-screen-edit
          aria-label="编辑分屏"
          onClick={onEdit}
          className={cn(
            'pointer-events-none absolute right-0 top-0 z-20 flex h-4 w-4 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--app-accent)] text-white shadow-sm opacity-0 transition-opacity duration-150 hover:brightness-110 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group-hover:pointer-events-auto group-hover:opacity-100'
          )}
        >
          <Pencil className="h-2.5 w-2.5" />
        </button>
      </HintTooltip>

      <span
        style={{
          boxShadow: active
            ? '0 0 8px color-mix(in srgb, var(--app-accent) 95%, transparent)'
            : undefined,
        }}
        className={cn(
          'pointer-events-none absolute -bottom-[4px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full transition-all duration-200',
          active ? 'bg-blue-500' : 'bg-transparent'
        )}
      />
    </div>
  );
};

export const ScreenBar: React.FC<ScreenBarProps> = ({
  screens,
  activeScreenId,
  isLightSurface,
  onSelectScreen,
  onReorderScreens,
  onCreateScreen,
  onEditScreen,
}) => {
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    },
    [],
  );

  const suppressNextClick = () => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 200);
  };

  const handleSelectScreen = (id: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onSelectScreen(id);
  };

  return (
    <DragDropProvider
      sensors={SCREEN_SENSORS}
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
        const clientY =
          native && typeof native.clientY === 'number'
            ? native.clientY
            : event.operation.position.current.y;
        setDropTarget(
          resolveDropPosition(
            sourceId,
            event.operation.target ?? hitTestScreen(clientX, clientY),
            clientX,
          ),
        );
      }}
      onDragEnd={(event) => {
        const sourceId =
          event.operation.source?.id != null ? String(event.operation.source.id) : null;
        const native = event.nativeEvent as MouseEvent | null;
        const clientX =
          native && typeof native.clientX === 'number'
            ? native.clientX
            : event.operation.position.current.x;
        const clientY =
          native && typeof native.clientY === 'number'
            ? native.clientY
            : event.operation.position.current.y;
        const target = event.canceled
          ? null
          : resolveDropPosition(
              sourceId,
              event.operation.target ?? hitTestScreen(clientX, clientY),
              clientX,
            );

        if (sourceId && target) {
          onReorderScreens(sourceId, target.id, target.position);
        }

        suppressNextClick();
        setDropTarget(null);
      }}
    >
      <div className="flex w-full justify-center">
        <div
          style={{
            color: 'var(--app-surface-text)',
            backgroundColor: screenBarBackground(isLightSurface),
          }}
          className={`desk-scroll flex max-w-full items-center gap-2 overflow-x-auto rounded-[17px] border px-[8px] py-[8px] backdrop-blur-lg ${
            isLightSurface
              ? 'border-white/60 shadow-lg shadow-slate-900/5'
              : 'border-white/15 shadow-lg shadow-black/15'
          }`}
        >
          {screens.map((screen) => (
            <DraggableScreen
              key={screen.id}
              screen={screen}
              active={screen.id === activeScreenId}
              isLightSurface={isLightSurface}
              dropPosition={dropTarget?.id === screen.id ? dropTarget.position : undefined}
              onClick={() => handleSelectScreen(screen.id)}
              onEdit={() => onEditScreen(screen.id)}
            />
          ))}

          <span
            className={cn(
              'mx-[3px] h-[18px] w-px shrink-0',
              isLightSurface ? 'bg-slate-900/10' : 'bg-white/15'
            )}
          />

          <HintTooltip label="新建分屏">
            <button
              type="button"
              aria-label="新建分屏"
              onClick={onCreateScreen}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                isLightSurface
                  ? 'opacity-60 hover:bg-slate-900/5 hover:opacity-100'
                  : 'opacity-70 hover:bg-white/10 hover:opacity-100'
              )}
            >
              <Plus className="h-4 w-4" />
            </button>
          </HintTooltip>
        </div>
      </div>
    </DragDropProvider>
  );
};
