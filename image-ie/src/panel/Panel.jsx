import { useEffect, useState } from 'react';
import FileTree from './FileTree';
import { FolderIcon } from '../shared/icons';

// [禁止修改] 拖拽面板固定为左右结构：左侧目录树、右侧拖放区，不得改为上下结构
export default function Panel({
  open, over, hoverPanel, position, mode, tree, treeLoading, treeError,
  selectedId, expanded, onExpandedChange,
  onSelectFolder, onRefreshTree
}) {
  const [hoverSide, setHoverSide] = useState(null);
  useEffect(() => {
    if (!open) setHoverSide(null);
  }, [open]);

  if (!open) return null;

  const active = !!hoverSide || hoverPanel || over;

  return (
    <div
      style={{ left: position.x, top: position.y }}
      onMouseLeave={() => setHoverSide(null)}
      className={`ii-root pointer-events-auto fixed z-[2147483647] flex h-[300px] w-[560px] flex-row select-none overflow-hidden rounded-[16px] border bg-surface font-sans text-label shadow-[0_20px_60px_rgba(0,0,0,0.18),0_2px_10px_rgba(0,0,0,0.06)] transition-all duration-150 ${
        active ? 'opacity-100' : 'opacity-70 hover:opacity-100'
      } ${
        over ? 'border-blue/70 ring-[3px] ring-blue/[0.16]' : 'border-separator/10'
      }`}
    >
      <div
        onMouseEnter={() => setHoverSide('left')}
        className="flex w-[200px] shrink-0 flex-col border-r border-separator/[0.08] bg-sidebar"
      >
        <FileTree
          nodes={tree}
          loading={treeLoading}
          error={treeError}
          selectedId={selectedId}
          expanded={expanded}
          onExpandedChange={onExpandedChange}
          onSelect={onSelectFolder}
          onRefresh={onRefreshTree}
          title={mode === 'local' ? '本地目录' : '浏览器目录'}
          large
        />
      </div>
      <div
        onMouseEnter={() => setHoverSide('right')}
        className="relative min-h-0 flex-1 overflow-y-auto bg-grouped/50 p-[12px]"
      >
        <div className={`flex h-full w-full flex-col items-center justify-center rounded-[12px] border-[1.5px] border-dashed transition-colors ${
          over ? 'border-blue/60 bg-blue/[0.07] text-blue' : 'border-separator/[0.14] text-secondary/55'
        }`}>
          <div className={`flex h-[50%] w-[50%] items-center justify-center ${hoverSide === 'right' ? 'ii-drop-anim text-blue' : 'text-secondary/40'}`}>
            <svg viewBox="0 0 120 120" className="h-full w-full" fill="none" aria-hidden="true">
              <circle className="ii-drop-ring" cx="60" cy="60" r="50" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="6 8" />
              <g className="ii-drop-card">
                <rect x="30" y="30" width="60" height="60" rx="12" fill="rgb(var(--ii-surface))" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
                <circle cx="47" cy="47" r="6" fill="rgb(var(--ii-blue))" fillOpacity="0.85" />
                <path d="M34 78l16-18 12 13 9-9 15 16" stroke="rgb(var(--ii-blue))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <circle className="ii-drop-dot" cx="24" cy="70" r="3" fill="rgb(var(--ii-blue))" />
              <circle className="ii-drop-dot" cx="96" cy="66" r="3" fill="rgb(var(--ii-blue))" />
              <circle className="ii-drop-dot" cx="60" cy="16" r="3" fill="rgb(var(--ii-blue))" />
            </svg>
          </div>
          <div className="mt-[10px] flex max-w-[90%] items-center gap-[5px] rounded-full bg-surface px-[10px] py-[4px] text-[11px] text-secondary shadow-sm">
            <FolderIcon className="h-[12px] w-[12px] shrink-0" />
            <span className="truncate">未分类</span>
          </div>
        </div>
        {over && (
          <div className="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-dashed border-blue/60 bg-blue/[0.06]" />
        )}
      </div>
    </div>
  );
}
