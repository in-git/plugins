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
      dialogClassName="w-[min(90vw,86.8vh)] h-[min(62vh,64.3vw)] sm:max-w-none"
    />
  );
};
