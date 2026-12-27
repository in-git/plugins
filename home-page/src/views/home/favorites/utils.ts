import { BrowserBookmarkTreeNode } from '../../../services/browserBookmarks';
import { BookmarkEntry, FolderItem, WebSiteItem } from '../../../types';
import { createId, getDeterministicColor, normalizeUrl } from '../../../utils/url';
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  MODAL_SIZE_KEY,
  SIDEBAR_WIDTH_KEY,
  VIEW_MODE_KEY,
} from './constants';
import { BookmarkTreeNode, FavoritesModalSize, FavoritesViewMode } from './types';

const MODAL_SIZE_ORDER: FavoritesModalSize[] = ['small', 'medium', 'large'];

export const FAVORITES_SIDEBAR_DRAG_PREFIX = 'favorites-sidebar:';
export const FAVORITES_CONTENT_FOLDER_DRAG_PREFIX = 'favorites-content-folder:';
export const FAVORITES_CONTENT_BOOKMARK_DRAG_PREFIX = 'favorites-content-bookmark:';

export type FavoritesDragSource =
  | { type: 'folder'; key: string }
  | { type: 'bookmark'; key: string };

export interface FavoritesDropTarget {
  key: string;
  position: 'before' | 'after';
  layout: 'list' | 'grid';
}

export function encodeFavoritesDragId(prefix: string, key: string): string {
  return `${prefix}${key}`;
}

export function parseFavoritesDragId(id: string | number): FavoritesDragSource | null {
  const raw = String(id);
  if (raw.startsWith(FAVORITES_SIDEBAR_DRAG_PREFIX)) {
    return { type: 'folder', key: raw.slice(FAVORITES_SIDEBAR_DRAG_PREFIX.length) };
  }
  if (raw.startsWith(FAVORITES_CONTENT_FOLDER_DRAG_PREFIX)) {
    return { type: 'folder', key: raw.slice(FAVORITES_CONTENT_FOLDER_DRAG_PREFIX.length) };
  }
  if (raw.startsWith(FAVORITES_CONTENT_BOOKMARK_DRAG_PREFIX)) {
    return { type: 'bookmark', key: raw.slice(FAVORITES_CONTENT_BOOKMARK_DRAG_PREFIX.length) };
  }
  return null;
}

export function resolveFavoritesDropTarget(
  clientX: number,
  clientY: number
): FavoritesDropTarget | null {
  const element = document
    .elementFromPoint(clientX, clientY)
    ?.closest('[data-favorites-drop-key]') as HTMLElement | null;
  const key = element?.dataset.favoritesDropKey;
  if (!element || !key) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  const vertical = element.dataset.favoritesDropLayout !== 'grid';
  const before = vertical
    ? clientY < rect.top + rect.height / 2
    : clientX < rect.left + rect.width / 2;
  return { key, position: before ? 'before' : 'after', layout: vertical ? 'list' : 'grid' };
}

export function getFavoritesDropIndicatorClass(
  target: FavoritesDropTarget | null,
  key: string
): string {
  if (!target || target.key !== key) return '';
  if (target.layout === 'grid') {
    return target.position === 'before'
      ? 'shadow-[inset_2px_0_0_0_rgb(59,130,246)]'
      : 'shadow-[inset_-2px_0_0_0_rgb(59,130,246)]';
  }
  return target.position === 'before'
    ? 'shadow-[inset_0_2px_0_0_rgb(59,130,246)]'
    : 'shadow-[inset_0_-2px_0_0_rgb(59,130,246)]';
}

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

export function buildBookmarkTree(
  bookmarks: BookmarkEntry[],
  browserTree: BrowserBookmarkTreeNode[]
): BookmarkTreeNode[] {
  const directCount = new Map<string, number>();
  for (const bookmark of bookmarks) {
    if (bookmark.parentId) {
      directCount.set(bookmark.parentId, (directCount.get(bookmark.parentId) || 0) + 1);
    }
  }

  const build = (
    nodes: BrowserBookmarkTreeNode[],
    parentPath: string[]
  ): BookmarkTreeNode[] =>
    nodes.map((node) => {
      const path = [...parentPath, node.name];
      const children = build(node.children, path);
      const count =
        (directCount.get(node.id) || 0) + children.reduce((sum, child) => sum + child.count, 0);
      return { key: node.id, name: node.name, path, parentId: node.parentId, count, children };
    });

  return build(browserTree, []);
}

export function indexBookmarkTree(
  nodes: BookmarkTreeNode[],
  map: Map<string, BookmarkTreeNode> = new Map()
): Map<string, BookmarkTreeNode> {
  for (const node of nodes) {
    map.set(node.key, node);
    indexBookmarkTree(node.children, map);
  }
  return map;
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

export function buildDesktopFolder(
  bookmarks: BookmarkEntry[],
  node: BookmarkTreeNode
): FolderItem {
  const bookmarksByParent = new Map<string, BookmarkEntry[]>();
  for (const bm of bookmarks) {
    const parentId = bm.parentId || '';
    const list = bookmarksByParent.get(parentId) || [];
    list.push(bm);
    bookmarksByParent.set(parentId, list);
  }

  const build = (folderNode: BookmarkTreeNode): FolderItem => ({
    id: createId('folder'),
    type: 'folder',
    name: folderNode.name,
    createdAt: Date.now(),
    items: [
      ...folderNode.children.map(build),
      ...(bookmarksByParent.get(folderNode.key) || []).map((bm): WebSiteItem => ({
        id: createId('site'),
        type: 'site',
        title: bm.title,
        url: normalizeUrl(bm.url),
        accentColor: getDeterministicColor(bm.url),
        createdAt: Date.now(),
      })),
    ],
  });

  return build(node);
}
