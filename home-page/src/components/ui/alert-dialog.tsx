import * as React from 'react';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  closeLabel?: string;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确认',
  onConfirm,
  closeLabel = '关闭',
}) => {
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/20 dark:bg-black/55 backdrop-blur-md" />
        <AlertDialogPrimitive.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2',
            'rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)]',
            'backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_80px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] text-[var(--app-modal-text)] outline-none'
          )}
        >
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--app-modal-border)] bg-[var(--app-modal-bar)]">
            <AlertDialogPrimitive.Title className="text-base  tracking-tight">
              {title}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Cancel asChild>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={closeLabel}
                className="shrink-0 text-[var(--app-modal-muted)] hover:bg-black/5 hover:text-[var(--app-modal-text)] dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </Button>
            </AlertDialogPrimitive.Cancel>
          </div>

          <AlertDialogPrimitive.Description className="px-6 py-6 text-sm text-slate-600 dark:text-[var(--app-dark-muted)]">
            {description}
          </AlertDialogPrimitive.Description>

          <div className="flex items-center justify-end px-6 py-4 border-t border-[var(--app-modal-border)] bg-[var(--app-modal-bar)]">
            <AlertDialogPrimitive.Action asChild>
              <Button type="button" variant="destructive" onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </AlertDialogPrimitive.Action>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
};
