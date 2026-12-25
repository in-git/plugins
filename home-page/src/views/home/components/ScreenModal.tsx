import React, { useEffect, useState } from 'react';
import { Check, Monitor, Trash2 } from 'lucide-react';
import { AppModal } from '../../../components';
import { Button, Input, Label } from '../../../components/ui';
import { VirtualScreen } from '../../../types';
import { cn } from '@/lib/utils';
import {
  DEFAULT_SCREEN_ICON,
  DEFAULT_SCREEN_TINT,
  normalizeScreenIcon,
  SCREEN_ICON_OPTIONS,
  SCREEN_TINTS,
} from './screenPresets';

interface ScreenModalProps {
  isOpen: boolean;
  screen: VirtualScreen | null;
  canDelete: boolean;
  onSave: (payload: { screenId: string | null; title: string; icon: string; tint: string }) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const ScreenModal: React.FC<ScreenModalProps> = ({
  isOpen,
  screen,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState(DEFAULT_SCREEN_ICON);
  const [tint, setTint] = useState(DEFAULT_SCREEN_TINT);
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(screen?.title ?? '');
    setIcon(normalizeScreenIcon(screen?.icon ?? DEFAULT_SCREEN_ICON));
    setTint(screen?.tint || DEFAULT_SCREEN_TINT);
    setTitleError(false);
  }, [isOpen, screen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setTitleError(true);
      return;
    }
    onSave({ screenId: screen?.id ?? null, title: trimmed, icon, tint });
    onClose();
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={screen ? '编辑分屏' : '新建分屏'}
      icon={<Monitor className="size-5" />}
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
            placeholder="桌面 2"
          />
          {titleError && <span className="text-xs text-red-500">请输入标题</span>}
        </div>

        <div className="flex flex-col gap-2">
          <Label>颜色</Label>
          <div className="flex items-center gap-2.5">
            {SCREEN_TINTS.map((color) => {
              const selected = tint === color;
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={`颜色 ${color}`}
                  onClick={() => setTint(color)}
                  className="h-[22px] w-[22px] rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  style={{
                    backgroundColor: color,
                    ...(selected ? { outline: `2px solid ${color}`, outlineOffset: '2px' } : {}),
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>图标</Label>
          <div className="grid grid-cols-5 justify-start gap-2">
            {SCREEN_ICON_OPTIONS.map(({ id, label, Icon }) => {
              const selected = icon === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => setIcon(id)}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                    selected
                      ? 'border-blue-500 bg-blue-500/15 text-blue-500 ring-1 ring-blue-500 dark:text-blue-300'
                      : 'border-slate-200 text-slate-500 hover:border-blue-400 hover:text-slate-800 dark:border-[var(--app-dark-border)] dark:text-slate-400 dark:hover:text-slate-200'
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </AppModal>
  );
};
