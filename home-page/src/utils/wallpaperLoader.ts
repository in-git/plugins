import { hasCachedWallpaper } from './wallpaperCache';

const readyUrls = new Set<string>();
const pendingUrls = new Map<string, Promise<boolean>>();

export function isWallpaperReady(url: string): boolean {
  return readyUrls.has(url) || hasCachedWallpaper(url);
}

export function preloadWallpaper(url: string): Promise<boolean> {
  if (!url) return Promise.resolve(false);
  if (readyUrls.has(url)) return Promise.resolve(true);
  const pending = pendingUrls.get(url);
  if (pending) return pending;

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    const finish = (ok: boolean) => {
      if (ok) readyUrls.add(url);
      pendingUrls.delete(url);
      resolve(ok);
    };
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(
          () => finish(true),
          () => finish(true)
        );
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = url;
  });

  pendingUrls.set(url, promise);
  return promise;
}

export function preloadWallpapers(urls: string[]): void {
  for (const url of urls) {
    if (url && !readyUrls.has(url)) void preloadWallpaper(url);
  }
}
