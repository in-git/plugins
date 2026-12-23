import { ImagePlaceholderIcon } from '../shared/icons';

export default function Panel({
  open,
  items,
  over,
  position,
  error,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop
}) {
  if (!open) return null;

  return (
    <div
      style={{ left: position.x, top: position.y }}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`ii-root fixed z-[2147483647] flex h-[264px] w-[320px] select-none flex-col overflow-hidden rounded-[16px] border bg-surface font-sans text-label shadow-[0_20px_60px_rgba(0,0,0,0.18),0_2px_10px_rgba(0,0,0,0.06)] transition-all duration-150 ${
        over ? 'border-blue/70 ring-[3px] ring-blue/[0.16]' : 'border-separator/10'
      }`}
    >
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-grouped/50 p-[12px]">
        {items.length === 0 ? (
          <div className={`flex h-full w-full items-center justify-center rounded-[12px] border-[1.5px] border-dashed transition-colors ${
            over ? 'border-blue/60 bg-blue/[0.07] text-blue' : 'border-separator/[0.14] text-secondary/55'
          }`}>
            <ImagePlaceholderIcon className="h-[64px] w-[64px]" />
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-[8px]">
            {items.map((item, index) => (
              <div key={`${item.origin}-${index}`} className="relative aspect-square overflow-hidden rounded-[8px] border border-separator/[0.08] bg-grouped">
                <img src={item.url} alt="" className="block h-full w-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {over && (
          <div className="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-dashed border-blue/60 bg-blue/[0.06]" />
        )}
        {error && (
          <div className="absolute bottom-[12px] left-[12px] right-[12px] rounded-[8px] bg-[#b06a62]/95 px-[10px] py-[6px] text-center text-[11px] text-white">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
