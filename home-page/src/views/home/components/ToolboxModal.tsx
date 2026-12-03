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
      contentClassName="flex items-center justify-center"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)] flex items-center justify-center">
          <Wrench className="w-6 h-6 text-slate-400" />
        </div>
        <div className="text-sm font-medium">正在开发中</div>
        <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
          文龙工具箱即将上线，敬请期待
        </div>
      </div>
    </AppModal>
  );
};
