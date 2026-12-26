import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from '../../data/mockData';
import { ThemePreset } from '../../data/themePresets';
import { AppSettings } from '../../types';
import { useAuthSession } from './profile/useAuthSession';
import {
  HomeLatestState,
  STORAGE_KEYS,
  loadStored,
  saveStored,
} from './controller/homeControllerShared';
import { useHomeAppearance } from './controller/useHomeAppearance';
import { useHomeBookmarks } from './controller/useHomeBookmarks';
import { useHomeData } from './controller/useHomeData';
import { useHomeDesktop } from './controller/useHomeDesktop';
import { useHomeModals } from './controller/useHomeModals';
import { useHomeSync } from './controller/useHomeSync';

export type { SettingsTab, HomeSyncStatus, HomeSyncController } from './controller/homeControllerShared';

export function useHomePageController() {
  const auth = useAuthSession();
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStored<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [themePresets, setThemePresets] = useState<ThemePreset[]>([]);

  const latestRef = useRef<HomeLatestState>({
    screens: [],
    activeScreenId: '',
    settings,
    themePresets,
    bookmarks: [],
    bookmarkFolders: [],
    trashEntries: [],
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  });

  const modals = useHomeModals();
  const desktop = useHomeDesktop({
    openFolderId: modals.openFolderId,
    setOpenFolderId: modals.setOpenFolderId,
  });
  const appearance = useHomeAppearance({
    settings,
    setSettings,
    themePresets,
    setThemePresets,
  });
  const bookmarks = useHomeBookmarks();
  const { sync } = useHomeSync({
    auth,
    latestRef,
    screens: desktop.screens,
    activeScreenId: desktop.activeScreenId,
    settings,
    themePresets,
    bookmarks: bookmarks.bookmarks,
    bookmarkFolders: bookmarks.bookmarkFolders,
    trashEntries: bookmarks.trashEntries,
    setScreens: desktop.setScreens,
    setActiveScreenId: desktop.setActiveScreenId,
    setSettings,
    setThemePresets,
    setOpenFolderId: modals.setOpenFolderId,
    flushLocalScreens: desktop.flushLocalScreens,
  });
  const data = useHomeData({
    desktopItems: desktop.desktopItems,
    screens: desktop.screens,
    activeScreenId: desktop.activeScreenId,
    settings,
    bookmarks: bookmarks.bookmarks,
    themePresets,
    setScreens: desktop.setScreens,
    setActiveScreenId: desktop.setActiveScreenId,
    setSettings,
    setOpenFolderId: modals.setOpenFolderId,
    persistScreens: desktop.persistScreens,
  });

  latestRef.current = {
    screens: desktop.screens,
    activeScreenId: desktop.activeScreenId,
    settings,
    themePresets,
    bookmarks: bookmarks.bookmarks,
    bookmarkFolders: bookmarks.bookmarkFolders,
    trashEntries: bookmarks.trashEntries,
    jwt: auth.jwt,
    userId: auth.user?.id ?? null,
    loading: auth.loading,
  };

  useEffect(() => {
    saveStored(STORAGE_KEYS.settings, settings);
  }, [settings]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === STORAGE_KEYS.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...loadStored<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return {
    desktopItems: desktop.desktopItems,
    screens: desktop.screens,
    activeScreenId: desktop.activeScreenId,
    activeScreen: desktop.screens.find((screen) => screen.id === desktop.activeScreenId) ?? desktop.screens[0],
    settings,
    themePresets,
    bookmarks: bookmarks.bookmarks,
    bookmarkFolders: bookmarks.bookmarkFolders,
    bookmarksLoading: bookmarks.bookmarksLoading,
    bookmarksError: bookmarks.bookmarksError,
    contextMenu: modals.contextMenu,
    isLightSurface: appearance.isLightSurface,
    activeBuiltInWallpaper: appearance.activeBuiltInWallpaper,
    isCustomImage: appearance.isCustomImage,
    setCustomWallpaperBroken: appearance.setCustomWallpaperBroken,
    rootFolders: desktop.rootFolders,
    allFolderOptions: desktop.allFolderOptions,
    activeFolder: desktop.activeFolder,
    activeBreadcrumbs: desktop.activeBreadcrumbs,
    favoritesState: modals.favoritesState,
    trashEntries: bookmarks.trashEntries,
    toolboxModalOpen: modals.toolboxModalOpen,
    profileModalOpen: modals.profileModalOpen,
    wallpaperModalOpen: modals.wallpaperModalOpen,
    folderCreateOpen: modals.folderCreateOpen,
    settingsState: modals.settingsState,
    siteModalState: modals.siteModalState,
    screenModalState: modals.screenModalState,
    auth,
    sync,
    actions: {
      ...modals.actions,
      ...desktop.actions,
      ...bookmarks.actions,
      ...appearance.actions,
      ...data.actions,
    },
  };
}

export type HomePageController = ReturnType<typeof useHomePageController>;
