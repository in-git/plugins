import React from 'react';
import { AnimatePresence } from 'motion/react';
import { FavoritesModal } from './components/FavoritesModal';
import { FolderCreateModal } from './components/FolderCreateModal';
import { FolderModal } from './components/FolderModal';
import { SettingsModal } from './components/SettingsModal';
import { SiteEditModal } from './components/SiteEditModal';
import { WallpaperModal } from './components/WallpaperModal';
import { HomePageController } from './useHomePageController';

interface ModalHostProps {
  controller: HomePageController;
}

export const ModalHost: React.FC<ModalHostProps> = ({ controller }) => {
  const { actions } = controller;
  const {
    settings,
    bookmarks,
    bookmarksLoading,
    bookmarksError,
    desktopItems,
    activeFolder,
    activeBreadcrumbs,
    favoritesState,
    wallpaperModalOpen,
    folderCreateOpen,
    settingsState,
    siteModalState,
    allFolderOptions,
  } = controller;

  return (
    <AnimatePresence>
      {activeFolder && (
        <FolderModal
          key={`folder-modal-${activeFolder.id}`}
          folder={activeFolder}
          breadcrumbs={activeBreadcrumbs}
          openInNewTab={settings.openInNewTab}
          onClose={actions.closeFolder}
          onSelectFolder={actions.openFolder}
          onRenameFolder={actions.handleRenameFolder}
          onReorderInFolder={actions.handleReorderInFolder}
          onMoveItemIntoFolder={actions.handleMoveItemToFolder}
          onMoveItemOutToDesktop={actions.handleMoveItemOutToDesktop}
          onEditSite={actions.openSiteEditor}
          onDeleteItemInFolder={actions.handleDeleteItemInFolder}
          onOpenFavoritesForFolder={actions.openFavorites}
          onDissolveFolder={actions.handleDissolveFolder}
          onDeleteFolder={actions.handleDeleteDesktopItem}
        />
      )}

      {favoritesState.open && (
        <FavoritesModal
          key={`favorites-modal-${favoritesState.targetFolderId || 'desktop'}`}
          bookmarks={bookmarks}
          desktopItems={desktopItems}
          defaultTargetFolderId={favoritesState.targetFolderId}
          openInNewTab={settings.openInNewTab}
          bookmarksLoading={bookmarksLoading}
          bookmarksError={bookmarksError}
          onClose={actions.closeFavorites}
          onReloadBookmarks={actions.reloadBookmarks}
          onAddToDesktop={actions.handleAddBookmarkToDesktop}
          onDeleteBookmark={actions.handleDeleteBookmark}
        />
      )}

      {wallpaperModalOpen && (
        <WallpaperModal
          key="wallpaper-modal"
          settings={settings}
          onUpdateSettings={actions.handleUpdateSettings}
          onClose={actions.closeWallpaperModal}
        />
      )}

      <FolderCreateModal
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
          key={`site-edit-modal-${siteModalState.site.id}`}
          site={siteModalState.site}
          initialFolderId={siteModalState.folderId}
          folderOptions={allFolderOptions}
          onSaveSite={actions.handleSaveSite}
          onClose={actions.closeSiteEditor}
        />
      )}
    </AnimatePresence>
  );
};
