import React, { useEffect, useRef, useState } from 'react';
import type { SettingsTab } from '../useHomePageController';
import { TILE_SIZE_PRESETS } from './constants';
import { SettingsModalProps } from './types';

export function useSettingsController({
  settings,
  initialTab = 'behavior',
  onUpdateSettings,
  onExportData,
  onImportData,
  onResetAll,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const fileImportInputRef = useRef<HTMLInputElement>(null);

  const activeTileSize = TILE_SIZE_PRESETS.reduce<number>(
    (closest, size) =>
      Math.abs(size - settings.tileSize) < Math.abs(closest - settings.tileSize) ? size : closest,
    72
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = onImportData(reader.result);
        setImportStatus(ok ? 'success' : 'error');
        window.setTimeout(() => setImportStatus('idle'), 2600);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return {
    settings,
    activeTab,
    setActiveTab,
    confirmReset,
    setConfirmReset,
    importStatus,
    fileImportInputRef,
    activeTileSize,
    onUpdateSettings,
    onExportData,
    onResetAll,
    onClose,
    handleImportFile,
  };
}

export type SettingsController = ReturnType<typeof useSettingsController>;
