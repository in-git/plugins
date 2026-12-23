import { Fragment, useState } from 'react';
import { getVisibleRows } from './folderTree';
import { CheckIcon, ChevronIcon, CloseIcon, FolderIcon, RefreshIcon } from '../shared/icons';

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
  onSelect, onRefresh, headerExtra, draft, large, title = '目录'
}) {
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

  const indent = large ? 14 : 12;
  const rowSize = large ? 'h-[38px] text-[14px]' : 'h-[26px] text-[12px]';
  const chevronBox = large ? 'h-[22px] w-[18px]' : 'h-[16px] w-[14px]';
  const chevronSize = large ? 'h-[14px] w-[14px]' : 'h-[10px] w-[10px]';
  const folderSize = large ? 'h-[22px] w-[22px]' : 'h-[14px] w-[14px]';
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
                  if (row.hasChildren && !row.expanded) toggle(row.id);
                }}
                className={`mx-[6px] flex w-[calc(100%-12px)] cursor-default items-center gap-[3px] rounded-[8px] px-[4px] outline-none transition-colors ${rowSize} ${
                  selected
                    ? 'bg-blue/10 font-medium text-blue'
                    : 'text-label/85 hover:bg-sidebar-accent/[0.06]'
                }`}
              >
                <Indent depth={row.depth} size={indent} />
                {row.hasChildren ? (
                  <button
                    type="button"
                    aria-label={row.expanded ? '折叠' : '展开'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(row.id);
                    }}
                    className={`flex shrink-0 items-center justify-center rounded-[6px] transition-colors ${chevronBox} ${selected ? 'text-blue' : 'text-secondary/70 hover:bg-sidebar-accent/[0.06] hover:text-label'}`}
                  >
                    <ChevronIcon className={`${chevronSize} transition-transform ${row.expanded ? 'rotate-90' : ''}`} />
                  </button>
                ) : (
                  <span className={`${chevronBox} shrink-0`} />
                )}
                <FolderIcon className={`${folderSize} shrink-0`} />
                <span className="min-w-0 truncate">{row.name}</span>
              </div>
              {draft && draft.parentId === row.id && (
                <form
                  onSubmit={draft.onSubmit}
                  className="flex w-full flex-col gap-[3px] py-[2px] pr-[8px]"
                >
                  <div className="flex items-center gap-[4px]">
                    <Indent depth={row.depth + 1} size={indent} />
                    <span style={{ width: large ? 25 : 17 }} className="shrink-0" />
                    <input
                      autoFocus
                      required
                      maxLength={80}
                      value={draft.value}
                      onChange={(e) => draft.onChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') draft.onCancel();
                      }}
                      placeholder="新目录名称"
                      aria-label="新目录名称"
                      className="h-[24px] min-w-0 flex-1 rounded-[5px] border border-blue/70 bg-surface px-[6px] text-[12px] text-label outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="保存"
                      className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded text-blue transition-colors hover:bg-blue/10"
                    >
                      <CheckIcon className="h-[13px] w-[13px]" />
                    </button>
                    <button
                      type="button"
                      aria-label="取消"
                      onClick={draft.onCancel}
                      className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded text-secondary transition-colors hover:bg-grouped hover:text-label"
                    >
                      <CloseIcon className="h-[12px] w-[12px]" />
                    </button>
                  </div>
                  {draft.error && <span className="break-all text-[11px] text-red-500">{draft.error}</span>}
                </form>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
