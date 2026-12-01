import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

interface PromptContentPopoverProps {
  title: string;
  content: string;
  anchor: HTMLElement;
  onClose: () => void;
}

export function PromptContentPopover({ title, content, anchor, onClose }: PromptContentPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const { copiedId, copyText } = useCopyToClipboard();
  const isCopied = copiedId === 'admin-popover';

  useLayoutEffect(() => {
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(460, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.left, window.innerWidth - width - 16));
    const estimatedHeight = Math.min(360, 120 + content.length * 0.5);
    const below = rect.bottom + 10;
    const above = rect.top - estimatedHeight - 10;
    const top = below + estimatedHeight < window.innerHeight - 12 ? below : Math.max(12, above);
    setPosition({ top, left });
  }, [anchor, content]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || anchor.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [anchor, onClose]);

  if (!position) return null;

  return (
    <div
      ref={ref}
      style={{ position: 'fixed', top: position.top, left: position.left, width: 'min(460px, calc(100vw - 32px))', zIndex: 60 }}
      className="rounded-[16px] border border-black/[0.08] bg-white p-4 shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
    >
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-[#1D1D1F]">提示词内容</div>
          <div className="mt-0.5 truncate text-[11px] text-[#AEAEB2]">{title}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => copyText(content, 'admin-popover')}
            className="inline-flex h-6 items-center gap-1 rounded-full bg-black/[0.05] hover:bg-black/[0.1] px-2 text-[11px] font-medium text-[#1D1D1F] cursor-pointer"
            title="复制提示词"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-[#34C759]" strokeWidth={2.4} />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#6E6E73]" strokeWidth={2} />
            )}
            {isCopied ? '已复制' : '复制'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-6 w-6 shrink-0 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center cursor-pointer"
            title="关闭"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="max-h-[280px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#F5F5F7] p-3 text-[13px] leading-[1.7] text-[#1D1D1F]">
        {content.split(/(\{\{[^}]+\}\})/g).map((part, index) =>
          /^\{\{[^}]+\}\}$/.test(part) ? (
            <mark key={index} className="rounded bg-[#E8F3FF] px-1 text-[#0071E3]">
              {part}
            </mark>
          ) : (
            <span key={index}>{part}</span>
          )
        )}
      </div>
    </div>
  );
}
