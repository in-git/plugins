import React from 'react';
import { Wrench } from 'lucide-react';
import { AppModal } from '../../../components';

interface ToolboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose }) => {
  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="文龙工具箱"
      icon={<Wrench className="size-5" />}
      size="lg"
      dialogClassName="sm:max-w-[896px] h-[640px]"
      bodyClassName="min-h-[360px]"
    />
  );
};
