import { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useState } from 'react';
import { FONT_SIZE_PRESETS } from '../settings/constants';
import {
  FONT_SIZE_ADJUST,
  FONT_STACKS,
  REMOTE_FONT_FAMILY,
  ThemePreset,
  getDefaultThemePreset,
  getWallpapersFromPresets,
  mergeThemePresets,
  themePresetToSettings,
} from '../../../data/themePresets';
import { fetchRemoteThemes, normalizeSurfaceTextColor } from '../../../services/themeApi';
import { markSettingsUpdated } from './homeControllerShared';
import { AppSettings } from '../../../types';
import { preloadWallpapers } from '../../../utils/wallpaperLoader';

interface UseHomeAppearanceParams {
  settings: AppSettings;
  setSettings: Dispatch<SetStateAction<AppSettings>>;
  themePresets: ThemePreset[];
  setThemePresets: Dispatch<SetStateAction<ThemePreset[]>>;
}

export function useHomeAppearance({
  settings,
  setSettings,
  themePresets,
  setThemePresets,
}: UseHomeAppearanceParams) {
  const [customWallpaperBroken, setCustomWallpaperBroken] = useState(false);

  const activeBuiltInWallpaper = useMemo(() => {
    const wallpapers = getWallpapersFromPresets(themePresets);
    const matched =
      wallpapers.find(
        (w) => w.id === settings.wallpaperId && w.src === settings.wallpaperUrl
      ) || wallpapers.find((w) => w.id === settings.wallpaperId);
    if (matched) return matched;
    return {
      id: settings.wallpaperId,
      name: '',
      subtitle: '',
      kind: settings.backgroundType === 'gradient' ? 'gradient' : 'image',
      src: settings.wallpaperUrl,
    };
  }, [themePresets, settings.wallpaperId, settings.wallpaperUrl, settings.backgroundType]);

  const isLightSurface = settings.surfaceMode === 'light';
  const surfaceTextColor = normalizeSurfaceTextColor(settings.surfaceTextColor, settings.surfaceMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', !isLightSurface);
  }, [isLightSurface]);

  useEffect(() => {
    const controller = new AbortController();
    fetchRemoteThemes(controller.signal)
      .then((presets) => {
        if (presets.length > 0) {
          setThemePresets((current) => mergeThemePresets(current, presets));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [setThemePresets]);

  useEffect(() => {
    const defaultPreset = getDefaultThemePreset(themePresets);
    if (!defaultPreset) return;
    setSettings((current) =>
      current.themePresetId || current.wallpaperUrl || current.customWallpaperUrl
        ? current
        : { ...current, ...themePresetToSettings(defaultPreset) }
    );
  }, [themePresets, setSettings]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadWallpapers(
        getWallpapersFromPresets(themePresets)
          .filter((wp) => wp.kind === 'image')
          .map((wp) => wp.src)
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [themePresets]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--app-accent', settings.accentColor);
    root.style.setProperty('--app-secondary', settings.secondaryColor);
    root.style.setProperty('--app-search-surface', settings.searchSurface);
    root.style.setProperty('--app-screen-bar-surface', settings.screenBarSurface);
    root.style.setProperty('--app-surface-text', surfaceTextColor);
  }, [
    settings.accentColor,
    settings.secondaryColor,
    settings.searchSurface,
    settings.screenBarSurface,
    surfaceTextColor,
  ]);

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    const stack = FONT_STACKS[settings.fontFamily] || FONT_STACKS.default;
    const adjust = String(FONT_SIZE_ADJUST[settings.fontFamily] ?? FONT_SIZE_ADJUST.default);
    const fontUrl = settings.fontUrl.trim().replace(/"/g, '');
    let cancelled = false;
    let applied = false;

    const applyFont = (family?: string) => {
      if (cancelled) return;
      applied = true;
      rootStyle.setProperty('--app-font', family ? `"${family}", ${stack}` : stack);
      rootStyle.setProperty('--app-font-size-adjust', adjust);
    };

    if (!fontUrl) {
      applyFont();
      return;
    }

    let hash = 0;
    for (let i = 0; i < fontUrl.length; i += 1) {
      hash = (hash * 31 + fontUrl.charCodeAt(i)) | 0;
    }
    const family = `${REMOTE_FONT_FAMILY}-${(hash >>> 0).toString(36)}`;

    if (document.fonts.check(`16px "${family}"`)) {
      applyFont(family);
      return;
    }

    const face = new FontFace(family, `url("${fontUrl}")`, { display: 'block' });
    const fallbackTimer = window.setTimeout(() => {
      if (!applied) applyFont();
    }, 1500);

    face
      .load()
      .then((loaded) => {
        window.clearTimeout(fallbackTimer);
        if (cancelled) return;
        document.fonts.add(loaded);
        if (!applied) applyFont(family);
      })
      .catch(() => {
        window.clearTimeout(fallbackTimer);
        applyFont();
      });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [settings.fontFamily, settings.fontUrl]);

  useEffect(() => {
    const raw = Number(settings.tileSize);
    const tileSize = Number.isFinite(raw) ? Math.min(84, Math.max(56, raw)) : 72;
    document.documentElement.style.setProperty('--tile-size', `${tileSize}px`);
  }, [settings.tileSize]);

  useEffect(() => {
    const raw = Number(settings.fontSize);
    const fontSize = FONT_SIZE_PRESETS.includes(raw as (typeof FONT_SIZE_PRESETS)[number]) ? raw : 14;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--app-font-size', `${fontSize}px`);
    rootStyle.setProperty('--text-xs', `${fontSize}px`);
    rootStyle.setProperty('--text-sm', `${fontSize + 2}px`);
    rootStyle.setProperty('--text-base', `${fontSize + 2}px`);
  }, [settings.fontSize]);

  useEffect(() => {
    setCustomWallpaperBroken(false);
  }, [settings.customWallpaperUrl, settings.wallpaperId]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    markSettingsUpdated();
    setSettings((prev) => ({ ...prev, ...patch }));
  }, [setSettings]);

  return {
    isLightSurface,
    surfaceTextColor,
    activeBuiltInWallpaper,
    isCustomImage:
      settings.wallpaperId === 'custom' &&
      Boolean(settings.customWallpaperUrl) &&
      !customWallpaperBroken,
    setCustomWallpaperBroken,
    actions: {
      handleUpdateSettings,
    },
  };
}
