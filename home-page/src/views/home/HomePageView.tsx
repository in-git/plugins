import React, { useEffect, useState } from 'react';
import loadingBackground from '../../assets/background.webp';
import { DesktopView } from './DesktopView';
import { useHomePageController } from './useHomePageController';

export const HomePageView: React.FC = () => {
  const controller = useHomePageController();
  const [wallpaperReady, setWallpaperReady] = useState(false);

  useEffect(() => {
    if (wallpaperReady) return;
    const timer = window.setTimeout(() => setWallpaperReady(true), 3000);
    return () => window.clearTimeout(timer);
  }, [wallpaperReady]);

  return (
    <>
      <DesktopView
        controller={controller}
        onWallpaperReady={() => setWallpaperReady(true)}
      />
      {!wallpaperReady && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-hidden bg-[var(--app-backdrop)]">
          <img
            src={loadingBackground}
            alt=""
            className="absolute inset-0 h-full w-full object-cover brightness-50"
          />
          <span className="relative text-[clamp(32px,8vw,64px)] font-medium tracking-[0.25em] text-white/90 animate-pulse drop-shadow">
            loading
          </span>
        </div>
      )}
    </>
  );
};
