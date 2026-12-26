import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { AppModal } from '../../../components';
import { AboutTab } from '../settings/AboutTab';
import { BehaviorTab } from '../settings/BehaviorTab';
import { DataTab } from '../settings/DataTab';
import { SettingsSidebar } from '../settings/SettingsSidebar';
import { SettingsModalProps } from '../settings/types';
import { useSettingsController } from '../settings/useSettingsController';

export const SettingsModal: React.FC<SettingsModalProps> = (props) => {
  const controller = useSettingsController(props);
  const { activeTab, setActiveTab, onClose } = controller;

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title="设置"
      icon={<SlidersHorizontal className="w-4 h-4" />}
      sidebar={<SettingsSidebar activeTab={activeTab} onChangeTab={setActiveTab} />}
      contentClassName="flex-1 overflow-y-auto desk-scroll p-6 space-y-6"
      dialogClassName="w-[min(92vw,900px)] h-[min(82vh,620px,80vw)] sm:max-w-none"
    >
      {activeTab === 'behavior' && <BehaviorTab controller={controller} />}
      {activeTab === 'about' && <AboutTab />}
      {activeTab === 'data' && <DataTab controller={controller} />}
    </AppModal>
  );
};
