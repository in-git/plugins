import { useEffect, useState } from 'react';

const CACHE_NAME = 'wenlong-wallpaper-images-v1';
const MAX_CACHED_IMAGES = 60;

const objectUrlMap = new Map<string, string>();
const pendingMap = new Map<string, Promise<string>>();

const openCache = async (): Promise<Cache | null> => {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
};

const pruneCache = async (cache: Cache): Promise<void> => {
  const keys = await cache.keys();
  if (keys.length <= MAX_CACHED_IMAGES) return;
  for (const key of keys.slice(0, keys.length - MAX_CACHED_IMAGES)) {
    await cache.delete(key);
    const objectUrl = objectUrlMap.get(key.url);
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrlMap.delete(key.url);
    }
  }
};

export function hasCachedWallpaper(url: string): boolean {
  return Boolean(url && objectUrlMap.has(url));
}

export async function resolveCachedWallpaperUrl(url: string): Promise<string> {
  if (!url) return url;
  const cached = objectUrlMap.get(url);
  if (cached) return cached;
  const pending = pendingMap.get(url);
  if (pending) return pending;

  const task = (async () => {
    const cache = await openCache();
    if (!cache) return url;
    try {
      let response = await cache.match(url);
      if (!response || !response.ok) {
        response = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!response.ok) return url;
        await cache.put(url, response.clone());
        await pruneCache(cache);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      objectUrlMap.set(url, objectUrl);
      return objectUrl;
    } catch {
      return url;
    }
  })();

  pendingMap.set(url, task);
  try {
    return await task;
  } finally {
    pendingMap.delete(url);
  }
}

export function useCachedImageUrl(url: string): string {
  const [resolved, setResolved] = useState(() => objectUrlMap.get(url) || url);

  useEffect(() => {
    let active = true;
    const cached = objectUrlMap.get(url);
    if (cached) {
      setResolved(cached);
      return;
    }
    setResolved(url);
    void resolveCachedWallpaperUrl(url).then((next) => {
      if (active) setResolved(next);
    });
    return () => {
      active = false;
    };
  }, [url]);

  return resolved;
}
