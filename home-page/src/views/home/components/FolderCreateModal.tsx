import React, { useEffect, useState } from 'react';
import { Button, Input, Label, Modal, Tooltip } from '@heroui/react';
import { Check, FolderPlus, X } from 'lucide-react';

interface FolderCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}

export const FolderCreateModal: React.FC<FolderCreateModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');

  useEffect(() => {
    if (isOpen) setName('');
  }, [isOpen]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    onClose();
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-[380px]">
          <Modal.Header>
            <Modal.Icon className="bg-accent-soft text-accent-soft-foreground">
              <FolderPlus className="size-5" />
            </Modal.Icon>
            <Modal.Heading>新建文件夹</Modal.Heading>
          </Modal.Header>

          <form onSubmit={submit}>
            <Modal.Body>
              <div className="flex flex-col gap-2">
                <Label htmlFor="new-folder-name">文件夹名称</Label>
                <Input
                  id="new-folder-name"
                  autoFocus
                  fullWidth
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="请输入文件夹名称"
                />
              </div>
            </Modal.Body>

            <Modal.Footer>
              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  type="button"
                  variant="ghost"
                  aria-label="取消"
                  onPress={onClose}
                >
                  <X className="size-4" />
                </Button>
                <Tooltip.Content placement="top">
                  <p>取消</p>
                </Tooltip.Content>
              </Tooltip>

              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  type="submit"
                  variant="primary"
                  aria-label="创建文件夹"
                  isDisabled={!name.trim()}
                >
                  <Check className="size-4" />
                </Button>
                <Tooltip.Content placement="top">
                  <p>创建文件夹</p>
                </Tooltip.Content>
              </Tooltip>
            </Modal.Footer>
          </form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
};
