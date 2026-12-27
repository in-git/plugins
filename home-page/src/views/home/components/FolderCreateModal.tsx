import React, { useEffect, useState } from 'react';
import { Check, FolderPlus } from 'lucide-react';
import { AppModal } from '../../../components';
import { Button, HintTooltip, Input, Label } from '../../../components/ui';

interface FolderCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
  initialName?: string;
  title?: string;
  confirmLabel?: string;
}

export const FolderCreateModal: React.FC<FolderCreateModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  initialName = '',
  title = '新建文件夹',
  confirmLabel = '创建文件夹',
}) => {
  const [name, setName] = useState('');

  useEffect(() => {
    if (isOpen) setName(initialName);
  }, [isOpen, initialName]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    onClose();
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={<FolderPlus className="size-5" />}
      size="sm"
      dialogClassName="w-[min(92vw,480px)] max-h-[min(82vh,300px,60vw)] sm:max-w-none"
      footer={
        <HintTooltip label={confirmLabel} side="top">
          <Button type="submit" form="new-folder-form" disabled={!name.trim()}>
            <Check className="size-4" />
            {confirmLabel}
          </Button>
        </HintTooltip>
      }
    >
      <form id="new-folder-form" onSubmit={submit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-folder-name">文件夹名称</Label>
          <Input
            id="new-folder-name"
            autoFocus
            maxLength={Math.max(24, initialName.length)}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="请输入文件夹名称"
          />
        </div>
      </form>
    </AppModal>
  );
};
