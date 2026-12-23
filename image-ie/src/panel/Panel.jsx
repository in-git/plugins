import FileTree from './FileTree';
import { FolderIcon, ImagePlaceholderIcon } from '../shared/icons';

export default function Panel({
  open, over, position, mode, tree, treeLoading, treeError,
  selectedId, selectedPath, onSelectFolder, onRefreshTree, upload
}) {
  if (!open) return null;
  const local = mode === 'local';

  return (
    <div
      style={{ left: position.x, top: position.y }}
      className={`ii-root pointer-events-auto fixed z-[2147483647] flex select-none flex-col overflow-hidden rounded-[16px] border bg-surface font-sans text-label shadow-[0_20px_60px_rgba(0,0,0,0.18),0_2px_10px_rgba(0,0,0,0.06)] transition-all duration-150 ${
        local ? 'h-[300px] w-[560px]' : 'h-[264px] w-[320px]'
      } ${
        over ? 'border-blue/70 ring-[3px] ring-blue/[0.16]' : 'border-separator/10'
      }`}
    >
      {local && (
        <div className="flex w-[200px] shrink-0 flex-col border-r border-separator/10 bg-surface">
          <FileTree
            nodes={tree}
            loading={treeLoading}
            error={treeError}
            selectedId={selectedId}
            onSelect={onSelectFolder}
            onRefresh={onRefreshTree}
          />
        </div>
      )}
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-grouped/50 p-[12px]">
        <div className={`flex h-full w-full flex-col items-center justify-center rounded-[12px] border-[1.5px] border-dashed transition-colors ${
          over ? 'border-blue/60 bg-blue/[0.07] text-blue' : 'border-separator/[0.14] text-secondary/55'
        }`}>
          {upload?.error ? (
            <span className="max-w-[90%] break-words text-center text-[12px] text-red-500">{upload.error}</span>
          ) : upload?.uploading ? (
            <span className="text-[12px] text-secondary">上传中…</span>
          ) : (
            <ImagePlaceholderIcon className="h-[64px] w-[64px]" />
          )}
          {local && selectedPath && !upload?.error && (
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
