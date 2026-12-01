import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: string;
  shortcut?: string;
  placement?: TooltipPlacement;
  delayMs?: number;
  disabled?: boolean;
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  shortcut,
  placement = 'bottom',
  delayMs = 260,
  disabled = false,
  children,
}) => {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;

    let top = 0;
    let left = 0;

    switch (placement) {
      case 'top':
        top = rect.top - gap;
        left = rect.left + rect.width / 2;
        break;
      case 'bottom':
        top = rect.bottom + gap;
        left = rect.left + rect.width / 2;
        break;
      case 'left':
        top = rect.top + rect.height / 2;
        left = rect.left - gap;
        break;
      case 'right':
        top = rect.top + rect.height / 2;
        left = rect.right + gap;
        break;
    }

    // Clamp horizontally within viewport padding
    const clampedLeft = Math.max(16, Math.min(window.innerWidth - 16, left));
    const clampedTop = Math.max(12, Math.min(window.innerHeight - 12, top));
    setCoords({ top: clampedTop, left: clampedLeft });
  }, [placement]);

  const show = useCallback(() => {
    if (disabled || !content) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setVisible(true);
    }, delayMs);
  }, [delayMs, disabled, content, updatePosition]);

  const hide = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisible(false);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const transformStyle = (() => {
    switch (placement) {
      case 'top':
        return 'translate(-50%, -100%)';
      case 'bottom':
        return 'translate(-50%, 0)';
      case 'left':
        return 'translate(-100%, -50%)';
      case 'right':
        return 'translate(0, -50%)';
    }
  })();

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex shrink-0"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onPointerDown={hide}
      >
        {children}
      </span>
      {visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              transform: transformStyle,
            }}
            className="pointer-events-none fixed z-[100] flex items-center gap-2 rounded-lg bg-[#1D1D1F]/95 px-2.5 py-1.5 text-xs font-medium text-white shadow-[0_6px_20px_rgba(0,0,0,0.22)] ring-1 ring-white/10 backdrop-blur-xl transition-opacity duration-150 dark:bg-[#2C2C2E]/95"
          >
            <span className="whitespace-nowrap">{content}</span>
            {shortcut && (
              <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide text-white/85">
                {shortcut}
              </kbd>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
