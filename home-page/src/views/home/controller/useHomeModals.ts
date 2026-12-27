import { useCallback, useState } from 'react';
import { DesktopItem, SystemActionKind, WebSiteItem } from '../../../types';
import { ContextMenuTarget } from '../components/ContextMenu';
import { SettingsTab } from './homeControllerShared';

export function useHomeModals() {
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [favoritesState, setFavoritesState] = useState<{
    open: boolean;
    mode: 'local' | 'cloud';
  }>({ open: false, mode: 'local' });
  const [toolboxModalOpen, setToolboxModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [folderCreateOpen, setFolderCreateOpen] = useState(false);
  const [settingsState, setSettingsState] = useState<{
    open: boolean;
    tab: SettingsTab;
  }>({ open: false, tab: 'behavior' });
  const [siteModalState, setSiteModalState] = useState<{
    open: boolean;
    site?: WebSiteItem;
    folderId?: string | null;
  }>({ open: false });
  const [screenModalState, setScreenModalState] = useState<{
    open: boolean;
    screenId: string | null;
  }>({ open: false, screenId: null });
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const showDesktopContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ kind: 'desktop', x: e.clientX, y: e.clientY });
  }, []);

  const showItemContextMenu = useCallback((e: React.MouseEvent, item: DesktopItem) => {
    setContextMenu({ kind: 'item', item, x: e.clientX, y: e.clientY });
  }, []);

  const showMoreItemMenu = useCallback(
    (e: React.MouseEvent, item: DesktopItem) => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setContextMenu({ kind: 'item', item, x: rect.right, y: rect.bottom + 4 });
    },
    []
  );

  const handleTriggerAction = useCallback((action: SystemActionKind) => {
    switch (action) {
      case 'favorites':
        setFavoritesState({ open: true, mode: 'local' });
        break;
      case 'cloud-favorites':
        setFavoritesState({ open: true, mode: 'cloud' });
        break;
      case 'toolbox':
        setToolboxModalOpen(true);
        break;
      case 'settings':
        setSettingsState({ open: true, tab: 'behavior' });
        break;
      case 'wallpaper':
        setWallpaperModalOpen(true);
        break;
      case 'profile':
        setProfileModalOpen(true);
        break;
    }
  }, []);

  const openFolder = useCallback((folderId: string) => setOpenFolderId(folderId), []);
  const closeFolder = useCallback(() => setOpenFolderId(null), []);

  const openFavorites = useCallback(() => {
    setFavoritesState({ open: true, mode: 'local' });
  }, []);
  const closeFavorites = useCallback(
    () => setFavoritesState({ open: false, mode: 'local' }),
    []
  );

  const openToolbox = useCallback(() => setToolboxModalOpen(true), []);
  const closeToolbox = useCallback(() => setToolboxModalOpen(false), []);

  const openProfile = useCallback(() => setProfileModalOpen(true), []);
  const closeProfile = useCallback(() => setProfileModalOpen(false), []);

  const openWallpaper = useCallback(() => setWallpaperModalOpen(true), []);
  const closeWallpaper = useCallback(() => setWallpaperModalOpen(false), []);

  const openCreateFolder = useCallback(() => setFolderCreateOpen(true), []);
  const closeCreateFolder = useCallback(() => setFolderCreateOpen(false), []);

  const openSettings = useCallback((tab: SettingsTab = 'behavior') => {
    setSettingsState({ open: true, tab });
  }, []);
  const closeSettings = useCallback(
    () => setSettingsState((prev) => ({ ...prev, open: false })),
    []
  );

  const openSiteEditor = useCallback((site: WebSiteItem, folderId: string | null = null) => {
    setSiteModalState({ open: true, site, folderId });
  }, []);
  const closeSiteEditor = useCallback(
    () => setSiteModalState((prev) => ({ ...prev, open: false })),
    []
  );

  const openScreenModal = useCallback((screenId: string | null = null) => {
    setScreenModalState({ open: true, screenId });
  }, []);
  const closeScreenModal = useCallback(() => {
    setScreenModalState((prev) => ({ ...prev, open: false }));
  }, []);

  return {
    openFolderId,
    setOpenFolderId,
    favoritesState,
    toolboxModalOpen,
    profileModalOpen,
    wallpaperModalOpen,
    folderCreateOpen,
    settingsState,
    siteModalState,
    screenModalState,
    contextMenu,
    actions: {
      closeContextMenu,
      showDesktopContextMenu,
      showItemContextMenu,
      showMoreItemMenu,
      handleTriggerAction,
      openFolder,
      closeFolder,
      openFavorites,
      closeFavorites,
      openToolbox,
      closeToolbox,
      openProfile,
      closeProfile,
      openWallpaper,
      closeWallpaper,
      openCreateFolder,
      closeCreateFolder,
      openSettings,
      closeSettings,
      openSiteEditor,
      closeSiteEditor,
      openScreenModal,
      closeScreenModal,
    },
  };
}
