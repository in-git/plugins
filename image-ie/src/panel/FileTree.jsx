import { Fragment, useEffect, useState } from 'react';
import { getVisibleRows } from './folderTree';
import { FolderIcon, PencilIcon, PlusIcon, RefreshIcon, TrashIcon } from '../shared/icons';

function Indent({ depth, size }) {
  return (
    <>
      <span style={{ width: 6 }} className="shrink-0" />
      {Array.from({ length: depth }, (_, index) => (
        <span key={index} style={{ width: size }} className="shrink-0" />
      ))}
    </>
  );
}

export default function FileTree({
  nodes, loading, error, selectedId, expanded: controlledExpanded, onExpandedChange,
  onSelect, onCreateChild, onRename, onDelete, onRefresh, headerExtra, large, title = '目录',
  dragActive, onDropImages
}) {
  const [dropTargetId, setDropTargetId] = useState(null);
  useEffect(() => {
    const clear = () => setDropTargetId(null);
    document.addEventListener('dragend', clear);
    document.addEventListener('drop', clear);
    return () => {
      document.removeEventListener('dragend', clear);
      document.removeEventListener('drop', clear);
    };
  }, []);

  const [internalExpanded, setInternalExpanded] = useState(() => new Set(['root']));
  const expanded = controlledExpanded || internalExpanded;
  const setExpanded = (updater) => {
    const next = typeof updater === 'function' ? updater(expanded) : updater;
    if (controlledExpanded) onExpandedChange?.(next);
    else setInternalExpanded(next);
  };

  const toggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const indent = large ? 16 : 12;
  const rowSize = large ? 'h-[40px] text-[14px]' : 'py-[5px] text-[11px]';
  const rowGap = large ? 'gap-[6px]' : 'gap-[4px]';
  const folderSize = large ? 'h-[20px] w-[20px]' : 'h-[12px] w-[12px]';
  const rows = getVisibleRows(nodes, expanded);

  return (
    <div className="flex min-h-0 flex-1 flex-col" role="tree" aria-label="目录">
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-separator/[0.08] px-[10px]">
        <span className="text-[11px] font-semibold uppercase tracking-[0.02em] text-secondary">{title}</span>
        <div className="flex items-center gap-[2px]">
          {headerExtra}
          {onRefresh && (
            <button
              type="button"
              aria-label="刷新目录"
              onClick={onRefresh}
              className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-secondary transition-colors hover:bg-sidebar-accent/[0.06] hover:text-label"
            >
              <RefreshIcon className="h-[13px] w-[13px]" />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto py-[4px]">
        {loading && <div className="px-[10px] py-[6px] text-[12px] text-secondary">加载中…</div>}
        {!loading && error && (
          <div className="flex flex-col items-start gap-[6px] px-[10px] py-[6px] text-[12px] text-red-500">
            <span className="break-all">{error}</span>
            <button type="button" onClick={onRefresh} className="underline outline-none">重试</button>
          </div>
        )}
        {!loading && !error && rows.map((row) => {
          const selected = row.id === selectedId;
          const dropping = dropTargetId === row.id;
          return (
            <Fragment key={row.id}>
              <div
                role="treeitem"
                data-folder-id={row.id}
                aria-selected={selected}
                aria-expanded={row.hasChildren ? row.expanded : undefined}
                title={row.name}
                onClick={() => {
                  onSelect(row.id);
                  if (row.hasChildren) toggle(row.id);
                }}
                onDragOver={(e) => {
                  if (!onDropImages || !dragActive) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTargetId !== row.id) setDropTargetId(row.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDropTargetId(null);
                }}
                onDrop={(e) => {
                  if (!onDropImages || !dragActive) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDropTargetId(null);
                  onDropImages(row.id);
                }}
                className={`group flex w-full cursor-default items-center ${rowGap} border-b border-separator/[0.06] pl-[6px] pr-[8px] outline-none transition-colors ${rowSize} ${
                  dropping
                    ? 'bg-blue/10 font-medium text-blue ring-1 ring-inset ring-blue/40'
                    : selected
                      ? 'bg-blue/10 font-medium text-blue'
                      : 'text-label/85 hover:bg-grouped'
                }`}
              >
                <Indent depth={row.depth} size={indent} />
                <FolderIcon className={`${folderSize} shrink-0`} open={row.expanded} />
                <span className="min-w-0 flex-1 truncate">{row.name}</span>
                {(onCreateChild || onRename || onDelete) && (
                  <div className="flex shrink-0 items-center gap-[1px] opacity-0 focus-within:opacity-100 group-hover:opacity-100">
                    {onCreateChild && (
                      <button
                        type="button"
                        aria-label="新增子目录"
                        title="新增子目录"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCreateChild(row.id);
                        }}
                        className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-secondary/70 hover:bg-sidebar-accent/[0.08] hover:text-label"
                      >
                        <PlusIcon className="h-[14px] w-[14px]" />
                      </button>
                    )}
                    {onRename && (
                      <button
                        type="button"
                        aria-label="重命名目录"
                        title="重命名"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRename(row.id);
                        }}
                        className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-secondary/70 hover:bg-sidebar-accent/[0.08] hover:text-label"
                      >
                        <PencilIcon className="h-[13px] w-[13px]" />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        aria-label="删除目录"
                        title="删除"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(row.id);
                        }}
                        className="flex h-[24px] w-[24px] items-center justify-center rounded-[6px] text-secondary/70 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <TrashIcon className="h-[13px] w-[13px]" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
