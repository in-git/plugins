import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClockAndSearch } from './components/ClockAndSearch';
import { ContextMenu } from './components/ContextMenu';
import { DesktopDragHandoff, DesktopGrid } from './components/DesktopGrid';
import { ScreenBar } from './components/ScreenBar';
import { HomePageController } from './useHomePageController';
import { ModalHost } from './ModalHost';
import { useCachedImageUrl } from '../../utils/wallpaperCache';
import { isWallpaperReady, preloadWallpaper } from '../../utils/wallpaperLoader';
import { createWallpaperPlaceholderBackground } from '../../utils/wallpaperPlaceholder';

interface DesktopViewProps {
  controller: HomePageController;
}

interface BackdropLayer {
  src: string;
  kind: 'image' | 'gradient';
  blur: number;
}

const WallpaperLayerView: React.FC<{ layer: BackdropLayer; alt: string }> = ({ layer, alt }) => {
  const imageSrc = useCachedImageUrl(layer.kind === 'image' ? layer.src : '');
  const style: React.CSSProperties = {
    filter: layer.blur > 0 ? `blur(${layer.blur}px)` : undefined,
    transform: layer.blur > 0 ? 'scale(1.06)' : undefined,
  };
  if (!layer.src || layer.kind === 'gradient') {
    return (
      <div
        data-wallpaper
        className="w-full h-full transition-all duration-300"
        style={{ background: layer.src, ...style }}
      />
    );
  }
  return (
    <img
      data-wallpaper
      src={imageSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      style={style}
      className="w-full h-full object-cover transition-all duration-300"
    />
  );
};

const WallpaperBackdrop: React.FC<{
  target: BackdropLayer;
  alt: string;
  placeholder?: string;
  onError?: () => void;
}> = ({ target, alt, placeholder, onError }) => {
  const [current, setCurrent] = useState<BackdropLayer>(() =>
    target.kind === 'gradient' || isWallpaperReady(target.src)
      ? target
      : { src: placeholder || '', kind: 'gradient', blur: target.blur }
  );
  const [previous, setPrevious] = useState<BackdropLayer | null>(null);
  const currentRef = useRef(current);
  currentRef.current = current;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const clearTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    const commit = (next: BackdropLayer) => {
      if (cancelled) return;
      const prev = currentRef.current;
      if (prev.src === next.src && prev.kind === next.kind) {
        if (prev.blur !== next.blur) {
          const updated = { ...prev, blur: next.blur };
          currentRef.current = updated;
          setCurrent(updated);
        }
        return;
      }
      setPrevious(prev);
      currentRef.current = next;
      setCurrent(next);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => setPrevious(null), 450);
    };

    if (!target.src || target.kind === 'gradient' || isWallpaperReady(target.src)) {
      commit(target);
      return () => {
        cancelled = true;
      };
    }

    if (placeholder) {
      commit({ src: placeholder, kind: 'gradient', blur: target.blur });
    }

    void preloadWallpaper(target.src).then((ok) => {
      if (cancelled) return;
      if (ok) commit(target);
      else onErrorRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, [target.src, target.kind, target.blur, placeholder]);

  return (
    <>
      {previous && (
        <div className="absolute inset-0">
          <WallpaperLayerView layer={previous} alt={alt} />
        </div>
      )}
      <div key={`${current.kind}:${current.src}`} className="absolute inset-0 animate-wallpaper-in">
        <WallpaperLayerView layer={current} alt={alt} />
      </div>
    </>
  );
};

export const DesktopView: React.FC<DesktopViewProps> = ({ controller }) => {
  const { actions } = controller;
  const { settings, isLightSurface, activeBuiltInWallpaper, isCustomImage } = controller;
  const blur = settings.wallpaperBlur;
  const brightness = Math.min(100, Math.max(50, settings.wallpaperBrightness));
  const backdropFilter =
    brightness !== 100 || settings.wallpaperGrayscale > 0
      ? `brightness(${brightness / 100}) grayscale(${settings.wallpaperGrayscale / 100})`
      : undefined;
  const videoActive =
    settings.backgroundType === 'video' && (settings.videoUrl || settings.videoCoverUrl);
  const imageTarget: BackdropLayer = isCustomImage
    ? { src: settings.customWallpaperUrl, kind: 'image', blur }
    : activeBuiltInWallpaper.kind === 'image'
      ? { src: activeBuiltInWallpaper.src, kind: 'image', blur }
      : { src: activeBuiltInWallpaper.src, kind: 'gradient', blur };
  const placeholderBackground = useMemo(
    () =>
      createWallpaperPlaceholderBackground({
        seed: imageTarget.src,
        accentColor: settings.accentColor,
        secondaryColor: settings.secondaryColor,
        surfaceMode: settings.surfaceMode,
      }),
    [imageTarget.src, settings.accentColor, settings.secondaryColor, settings.surfaceMode]
  );

  const desktopDragHandoffRef = useRef<DesktopDragHandoff | null>(null);
  const registerDragHandoff = useCallback((fn: DesktopDragHandoff | null) => {
    desktopDragHandoffRef.current = fn;
  }, []);
  const handoffBookmarkToDesktop = useCallback(
    (bm: import('../../types').BookmarkEntry, clientX: number, clientY: number, pointerId: number) => {
      const itemId = actions.handleAddBookmarkToDesktop(bm, null);
      actions.closeFavorites();
      desktopDragHandoffRef.current?.(itemId, clientX, clientY, pointerId);
    },
    [actions],
  );

  return (
    <div
      onClick={actions.closeContextMenu}
      onContextMenu={actions.showDesktopContextMenu}
      className="relative w-screen h-screen overflow-hidden flex flex-col"
    >
      <div className="absolute inset-0 z-0 overflow-hidden bg-[var(--app-backdrop)]">
        <div className="absolute inset-0" style={{ filter: backdropFilter }}>
          {videoActive ? (
            settings.videoUrl ? (
              <video
                className="w-full h-full object-cover"
                src={settings.videoUrl}
                poster={settings.videoCoverUrl || undefined}
                autoPlay
                muted
                loop
                playsInline
                style={{
                  filter: blur > 0 ? `blur(${blur}px)` : undefined,
                }}
              />
            ) : (
              <img
                className="w-full h-full object-cover"
                src={settings.videoCoverUrl}
                alt=""
                referrerPolicy="no-referrer"
              />
            )
          ) : (
            <WallpaperBackdrop
              target={imageTarget}
              alt={isCustomImage ? '桌面壁纸' : activeBuiltInWallpaper.name}
              placeholder={placeholderBackground}
              onError={isCustomImage ? () => controller.setCustomWallpaperBroken(true) : undefined}
            />
          )}
        </div>

        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(to bottom, rgba(2, 6, 23, 0.28) 0%, rgba(2, 6, 23, 0) 45%), color-mix(in srgb, var(--app-secondary) 10%, transparent), rgba(2, 6, 23, ${Math.max(settings.wallpaperDim, 55) / 100})`,
          }}
        />
      </div>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-start pt-[4vh] min-h-0 px-6 pb-10 overflow-y-auto desk-scroll">
        <div className="w-full max-w-5xl flex flex-col items-center gap-6">
          <ClockAndSearch
            showClock={settings.showClock}
            showSearchBar={settings.showSearchBar}
            searchEngine={settings.searchEngine}
            openInNewTab={settings.openInNewTab}
            searchSurface={settings.searchSurface}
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
            onReorderScreens={actions.reorderScreens}
            onCreateScreen={() => actions.openScreenModal(null)}
            onEditScreen={actions.openScreenModal}
          />

          <DesktopGrid
            onRegisterDragHandoff={registerDragHandoff}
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

      <ModalHost controller={controller} onHandoffBookmarkToDesktop={handoffBookmarkToDesktop} />
    </div>
  );
};
