import { AppSettings } from '../../../types';
import type { SettingsTab } from '../useHomePageController';

export interface SegmentedOption {
  id: string;
  label: string;
}

export interface SettingsModalProps {
  settings: AppSettings;
  initialTab?: SettingsTab;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportData: () => void;
  onImportData: (jsonText: string) => boolean;
  onResetAll: () => void;
  onClose: () => void;
}
