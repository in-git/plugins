import { useState } from 'react';
import { getVisibleRows } from './folderTree';
import { ChevronIcon, FolderIcon, RefreshIcon } from '../shared/icons';

export default function FileTree({ nodes, loading, error, selectedId, onSelect, onRefresh }) {
  const [expanded, setExpanded] = useState(() => new Set(['root']));

  const toggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rows = getVisibleRows(nodes, expanded);

  return (
    <div className="flex min-h-0 flex-1 flex-col" role="tree" aria-label="目录">
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-separator/[0.08] px-[10px]">
        <span className="text-[12px] font-medium text-label">目录</span>
        <button
          type="button"
          aria-label="刷新目录"
          onClick={onRefresh}
          className="flex h-[20px] w-[20px] items-center justify-center rounded text-secondary transition-colors hover:bg-grouped hover:text-label"
        >
          <RefreshIcon className="h-[13px] w-[13px]" />
        </button>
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
          return (
            <div
              key={row.id}
              role="treeitem"
              aria-selected={selected}
              aria-expanded={row.hasChildren ? row.expanded : undefined}
              title={row.name}
              onClick={() => {
                onSelect(row.id);
                if (row.hasChildren && !row.expanded) toggle(row.id);
              }}
              style={{ paddingLeft: 6 + row.depth * 14 }}
              className={`flex h-[26px] cursor-default items-center gap-[3px] pr-[8px] text-[12px] outline-none transition-colors ${
                selected ? 'bg-blue/[0.12] font-medium text-blue' : 'text-label hover:bg-separator/[0.05]'
              }`}
            >
              {row.hasChildren ? (
                <button
                  type="button"
                  aria-label={row.expanded ? '折叠' : '展开'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(row.id);
                  }}
                  className={`flex h-[16px] w-[14px] shrink-0 items-center justify-center rounded transition-colors ${selected ? 'text-blue' : 'text-secondary/80 hover:text-label'}`}
                >
                  <ChevronIcon className={`h-[10px] w-[10px] transition-transform ${row.expanded ? 'rotate-90' : ''}`} />
                </button>
              ) : (
                <span className="h-[16px] w-[14px] shrink-0" />
              )}
              <FolderIcon className="h-[14px] w-[14px] shrink-0" />
              <span className="truncate">{row.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
