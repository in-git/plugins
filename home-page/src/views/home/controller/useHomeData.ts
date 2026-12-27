import { Dispatch, SetStateAction, useCallback } from 'react';
import { showToast } from '../../../components/Toast';
import { DEFAULT_SETTINGS, INITIAL_DESKTOP_ITEMS } from '../../../data/mockData';
import { ThemePreset, getDefaultThemePreset, themePresetToSettings } from '../../../data/themePresets';
import {
  AppSettings,
  BookmarkEntry,
  DesktopItem,
  VirtualScreen,
} from '../../../types';
import { normalizeUrl } from '../../../utils/url';
import {
  DEFAULT_SCREEN_ID,
  createDefaultScreen,
  markSettingsUpdated,
  normalizeScreens,
} from './homeControllerShared';

interface UseHomeDataParams {
  desktopItems: DesktopItem[];
  screens: VirtualScreen[];
  activeScreenId: string;
  settings: AppSettings;
  bookmarks: BookmarkEntry[];
  themePresets: ThemePreset[];
  setScreens: Dispatch<SetStateAction<VirtualScreen[]>>;
  setActiveScreenId: Dispatch<SetStateAction<string>>;
  setSettings: Dispatch<SetStateAction<AppSettings>>;
  setOpenFolderId: Dispatch<SetStateAction<string | null>>;
  persistScreens: (nextScreens: VirtualScreen[], nextActiveScreenId: string) => boolean;
}

export function useHomeData({
  desktopItems,
  screens,
  activeScreenId,
  settings,
  bookmarks,
  themePresets,
  setScreens,
  setActiveScreenId,
  setSettings,
  setOpenFolderId,
  persistScreens,
}: UseHomeDataParams) {
  const handleExportData = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      desktopItems,
      screens,
      activeScreenId,
      settings,
      bookmarks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wenlong-home-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出桌面配置备份');
  }, [desktopItems, screens, activeScreenId, settings, bookmarks, showToast]);

  const handleImportData = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        const importedScreens = normalizeScreens(parsed?.screens);
        const nextScreens =
          importedScreens.length > 0
            ? importedScreens
            : Array.isArray(parsed?.desktopItems)
              ? [createDefaultScreen(parsed.desktopItems as DesktopItem[])]
              : null;
        if (!nextScreens) return false;
        const nextActiveScreenId = nextScreens.some((screen) => screen.id === parsed?.activeScreenId)
          ? (parsed.activeScreenId as string)
          : nextScreens[0].id;
        if (!persistScreens(nextScreens, nextActiveScreenId)) return false;
        setScreens(nextScreens);
        setActiveScreenId(nextActiveScreenId);
        setOpenFolderId(null);
        if (parsed.settings) {
          markSettingsUpdated();
          setSettings((prev) => ({
            ...prev,
            ...parsed.settings,
          }));
        }
        showToast('配置已成功导入，浏览器收藏夹保持不变');
        return true;
      } catch {
        return false;
      }
    },
    [persistScreens, setScreens, setActiveScreenId, setOpenFolderId, setSettings, showToast]
  );

  const handleResetAll = useCallback(() => {
    const nextScreens = [createDefaultScreen(INITIAL_DESKTOP_ITEMS)];
    if (!persistScreens(nextScreens, DEFAULT_SCREEN_ID)) return;
    setScreens(nextScreens);
    setActiveScreenId(DEFAULT_SCREEN_ID);
    const defaultPreset = getDefaultThemePreset(themePresets);
    markSettingsUpdated();
    setSettings(
      defaultPreset
        ? { ...DEFAULT_SETTINGS, ...themePresetToSettings(defaultPreset) }
        : DEFAULT_SETTINGS
    );
    setOpenFolderId(null);
    showToast('已恢复默认桌面与设置');
  }, [persistScreens, setScreens, setActiveScreenId, setOpenFolderId, setSettings, showToast, themePresets]);

  const openUrlDirect = useCallback(
    (url: string) => {
      const target = normalizeUrl(url);
      if (settings.openInNewTab) {
        window.open(target, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = target;
      }
    },
    [settings.openInNewTab]
  );

  return {
    actions: {
      handleExportData,
      handleImportData,
      handleResetAll,
      openUrlDirect,
    },
  };
}
