import React, { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export interface ToastMessage {
  id: number;
  text: string;
}

const DEFAULT_DURATION = 2400;

let currentToast: ToastMessage | null = null;
let dismissTimer: number | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ToastMessage | null {
  return currentToast;
}

/**
 * 全局 Toast 调用入口，可在任意组件或普通函数中直接调用。
 * 统一由根节点挂载的 ToastHost 渲染，层级高于所有模态框。
 */
export function showToast(text: string, duration = DEFAULT_DURATION): void {
  if (!text) return;
  currentToast = { id: Date.now(), text };
  emit();

  if (dismissTimer !== null) {
    window.clearTimeout(dismissTimer);
  }
  dismissTimer = window.setTimeout(() => {
    currentToast = null;
    dismissTimer = null;
    emit();
  }, duration);
}

export const ToastHost: React.FC = () => {
  const toast = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return createPortal(
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.16 }}
          role="status"
          aria-live="polite"
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] px-4 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-xl shadow-lg text-xs font-medium text-slate-800 dark:text-[var(--app-dark-text)] whitespace-nowrap pointer-events-none"
        >
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
