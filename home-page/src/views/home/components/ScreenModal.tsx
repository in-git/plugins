import React, { useEffect, useState } from 'react';
import { Check, Monitor, Trash2 } from 'lucide-react';
import { AppModal } from '../../../components';
import { Button, Input, Label } from '../../../components/ui';
import { VirtualScreen } from '../../../types';
import { cn } from '@/lib/utils';
import {
  DEFAULT_SCREEN_ICON,
  normalizeScreenIcon,
  SCREEN_ICON_OPTIONS,
} from './screenPresets';

interface ScreenModalProps {
  isOpen: boolean;
  screen: VirtualScreen | null;
  defaultTitle: string;
  canDelete: boolean;
  onSave: (payload: { screenId: string | null; title: string; icon: string }) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ScreenModal: React.FC<ScreenModalProps> = ({
  isOpen,
  screen,
  defaultTitle,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState(DEFAULT_SCREEN_ICON);
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(screen?.title ?? defaultTitle);
    setIcon(normalizeScreenIcon(screen?.icon ?? DEFAULT_SCREEN_ICON));
    setTitleError(false);
  }, [isOpen, screen, defaultTitle]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setTitleError(true);
      return;
    }
    onSave({ screenId: screen?.id ?? null, title: trimmed, icon });
    onClose();
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={screen ? '编辑分屏' : '新建分屏'}
      icon={<Monitor className="size-5" fill="currentColor" />}
      size="sm"
      dialogClassName="w-[min(92vw,640px)] h-[min(82vh,480px,60vw)] sm:max-w-none"
      footer={
        <>
          {screen && canDelete && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onDelete(screen.id);
                onClose();
              }}
              className="mr-auto text-red-500 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-500/15 dark:hover:text-red-300"
            >
              <Trash2 className="size-4" />
              删除分屏
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" form="screen-form">
            <Check className="size-4" />
            {screen ? '保存' : '创建分屏'}
          </Button>
        </>
      }
    >
      <form id="screen-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="screen-title">标题</Label>
          <Input
            id="screen-title"
            autoFocus
            maxLength={24}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError(false);
            }}
            placeholder={defaultTitle}
          />
          {titleError && <span className="text-xs text-red-500">请输入标题</span>}
        </div>

        <div className="flex flex-col gap-2">
          <Label>图标</Label>
          <div className="flex flex-wrap gap-2">
            {SCREEN_ICON_OPTIONS.map(({ id, Icon }) => {
              const selected = icon === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setIcon(id)}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                    selected
                      ? 'border-blue-500 bg-blue-500/15 ring-1 ring-blue-500'
                      : 'border-slate-200 hover:border-blue-400 dark:border-[var(--app-dark-border)]'
                  )}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    style={{ color: '#000000' }}
                    fill="#ffffff"
                    strokeWidth={1.75}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </AppModal>
  );
};
