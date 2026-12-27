import React from 'react';
import {
  BookmarkEntry,
  BookmarkFolderEntry,
  FolderItem,
  WebSiteItem,
} from '../../../types';
import { createId, getDeterministicColor, normalizeUrl } from '../../../utils/url';
import {
  ALL_KEY,
  BOOKMARK_DND_MIME,
  BOOKMARK_FOLDER_DND_MIME,
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  MODAL_SIZE_KEY,
  SIDEBAR_WIDTH_KEY,
  TREE_SEP,
  VIEW_MODE_KEY,
} from './constants';
import {
  BookmarkTreeNode,
  FavoritesModalSize,
  FavoritesViewMode,
  MutableTreeNode,
} from './types';

const MODAL_SIZE_ORDER: FavoritesModalSize[] = ['small', 'medium', 'large'];

export function loadModalSize(): FavoritesModalSize {
  try {
    const raw = window.localStorage.getItem(MODAL_SIZE_KEY);
    return MODAL_SIZE_ORDER.includes(raw as FavoritesModalSize)
      ? (raw as FavoritesModalSize)
      : 'large';
  } catch {
    return 'large';
  }
}

export function saveModalSize(size: FavoritesModalSize): void {
  try {
    window.localStorage.setItem(MODAL_SIZE_KEY, size);
  } catch {
    // Ignore storage errors
  }
}

export function nextModalSize(size: FavoritesModalSize): FavoritesModalSize {
  const index = MODAL_SIZE_ORDER.indexOf(size);
  return MODAL_SIZE_ORDER[(index + 1) % MODAL_SIZE_ORDER.length];
}

export function loadViewMode(): FavoritesViewMode {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

export function saveViewMode(mode: FavoritesViewMode): void {
  try {
    window.localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadSidebarWidth(): number {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_WIDTH_KEY);
    const value = Number(raw);
    if (!Number.isFinite(value)) return DEFAULT_SIDEBAR_WIDTH;
    return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, value));
  } catch {
    return DEFAULT_SIDEBAR_WIDTH;
  }
}

export function saveSidebarWidth(width: number): void {
  try {
    window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
  } catch {
    // Ignore storage errors
  }
}

export function readDraggedBookmark(dataTransfer: DataTransfer): BookmarkEntry | null {
  try {
    const raw = dataTransfer.getData(BOOKMARK_DND_MIME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookmarkEntry;
    if (!parsed || typeof parsed.title !== 'string' || typeof parsed.url !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readDraggedBookmarkFolder(dataTransfer: DataTransfer): BookmarkTreeNode | null {
  try {
    const raw = dataTransfer.getData(BOOKMARK_FOLDER_DND_MIME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookmarkTreeNode;
    if (!parsed || typeof parsed.key !== 'string' || typeof parsed.name !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isFavoritesDrag(e: React.DragEvent): boolean {
  const types = Array.from(e.dataTransfer.types);
  return types.includes(BOOKMARK_DND_MIME) || types.includes(BOOKMARK_FOLDER_DND_MIME);
}

export function bookmarkPathKey(bookmark: BookmarkEntry): string {
  const segments = bookmark.path?.length ? bookmark.path : ['未分类'];
  return segments.join(TREE_SEP);
}

export function buildBookmarkTree(
  bookmarks: BookmarkEntry[],
  folders: BookmarkFolderEntry[]
): BookmarkTreeNode[] {
  const rootMap = new Map<string, MutableTreeNode>();

  const ensurePath = (segments: string[]): MutableTreeNode[] => {
    const keys: string[] = [];
    const nodes: MutableTreeNode[] = [];
    let currentMap = rootMap;

    for (const segment of segments) {
      keys.push(segment);
      const key = keys.join(TREE_SEP);
      let node = currentMap.get(key);
      if (!node) {
        node = { key, name: segment, count: 0, children: [], childMap: new Map() };
        currentMap.set(key, node);
      }
      nodes.push(node);
      currentMap = node.childMap;
    }
    return nodes;
  };

  for (const folder of folders) ensurePath(folder.path);
  for (const bookmark of bookmarks) {
    const segments = bookmark.path?.length ? bookmark.path : ['未分类'];
    ensurePath(segments).forEach((node) => {
      node.count += 1;
    });
  }

  const toNodes = (map: Map<string, MutableTreeNode>): BookmarkTreeNode[] =>
    Array.from(map.values())
      .map(({ childMap, ...node }) => ({ ...node, children: toNodes(childMap) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

  return toNodes(rootMap);
}

export function countTreeNodes(nodes: BookmarkTreeNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countTreeNodes(node.children), 0);
}

export function collectEmptyFolderNodes(nodes: BookmarkTreeNode[]): BookmarkTreeNode[] {
  return nodes.flatMap((node) => [
    ...(node.count === 0 ? [node] : []),
    ...collectEmptyFolderNodes(node.children),
  ]);
}

export function collectFolderNodes(nodes: BookmarkTreeNode[]): BookmarkTreeNode[] {
  return nodes.flatMap((node) => [node, ...collectFolderNodes(node.children)]);
}

export function findTreeNode(
  nodes: BookmarkTreeNode[],
  key: string
): BookmarkTreeNode | null {
  const segments = key.split(TREE_SEP);
  let current = nodes;
  let match: BookmarkTreeNode | null = null;
  for (const segment of segments) {
    match = current.find((node) => node.name === segment) ?? null;
    if (!match) return null;
    current = match.children;
  }
  return match;
}

export function parentFolderKey(key: string): string {
  const segments = key.split(TREE_SEP);
  return segments.length > 1 ? segments.slice(0, -1).join(TREE_SEP) : ALL_KEY;
}

export function buildDesktopFolder(
  bookmarks: BookmarkEntry[],
  node: BookmarkTreeNode
): FolderItem {
  const prefixSegments = node.key.split(TREE_SEP);
  const root: FolderItem = {
    id: createId('folder'),
    type: 'folder',
    name: node.name,
    items: [],
    createdAt: Date.now(),
  };
  const folderMap = new Map<string, FolderItem>([['', root]]);
  const relatedBookmarks = bookmarks.filter((bm) => {
    const key = bookmarkPathKey(bm);
    return key === node.key || key.startsWith(`${node.key}${TREE_SEP}`);
  });

  for (const bm of relatedBookmarks) {
    const segments = bm.path?.length ? bm.path : ['未分类'];
    let parentKey = '';

    for (let i = prefixSegments.length; i < segments.length; i += 1) {
      const relativeKey = segments
        .slice(prefixSegments.length, i + 1)
        .join(TREE_SEP);
      let folder = folderMap.get(relativeKey);
      if (!folder) {
        folder = {
          id: createId('folder'),
          type: 'folder',
          name: segments[i],
          items: [],
          createdAt: Date.now(),
        };
        folderMap.set(relativeKey, folder);
        folderMap.get(parentKey)?.items.push(folder);
      }
      parentKey = relativeKey;
    }

    const site: WebSiteItem = {
      id: createId('site'),
      type: 'site',
      title: bm.title,
      url: normalizeUrl(bm.url),
      accentColor: getDeterministicColor(bm.url),
      createdAt: Date.now(),
    };
    folderMap.get(parentKey)?.items.push(site);
  }

  return root;
}
