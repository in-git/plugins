import React from 'react';
import { Pencil, Plus } from 'lucide-react';
import { VirtualScreen } from '../../../types';
import { HintTooltip } from '../../../components/ui/tooltip';
import { cn } from '@/lib/utils';
import { DEFAULT_SCREEN_TINT, ScreenIcon } from './screenPresets';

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
        className={cn(
          'desk-scroll flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[17px] border px-[5px] py-[5px] backdrop-blur-[28px] backdrop-saturate-150',
          isLightSurface
            ? 'border-slate-900/10 bg-white/65 shadow-[0_18px_36px_-18px_rgba(15,23,42,0.3),inset_0_1px_0_rgba(255,255,255,0.9)]'
            : 'border-white/15 bg-slate-950/40 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)]'
        )}
      >
        {screens.map((screen) => {
          const active = screen.id === activeScreenId;
          const tint = screen.tint || DEFAULT_SCREEN_TINT;
          return (
            <div key={screen.id} className="group relative flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => onSelectScreen(screen.id)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'relative flex h-9 min-w-[100px] max-w-[168px] items-center gap-2 rounded-xl border border-transparent px-2.5 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  isLightSurface
                    ? active
                      ? 'bg-white/80 font-semibold text-slate-900 hover:bg-white'
                      : 'font-medium text-slate-600 hover:bg-slate-900/5 hover:text-slate-900'
                    : active
                      ? 'bg-white/10 font-semibold text-white hover:bg-white/15'
                      : 'font-medium text-white/75 hover:bg-white/10 hover:text-white'
                )}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center transition-opacity duration-150 group-hover:opacity-0 group-has-[[data-screen-edit]:focus-visible]:opacity-0">
                  <ScreenIcon icon={screen.icon} tint={tint} isLightSurface={isLightSurface} />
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
                    'absolute left-[7px] top-1/2 flex h-[22px] w-[22px] -translate-y-1/2 items-center justify-center rounded-[7px] opacity-0 transition-all duration-150 hover:bg-slate-900/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group-hover:opacity-100 group-has-[[data-screen-edit]:focus-visible]:opacity-100',
                    isLightSurface
                      ? 'text-slate-500 hover:text-slate-900'
                      : 'text-white/70 hover:bg-white/15 hover:text-white'
                  )}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </HintTooltip>

              <span
                className={cn(
                  'pointer-events-none absolute -bottom-[4px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full transition-all duration-200',
                  active
                    ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.95)]'
                    : 'bg-transparent'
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
                ? 'text-slate-500 hover:bg-slate-900/5 hover:text-slate-900'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            )}
          >
            <Plus className="h-4 w-4" />
          </button>
        </HintTooltip>
      </div>
    </div>
  );
};
