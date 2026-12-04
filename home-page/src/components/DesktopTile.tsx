import React from 'react';
import { Folder, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FolderItem, WebSiteItem } from '../types';
import { SiteIcon } from './SiteIcon';
import { HintTooltip } from './ui/tooltip';

export type SiteTileDescriptor = Pick<WebSiteItem, 'title' | 'url'> & { accentColor?: string };

export interface DesktopTileProps {
  title: string;
  icon?: React.ReactNode;
  site?: SiteTileDescriptor;
  count?: number;
  isLightSurface: boolean;
  isInsideTarget?: boolean;
  onOpen: () => void;
  tooltip?: string;
  onMore?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  moreLabel?: string;
  actions?: React.ReactNode;
  indicators?: React.ReactNode;
  dragCursor?: boolean;
  className?: string;
}

/**
 * 桌面与文件夹共用的网页/文件夹卡片，外观与主页磁贴保持一致。
 */
export const DesktopTile: React.FC<DesktopTileProps> = ({
  title,
  icon,
  site,
  count,
  isLightSurface,
  isInsideTarget = false,
  onOpen,
  tooltip,
  onMore,
  moreLabel = '更多操作',
  actions,
  indicators,
  dragCursor = false,
  className,
}) => {
  const labelTextClass = isLightSurface
    ? 'text-slate-800'
    : 'text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]';

  const cardSurfaceClass = isLightSurface
    ? 'bg-white/75 border-slate-900/10 hover:bg-white/95 shadow-sm shadow-slate-900/5'
    : 'border-white/15 shadow-lg shadow-black/20';

  const iconButtonCursorClass = dragCursor
    ? 'cursor-grab active:cursor-grabbing'
    : 'cursor-pointer';

  // 网页磁贴的图标统一由共用组件渲染，确保桌面、文件夹、收藏夹三处完全一致。
  const renderedIcon =
    icon ??
    (site ? (
      <SiteIcon
        title={site.title}
        url={site.url}
        accentColor={site.accentColor}
        size="md"
      />
    ) : null);

  return (
    <div
      onClick={onOpen}
      className={cn(
        'group relative flex w-24 select-none flex-col items-center cursor-pointer',
        className
      )}
    >
      {indicators}
      <div className="relative">
        {(() => {
          const iconButton = (
            <button
              type="button"
              style={{ width: 'var(--tile-size)', height: 'var(--tile-size)' }}
              className={cn(
                'relative flex items-center justify-center rounded-[20px] border backdrop-blur-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                cardSurfaceClass,
                iconButtonCursorClass,
                isInsideTarget
                  ? 'ring-2 ring-blue-500 scale-105 bg-blue-500/20 border-blue-400'
                  : 'group-hover:-translate-y-0.5'
              )}
            >
              {renderedIcon}
              {isInsideTarget && (
                <span className="absolute -bottom-2 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-white shadow">
                  移入文件夹
                </span>
              )}
            </button>
          );
          return tooltip ? (
            <HintTooltip label={tooltip} delay={500}>
              {iconButton}
            </HintTooltip>
          ) : (
            iconButton
          );
        })()}

        {onMore && (
          <HintTooltip label={moreLabel}>
            <button
              type="button"
              data-no-drag
              onClick={(e) => {
                e.stopPropagation();
                onMore(e);
              }}
              className={cn(
                'absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border opacity-0 shadow-sm transition-opacity duration-150 focus-visible:opacity-100 group-hover:opacity-100',
                isLightSurface
                  ? 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  : 'bg-slate-800/90 border-white/15 text-slate-200 hover:bg-slate-700'
              )}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </HintTooltip>
        )}

      </div>

      {actions ? (
        <div className="relative mt-2 flex h-6 w-full items-center justify-center">
          <button
            type="button"
            className={cn(
              'flex w-full items-center justify-center px-1 text-center text-xs font-medium leading-snug transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0',
              iconButtonCursorClass,
              labelTextClass
            )}
          >
            <span className="w-full truncate">{title}</span>
          </button>
          <div
            data-no-drag
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 pointer-events-none transition-opacity duration-150 group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto"
          >
            {actions}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={cn(
            'mt-2 w-full truncate px-1 text-center text-xs font-medium leading-snug',
            iconButtonCursorClass,
            labelTextClass
          )}
        >
          {title}
        </button>
      )}

      {typeof count === 'number' && (
        <span
          className={cn(
            'mt-0.5 text-[10px] tabular-nums leading-tight',
            isLightSurface ? 'text-slate-500' : 'text-white/55'
          )}
        >
          {count} 项
        </span>
      )}
    </div>
  );
};

export interface FolderTilePreviewProps {
  folder: FolderItem;
  isLightSurface?: boolean;
}

/**
 * 文件夹磁贴中的四项内容预览，主页与文件夹模态框共用。
 */
export const FolderTilePreview: React.FC<FolderTilePreviewProps> = ({
  folder,
  isLightSurface = false,
}) => {
  const previewItems = folder.items.slice(0, 4);
  const previewBg = isLightSurface ? '#eee' : undefined;
  return (
    <div className="grid h-[90%] w-[90%] grid-cols-2 grid-rows-2 gap-1 rounded-2xl border border-white/15 bg-white/12 p-1.5 backdrop-blur-md">
      {previewItems.length === 0 ? (
        <div className="col-span-2 row-span-2 flex items-center justify-center text-[11px] opacity-45">
          空
        </div>
      ) : (
        previewItems.map((sub) =>
          sub.type === 'folder' ? (
            <div
              key={sub.id}
              style={previewBg ? { backgroundColor: previewBg } : undefined}
              className={`flex h-full w-full items-center justify-center rounded-[5px] ${
                isLightSurface ? 'text-blue-600' : 'bg-blue-500/25 text-blue-300'
              }`}
            >
              <Folder className="h-[55%] w-[55%]" />
            </div>
          ) : (
            <SiteIcon
              key={sub.id}
              title={sub.title}
              url={sub.url}
              accentColor={sub.accentColor}
              size="xs"
              backgroundColor={previewBg}
              initialClassName={isLightSurface ? 'text-slate-700' : 'text-white'}
              className="h-full w-full rounded-[5px]"
            />
          )
        )
      )}
    </div>
  );
};
