import { useEffect } from 'react';

interface ShortcutHandlers {
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleCrop?: () => void;
  onEscape?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomFit?: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (isEditingInput) {
        if (e.key === 'Escape') {
          target?.blur();
        }
        return;
      }

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handlers.onRedo?.();
        } else {
          handlers.onUndo?.();
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handlers.onRedo?.();
        return;
      }

      if (!mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handlers.onToggleCrop?.();
        return;
      }

      if (e.key === 'Escape') {
        handlers.onEscape?.();
        return;
      }

      if ((mod || !e.shiftKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handlers.onZoomIn?.();
        return;
      }

      if ((mod || !e.shiftKey) && e.key === '-') {
        e.preventDefault();
        handlers.onZoomOut?.();
        return;
      }

      if (e.key === '0') {
        e.preventDefault();
        handlers.onZoomFit?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers]);
}
