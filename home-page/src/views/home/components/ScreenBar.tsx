import React from 'react';
import { Pencil, Plus } from 'lucide-react';
import { VirtualScreen } from '../../../types';
import { HintTooltip } from '../../../components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ScreenIcon } from './screenPresets';

interface ScreenBarProps {
  screens: VirtualScreen[];
  activeScreenId: string;
  isLightSurface: boolean;
  onSelectScreen: (id: string) => void;
  onCreateScreen: () => void;
  onEditScreen: (id: string) => void;
}

export const ScreenBar: React.FC<ScreenBarProps> = ({
  screens,
  activeScreenId,
  isLightSurface,
  onSelectScreen,
  onCreateScreen,
  onEditScreen,
}) => {
  return (
    <div className="flex w-full justify-center">
      <div
        style={{
          backgroundColor: 'var(--app-screen-bar-surface)',
          color: 'var(--app-surface-text)',
        }}
        className={`desk-scroll flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[17px] border px-[5px] py-[5px] backdrop-blur-lg ${
          isLightSurface
            ? 'border-white/60 shadow-lg shadow-slate-900/5'
            : 'border-white/15 shadow-lg shadow-black/15'
        }`}
      >
        {screens.map((screen) => {
          const active = screen.id === activeScreenId;
          return (
            <div key={screen.id} className="group relative flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => onSelectScreen(screen.id)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'relative flex h-9 max-w-[168px] items-center gap-2 rounded-xl border border-transparent px-2.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  isLightSurface
                    ? active
                      ? 'bg-white/80 font-semibold hover:bg-white'
                      : 'font-medium opacity-75 hover:border-blue-400/40 hover:bg-blue-500/15 hover:text-slate-900 hover:opacity-100 hover:shadow-sm'
                    : active
                      ? 'bg-white/10 font-semibold hover:bg-white/15'
                      : 'font-medium opacity-75 hover:border-blue-400/40 hover:bg-blue-500/30 hover:text-white hover:opacity-100 hover:shadow-sm'
                )}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center transition-opacity duration-150 group-hover:opacity-0 group-has-[[data-screen-edit]:focus-visible]:opacity-0">
                  <ScreenIcon icon={screen.icon} isLightSurface={isLightSurface} />
                </span>
                <span className="min-w-0 flex-1 truncate text-left">{screen.title}</span>
              </button>

              <HintTooltip label="编辑分屏">
                <button
                  type="button"
                  data-screen-edit
                  aria-label="编辑分屏"
                  onClick={() => onEditScreen(screen.id)}
                  className={cn(
                    'pointer-events-none absolute left-[7px] top-1/2 flex h-[22px] w-[22px] -translate-y-1/2 items-center justify-center rounded-[7px] opacity-0 transition-opacity duration-150 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group-hover:pointer-events-auto group-hover:opacity-100',
                    isLightSurface ? 'hover:bg-slate-900/10' : 'hover:bg-white/15'
                  )}
                >
                  <Pencil className="h-3.5 w-3.5" />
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
        })}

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
  );
};
