import React, { useCallback } from 'react';
import { AnimatePresence } from 'motion/react';
import { FavoritesModal } from './components/FavoritesModal';
import { FolderCreateModal } from './components/FolderCreateModal';
import { FolderModal } from './components/FolderModal';
import { ProfileModal } from './profile/ProfileModal';
import { ScreenModal } from './components/ScreenModal';
import { SettingsModal } from './components/SettingsModal';
import { SiteEditModal } from './components/SiteEditModal';
import { ToolboxModal } from './components/ToolboxModal';
import { WallpaperModal } from './components/WallpaperModal';
import { DEFAULT_SCREEN_ID } from './controller/homeControllerShared';
import { HomePageController } from './useHomePageController';

interface ModalHostProps {
  controller: HomePageController;
  onHandoffDesktopItem?: (
    itemId: string,
    clientX: number,
    clientY: number,
    pointerId: number,
    closeModal: () => void,
  ) => void;
}

export const ModalHost: React.FC<ModalHostProps> = ({
  controller,
  onHandoffDesktopItem,
}) => {
  const { actions } = controller;
  const {
    settings,
    bookmarks,
    bookmarkFolders,
    browserBookmarkTree,
    bookmarksLoading,
    bookmarksError,
    desktopItems,
    activeFolder,
    activeBreadcrumbs,
    favoritesState,
    trashEntries,
    toolboxModalOpen,
    profileModalOpen,
    wallpaperModalOpen,
    folderCreateOpen,
    themePresets,
    settingsState,
    siteModalState,
    screenModalState,
    screens,
    auth,
    sync,
    allFolderOptions,
    isLightSurface,
  } = controller;

  const handoffFavoritesItem = useCallback(
    (itemId: string, clientX: number, clientY: number, pointerId: number) =>
      onHandoffDesktopItem?.(itemId, clientX, clientY, pointerId, actions.closeFavorites),
    [onHandoffDesktopItem, actions.closeFavorites]
  );
  const handoffFolderItem = useCallback(
    (itemId: string, clientX: number, clientY: number, pointerId: number) =>
      onHandoffDesktopItem?.(itemId, clientX, clientY, pointerId, actions.closeFolder),
    [onHandoffDesktopItem, actions.closeFolder]
  );

  const usedScreenTitles = new Set(screens.map((screen) => screen.title));
  let nextScreenIndex = 1;
  while (usedScreenTitles.has(`桌面${nextScreenIndex}`)) nextScreenIndex += 1;
  const defaultScreenTitle = `桌面${nextScreenIndex}`;

  return (
    <AnimatePresence>
      {activeFolder && (
        <FolderModal
          key={`folder-modal-${activeFolder.id || 'unknown'}`}
          folder={activeFolder}
          breadcrumbs={activeBreadcrumbs}
          openInNewTab={settings.openInNewTab}
          isLightSurface={isLightSurface}
          onClose={actions.closeFolder}
          onSelectFolder={actions.openFolder}
          onRenameFolder={actions.handleRenameFolder}
          onReorderInFolder={actions.handleReorderInFolder}
          onMoveItemIntoFolder={actions.handleMoveItemToFolder}
          onMoveItemOutToDesktop={actions.handleMoveItemOutToDesktop}
          onHandoffDesktopItem={handoffFolderItem}
          onDeleteItemInFolder={actions.handleDeleteItemInFolder}
        />
      )}

      {favoritesState.open && (
        <FavoritesModal
          key={`favorites-modal-${favoritesState.mode}`}
          mode={favoritesState.mode}
          bookmarks={favoritesState.mode === 'local' ? bookmarks : []}
          bookmarkFolders={favoritesState.mode === 'local' ? bookmarkFolders : []}
          browserBookmarkTree={favoritesState.mode === 'local' ? browserBookmarkTree : []}
          cloudBookmarks={favoritesState.mode === 'cloud' ? sync.cloudBookmarks : null}
          trashEntries={favoritesState.mode === 'local' ? trashEntries : []}
          desktopItems={desktopItems}
          isLightSurface={isLightSurface}
          openInNewTab={settings.openInNewTab}
          bookmarksLoading={bookmarksLoading}
          bookmarksError={bookmarksError}
          onClose={actions.closeFavorites}
          onReloadBookmarks={actions.reloadBookmarks}
          onAddToDesktop={actions.handleAddBookmarkToDesktop}
          onHandoffDesktopItem={handoffFavoritesItem}
          onAddFolderToDesktop={actions.handleAddBookmarkFolderToDesktop}
          onDeleteBookmark={actions.handleDeleteBookmark}
          onEditBookmark={actions.handleUpdateBookmark}
          onMoveBookmark={actions.handleMoveBookmarkToFolder}
          onCreateFolder={actions.handleCreateBrowserFolder}
          onRenameFolder={actions.handleRenameBrowserFolder}
          onReorderItem={actions.handleReorderBrowserItem}
          onRestoreTrashEntry={actions.handleRestoreBookmark}
          onDeleteTrashEntryPermanently={actions.handleDeleteBookmarkPermanently}
        />
      )}

      <ToolboxModal
        key="toolbox-modal"
        isOpen={toolboxModalOpen}
        onClose={actions.closeToolbox}
      />

      {profileModalOpen && (
        <ProfileModal
          key="profile-modal"
          isOpen
          auth={auth}
          sync={sync}
          bookmarks={bookmarks}
          browserBookmarkTree={browserBookmarkTree}
          onClose={actions.closeProfile}
        />
      )}

      {wallpaperModalOpen && (
        <WallpaperModal
          key="wallpaper-modal"
          settings={settings}
          themePresets={themePresets}
          onUpdateSettings={actions.handleUpdateSettings}
          onClose={actions.closeWallpaper}
        />
      )}

      <FolderCreateModal
        key="folder-create-modal"
        isOpen={folderCreateOpen}
        onClose={actions.closeCreateFolder}
        onCreate={actions.handleCreateFolder}
      />

      {settingsState.open && (
        <SettingsModal
          key="settings-modal"
          settings={settings}
          initialTab={settingsState.tab}
          onUpdateSettings={actions.handleUpdateSettings}
          onExportData={actions.handleExportData}
          onImportData={actions.handleImportData}
          onResetAll={actions.handleResetAll}
          onClose={actions.closeSettings}
        />
      )}

      {siteModalState.open && siteModalState.site && (
        <SiteEditModal
          key={`site-edit-modal-${siteModalState.site.id || 'unknown'}`}
          site={siteModalState.site}
          initialFolderId={siteModalState.folderId}
          folderOptions={allFolderOptions}
          onSaveSite={actions.handleSaveSite}
          onClose={actions.closeSiteEditor}
        />
      )}

      <ScreenModal
        key={`screen-modal-${screenModalState.screenId ?? 'new'}`}
        isOpen={screenModalState.open}
        defaultTitle={defaultScreenTitle}
        canDelete={
          screens.length > 1 && screenModalState.screenId !== DEFAULT_SCREEN_ID
        }
        screen={
          screenModalState.screenId
            ? screens.find((screen) => screen.id === screenModalState.screenId) ?? null
            : null
        }
        onSave={actions.saveScreen}
        onDelete={actions.deleteScreen}
        onClose={actions.closeScreenModal}
      />
    </AnimatePresence>
  );
};
