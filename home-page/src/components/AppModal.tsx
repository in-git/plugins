import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { HintTooltip } from './ui/tooltip';

export type AppModalSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'cover' | 'full';

export const APP_MODAL_DIALOG_CLASS =
  'w-full max-h-[90vh] flex flex-col rounded-3xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl overflow-hidden text-slate-900 dark:text-[var(--app-dark-text)]';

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
  footer?: React.ReactNode;
  footerClassName?: string;
  dialogClassName?: string;
  size?: AppModalSize;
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
  footer,
  footerClassName,
  dialogClassName,
  size = 'md',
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

        <div
          className={cn(
            'flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0 bg-slate-50/90 dark:bg-slate-950/50',
            headerClassName
          )}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {header ?? (
              <>
                {icon && (
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)] text-slate-700 dark:text-[var(--app-dark-text)] flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight truncate">{title}</h2>
                  {description && (
                    <p className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] mt-0.5 truncate">
                      {description}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {showCloseTrigger && (
            <HintTooltip label={closeLabel} side="bottom">
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={closeLabel}
                onClick={onClose}
                className="shrink-0 text-slate-500 dark:text-[var(--app-dark-muted)]"
              >
                <X className="w-4 h-4" />
              </Button>
            </HintTooltip>
          )}
        </div>

        {body ?? (
          <div className={cn('flex-1 flex min-h-0', bodyClassName)}>
            {sidebar}
            <div className={cn('flex-1 overflow-y-auto desk-scroll p-6', contentClassName)}>
              {description && header && <DialogDescription className="mb-4">{description}</DialogDescription>}
              {children}
            </div>
          </div>
        )}

        {footer && (
          <div
            className={cn(
              'flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200/80 dark:border-[var(--app-dark-border)] bg-slate-50/60 dark:bg-[var(--app-dark-surface-soft)] shrink-0',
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
