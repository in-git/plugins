import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

export type AppModalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'cover' | 'full';

export const APP_MODAL_DIALOG_CLASS =
  'w-full max-h-[90vh] flex flex-col rounded-3xl border border-[var(--app-modal-border)] bg-[var(--app-modal-surface)] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_80px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden text-[var(--app-modal-text)]';

export const APP_MODAL_SIDEBAR_CLASS =
  'w-48 shrink-0 border-r border-[var(--app-modal-border)] bg-[var(--app-modal-sidebar)] p-3.5 space-y-1';

const SIZE_CLASS: Record<AppModalSize, string> = {
  xs: 'sm:max-w-[360px]',
  sm: 'sm:max-w-[420px]',
  md: 'sm:max-w-[640px]',
  lg: 'sm:max-w-[900px]',
  xl: 'sm:max-w-[1100px]',
  cover: 'sm:max-w-[92vw]',
  full: 'sm:max-w-none',
};

export interface AppModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  header?: React.ReactNode;
  headerClassName?: string;
  sidebar?: React.ReactNode;
  body?: React.ReactNode;
  bodyClassName?: string;
  contentClassName?: string;
  onContentScroll?: React.UIEventHandler<HTMLDivElement>;
  footer?: React.ReactNode;
  footerClassName?: string;
  dialogClassName?: string;
  size?: AppModalSize;
  showHeader?: boolean;
  showCloseTrigger?: boolean;
  closeLabel?: string;
  children?: React.ReactNode;
}

export const AppModal: React.FC<AppModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  icon,
  header,
  headerClassName,
  sidebar,
  body,
  bodyClassName,
  contentClassName,
  onContentScroll,
  footer,
  footerClassName,
  dialogClassName,
  size = 'md',
  showHeader = true,
  showCloseTrigger = true,
  closeLabel = '关闭',
  children,
}) => {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={cn(APP_MODAL_DIALOG_CLASS, SIZE_CLASS[size], dialogClassName)}
        style={{ padding: 0 }}
      >
        <DialogTitle className="sr-only">{title || '对话框'}</DialogTitle>

        {showHeader && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 px-6 py-3 border-b border-[var(--app-modal-border)] shrink-0 bg-[var(--app-modal-bar)]',
            headerClassName
          )}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {header ?? (
              <>
                {icon && (
                  <div className="w-8 h-8 rounded-lg bg-white/70 dark:bg-white/10 text-slate-700 dark:text-[var(--app-modal-text)] flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base  tracking-tight truncate">{title}</h2>
                  {description && (
                    <p className="text-xs text-[var(--app-modal-muted)] mt-0.5 truncate">
                      {description}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {showCloseTrigger && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={closeLabel}
              onClick={onClose}
              className="shrink-0 text-[var(--app-modal-muted)] hover:bg-black/5 hover:text-[var(--app-modal-text)] dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
        )}

        {body ?? (
          <div className={cn('flex-1 flex min-h-0', bodyClassName)}>
            {sidebar}
            <div
              onScroll={onContentScroll}
              className={cn('flex-1 overflow-y-auto desk-scroll p-6', contentClassName)}
            >
              {description && header && <DialogDescription className="mb-4">{description}</DialogDescription>}
              {children}
            </div>
          </div>
        )}

        {footer && (
          <div
            className={cn(
              'flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--app-modal-border)] bg-[var(--app-modal-bar)] shrink-0',
              footerClassName
            )}
          >
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
