import { useEffect, useState } from 'react';
import FileTree from './FileTree';
import { FolderIcon, ImagePlaceholderIcon } from '../shared/icons';

// [禁止修改] 拖拽面板固定为左右结构：左侧目录树、右侧拖放区，不得改为上下结构
export default function Panel({
  open, over, hoverPanel, position, mode, tree, treeLoading, treeError,
  selectedId, selectedPath, expanded, onExpandedChange,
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
          <ImagePlaceholderIcon className="h-[64px] w-[64px]" />
          {selectedPath && (
            <div className="mt-[10px] flex max-w-[90%] items-center gap-[5px] rounded-full bg-surface px-[10px] py-[4px] text-[11px] text-secondary shadow-sm">
              <FolderIcon className="h-[12px] w-[12px] shrink-0" />
              <span className="truncate">{selectedPath}</span>
            </div>
          )}
        </div>
        {over && (
          <div className="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-dashed border-blue/60 bg-blue/[0.06]" />
        )}
      </div>
    </div>
  );
}
