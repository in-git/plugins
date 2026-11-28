import { DesktopItem, FolderItem, WebSiteItem } from '../types';
import { normalizeUrl } from './url';

export type FolderEntry = WebSiteItem | FolderItem;

export function findFolderById(items: DesktopItem[], folderId: string): FolderItem | null {
  for (const item of items) {
    if (item.type === 'folder') {
      if (item.id === folderId) return item;
      const nested = findFolderById(item.items, folderId);
      if (nested) return nested;
    }
  }
  return null;
}

export function getFolderPath(items: DesktopItem[], folderId: string): FolderItem[] {
  for (const item of items) {
    if (item.type === 'folder') {
      if (item.id === folderId) return [item];
      const subPath = getFolderPath(item.items, folderId);
      if (subPath.length > 0) return [item, ...subPath];
    }
  }
  return [];
}

export function getAllFolders(
  items: DesktopItem[],
  prefix = ''
): Array<{ folder: FolderItem; pathLabel: string }> {
  const result: Array<{ folder: FolderItem; pathLabel: string }> = [];
  for (const item of items) {
    if (item.type === 'folder') {
      const label = prefix ? `${prefix} / ${item.name}` : item.name;
      result.push({ folder: item, pathLabel: label });
      result.push(...getAllFolders(item.items, label));
    }
  }
  return result;
}

export function containsItemId(folder: FolderItem, targetId: string): boolean {
  if (folder.id === targetId) return true;
  for (const child of folder.items) {
    if (child.id === targetId) return true;
    if (child.type === 'folder' && containsItemId(child, targetId)) return true;
  }
  return false;
}

export function removeItemById(
  items: DesktopItem[],
  targetId: string
): { nextItems: DesktopItem[]; removed: DesktopItem | null } {
  let removed: DesktopItem | null = null;
  const nextItems: DesktopItem[] = [];

  for (const item of items) {
    if (item.id === targetId) {
      removed = item;
      continue;
    }
    if (item.type === 'folder') {
      const sub = removeItemById(item.items, targetId);
      if (sub.removed) {
        removed = sub.removed;
        nextItems.push({
          ...item,
          items: sub.nextItems as FolderEntry[],
        });
        continue;
      }
    }
    nextItems.push(item);
  }

  return { nextItems, removed };
}

export function updateFolderById(
  items: DesktopItem[],
  folderId: string,
  updater: (folder: FolderItem) => FolderItem
): DesktopItem[] {
  return items.map((item) => {
    if (item.type !== 'folder') return item;
    if (item.id === folderId) {
      return updater(item);
    }
    return {
      ...item,
      items: updateFolderById(item.items, folderId, updater) as FolderEntry[],
    };
  });
}

export function dissolveFolderById(items: DesktopItem[], folderId: string): DesktopItem[] {
  const next: DesktopItem[] = [];
  for (const item of items) {
    if (item.type === 'folder') {
      if (item.id === folderId) {
        next.push(...item.items);
      } else {
        next.push({
          ...item,
          items: dissolveFolderById(item.items, folderId) as FolderEntry[],
        });
      }
    } else {
      next.push(item);
    }
  }
  return next;
}

export function collectSiteLocations(
  items: DesktopItem[],
  parentFolderName?: string
): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    if (item.type === 'site') {
      const key = normalizeUrl(item.url).toLowerCase();
      if (!map.has(key)) {
        map.set(key, parentFolderName ? `文件夹「${parentFolderName}」` : '桌面');
      }
    } else if (item.type === 'folder') {
      const nested = collectSiteLocations(item.items, item.name);
      nested.forEach((loc, urlKey) => {
        if (!map.has(urlKey)) {
          map.set(urlKey, loc);
        }
      });
    }
  }
  return map;
}
