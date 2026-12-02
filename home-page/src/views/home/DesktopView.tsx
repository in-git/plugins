import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ClockAndSearch } from './components/ClockAndSearch';
import { ContextMenu } from './components/ContextMenu';
import { DesktopGrid } from './components/DesktopGrid';
import { HomePageController } from './useHomePageController';
import { ModalHost } from './ModalHost';
import brandIcon from '../../../assets/home.svg';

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
          className="absolute inset-0 transition-colors duration-200 pointer-events-none"
          style={{ backgroundColor: `rgba(2, 6, 23, ${settings.wallpaperDim / 100})` }}
        />
      </div>

      <header className="relative z-10 flex items-center justify-between px-8 pt-4 pb-1 shrink-0">
        <div className="flex items-center gap-2 shrink-0 select-none">
          <img src={brandIcon} alt="文龙办公主页 Logo" className="w-5 h-5" />
          <span
            className={`text-sm font-semibold tracking-tight whitespace-nowrap ${
              isLightSurface ? 'text-slate-800' : 'text-white/90'
            }`}
          >
            文龙办公主页
          </span>
        </div>
      </header>

      <main className="relative flex-1 flex flex-col items-center justify-start pt-[4vh] min-h-0 px-6 pb-10 overflow-y-auto desk-scroll">
        <div className="w-full max-w-5xl flex flex-col items-center gap-8">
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

      <AnimatePresence>
        {controller.toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-xl shadow-lg text-xs font-medium text-slate-800 dark:text-[var(--app-dark-text)] whitespace-nowrap pointer-events-none"
          >
            {controller.toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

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
          onOpenSettings={() => actions.openSettings('behavior')}
          onCreateFolder={actions.openCreateFolder}
        />
      )}

      <ModalHost controller={controller} />
    </div>
  );
};
