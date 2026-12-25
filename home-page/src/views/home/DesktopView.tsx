import React from 'react';
import { ClockAndSearch } from './components/ClockAndSearch';
import { ContextMenu } from './components/ContextMenu';
import { DesktopGrid } from './components/DesktopGrid';
import { ScreenBar } from './components/ScreenBar';
import { HomePageController } from './useHomePageController';
import { ModalHost } from './ModalHost';

interface DesktopViewProps {
  controller: HomePageController;
}

export const DesktopView: React.FC<DesktopViewProps> = ({ controller }) => {
  const { actions } = controller;
  const { settings, isLightSurface, activeBuiltInWallpaper, isCustomImage } = controller;

  return (
    <div
      onClick={actions.closeContextMenu}
      onContextMenu={actions.showDesktopContextMenu}
      className="relative w-screen h-screen overflow-hidden flex flex-col"
    >
      <div className="absolute inset-0 -z-20 overflow-hidden bg-slate-950">
        {isCustomImage ? (
          <img
            src={settings.customWallpaperUrl}
            alt="桌面壁纸"
            referrerPolicy="no-referrer"
            onError={() => controller.setCustomWallpaperBroken(true)}
            style={{
              filter: settings.wallpaperBlur > 0 ? `blur(${settings.wallpaperBlur}px)` : undefined,
              transform: settings.wallpaperBlur > 0 ? 'scale(1.06)' : undefined,
            }}
            className="w-full h-full object-cover transition-all duration-300"
          />
        ) : activeBuiltInWallpaper.kind === 'image' ? (
          <img
            src={activeBuiltInWallpaper.src}
            alt={activeBuiltInWallpaper.name}
            referrerPolicy="no-referrer"
            style={{
              filter: settings.wallpaperBlur > 0 ? `blur(${settings.wallpaperBlur}px)` : undefined,
              transform: settings.wallpaperBlur > 0 ? 'scale(1.06)' : undefined,
            }}
            className="w-full h-full object-cover transition-all duration-300"
          />
        ) : (
          <div
            className="w-full h-full transition-all duration-300"
            style={{ background: activeBuiltInWallpaper.src }}
          />
        )}

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(to bottom, rgba(2, 6, 23, 0.28) 0%, rgba(2, 6, 23, 0) 45%), rgba(2, 6, 23, ${Math.max(settings.wallpaperDim, 55) / 100})`,
          }}
        />
      </div>

      <main className="relative flex-1 flex flex-col items-center justify-start pt-[4vh] min-h-0 px-6 pb-10 overflow-y-auto desk-scroll">
        <div className="w-full max-w-5xl flex flex-col items-center gap-6">
          <ClockAndSearch
            showClock={settings.showClock}
            showSearchBar={settings.showSearchBar}
            searchEngine={settings.searchEngine}
            openInNewTab={settings.openInNewTab}
            isLightSurface={isLightSurface}
            desktopItems={controller.desktopItems}
            bookmarks={controller.bookmarks}
            onChangeSearchEngine={(engine) =>
              actions.handleUpdateSettings({ searchEngine: engine })
            }
            onOpenFolder={actions.openFolder}
            onAddBookmarkToDesktop={actions.handleAddBookmarkToDesktop}
          />

          <ScreenBar
            screens={controller.screens}
            activeScreenId={controller.activeScreenId}
            isLightSurface={isLightSurface}
            onSelectScreen={actions.selectScreen}
            onCreateScreen={() => actions.openScreenModal(null)}
            onEditScreen={actions.openScreenModal}
          />

          <DesktopGrid
            items={controller.desktopItems}
            density={settings.gridDensity}
            openInNewTab={settings.openInNewTab}
            isLightSurface={isLightSurface}
            onReorderItems={actions.handleReorderDesktopItems}
            onMoveItemToFolder={actions.handleMoveItemToFolder}
            onOpenFolder={actions.openFolder}
            onTriggerAction={actions.handleTriggerAction}
            onContextMenuItem={actions.showItemContextMenu}
            onMoreClickItem={actions.showMoreItemMenu}
          />
        </div>
      </main>

      {controller.contextMenu && (
        <ContextMenu
          target={controller.contextMenu}
          folders={controller.rootFolders}
          onClose={actions.closeContextMenu}
          onOpenSite={actions.openUrlDirect}
          onEditSite={actions.openSiteEditor}
          onMoveSiteToFolder={actions.handleMoveItemToFolder}
          onDeleteDesktopItem={actions.handleDeleteDesktopItem}
          onOpenFolder={actions.openFolder}
          onDissolveFolder={actions.handleDissolveFolder}
          onOpenFavorites={() => actions.openFavorites(null)}
          onOpenProfile={actions.openProfile}
          onOpenSettings={() => actions.openSettings('behavior')}
          onCreateFolder={actions.openCreateFolder}
        />
      )}

      <ModalHost controller={controller} />
    </div>
  );
};
