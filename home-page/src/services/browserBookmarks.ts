import { WEB_FAVORITES_MOCK } from '../data/mockData';
import { BookmarkEntry, BookmarkFolderEntry } from '../types';
import { normalizeUrl } from '../utils/url';

type BookmarkNode = chrome.bookmarks.BookmarkTreeNode;
type BookmarksApi = typeof chrome.bookmarks;

const SEED_FLAG_KEY = 'wenlong_home_browser_bookmark_seed_v1';
const TRASH_STORAGE_KEY = 'wenlong_home_bookmark_trash_v2';
const TEST_FOLDER_NAME = '文龙主页测试收藏';

export interface BrowserBookmarkTreeNode {
  id: string;
  name: string;
  parentId?: string;
  children: BrowserBookmarkTreeNode[];
}

export interface BrowserBookmarksData {
  bookmarks: BookmarkEntry[];
  folders: BookmarkFolderEntry[];
  tree: BrowserBookmarkTreeNode[];
}

export interface TrashBookmarkEntry extends BookmarkEntry {
  deletedAt: number;
}
const TEST_BOOKMARKS = [
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
  { title: 'Tailwind CSS', url: 'https://tailwindcss.com' },
  { title: '哔哩哔哩', url: 'https://www.bilibili.com' },
];

function getBookmarksApi(): BookmarksApi | null {
  if (typeof chrome === 'undefined' || !chrome.bookmarks) return null;
  return chrome.bookmarks;
}

export function isBrowserBookmarksSupported(): boolean {
  return getBookmarksApi() !== null;
}

function throwIfLastError(): void {
  const error = typeof chrome !== 'undefined' ? chrome.runtime?.lastError : undefined;
  if (error) throw new Error(error.message);
}

function promisifyResult<T>(invoke: (callback: (result: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      invoke((result) => {
        try {
          throwIfLastError();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      reject(error);
    }
  });
}

function promisifyVoid(invoke: (callback: () => void) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      invoke(() => {
        try {
          throwIfLastError();
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      reject(error);
    }
  });
}

function getTree(api: BookmarksApi): Promise<BookmarkNode[]> {
  return promisifyResult((callback) => api.getTree(callback));
}

function createNode(
  api: BookmarksApi,
  details: chrome.bookmarks.CreateDetails
): Promise<BookmarkNode> {
  return promisifyResult((callback) => api.create(details, callback));
}

function removeNode(api: BookmarksApi, id: string): Promise<void> {
  return promisifyVoid((callback) => api.remove(id, callback));
}

function updateNode(
  api: BookmarksApi,
  id: string,
  changes: chrome.bookmarks.UpdateChanges
): Promise<BookmarkNode> {
  return promisifyResult((callback) => api.update(id, changes, callback));
}

function moveNode(
  api: BookmarksApi,
  id: string,
  destination: chrome.bookmarks.MoveDestination
): Promise<void> {
  return promisifyVoid((callback) => api.move(id, destination, callback));
}

function formatDate(timestamp?: number): string {
  if (!timestamp) return '';
  return new Date(timestamp).toISOString().slice(0, 10);
}

function flattenBookmarks(nodes: BookmarkNode[], path: string[]): BookmarkEntry[] {
  return nodes.flatMap((node) => {
    if (node.url) {
      return [
        {
          id: String(node.id),
          title: node.title || node.url,
          url: normalizeUrl(node.url),
          category: path.join(' / ') || '未分类',
          addedAt: formatDate(node.dateAdded),
          description: '',
          parentId: node.parentId ? String(node.parentId) : undefined,
          path,
          source: 'browser' as const,
        },
      ];
    }

    if (node.children) {
      const nextPath = [...path, node.title || '未命名文件夹'];
      return flattenBookmarks(node.children, nextPath);
    }

    return [];
  });
}

function flattenBookmarkFolders(nodes: BookmarkNode[], path: string[]): BookmarkFolderEntry[] {
  return nodes.flatMap((node) => {
    if (node.url) return [];
    const name = node.title || '未命名文件夹';
    const nextPath = [...path, name];
    return [
      {
        id: String(node.id),
        name,
        path: nextPath,
        parentId: node.parentId ? String(node.parentId) : undefined,
      },
      ...flattenBookmarkFolders(node.children || [], nextPath),
    ];
  });
}

function findFolderByTitle(nodes: BookmarkNode[], title: string): BookmarkNode | null {
  for (const node of nodes) {
    if (!node.url && node.title === title) return node;
    if (node.children) {
      const found = findFolderByTitle(node.children, title);
      if (found) return found;
    }
  }
  return null;
}

function findNodeById(nodes: BookmarkNode[], id: string): BookmarkNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeById(node.children || [], id);
    if (found) return found;
  }
  return null;
}

function findFolderByPath(nodes: BookmarkNode[], path: string[]): BookmarkNode | null {
  if (path.length === 0) return null;
  const [head, ...rest] = path;
  const node = nodes.find((item) => !item.url && item.title === head);
  if (!node) return null;
  if (rest.length === 0) return node;
  return findFolderByPath(node.children || [], rest);
}

function getDefaultRootId(nodes: BookmarkNode[]): string {
  const preferred =
    nodes.find((node) => /bookmarks bar|书签栏/i.test(node.title)) ||
    nodes.find((node) => /other bookmarks|其他收藏夹/i.test(node.title)) ||
    nodes[0];
  return preferred?.id || '1';
}

function hasSeedFlag(): boolean {
  try {
    return window.localStorage.getItem(SEED_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function setSeedFlag(): void {
  try {
    window.localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

const WEB_FAVORITES_STORAGE_KEY = 'wenlong_home_favorites_web_mock_v1';
const WEB_FAVORITES_TRASH_SEED_KEY = 'wenlong_home_favorites_web_trash_seed_v1';
const WEB_FAVORITES_CHANGE_EVENT = 'wenlong-home-favorites-web-change';

interface WebFavoritesStore {
  bookmarks: BookmarkEntry[];
  tree: BrowserBookmarkTreeNode[];
  order: Record<string, string[]>;
}

function cloneWebMock<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function readWebFavoritesStore(): WebFavoritesStore {
  let store: WebFavoritesStore | null = null;
  try {
    const raw = window.localStorage.getItem(WEB_FAVORITES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WebFavoritesStore;
      if (Array.isArray(parsed.bookmarks) && Array.isArray(parsed.tree)) {
        store = { ...parsed, order: parsed.order || {} };
      }
    }
  } catch {
    // Ignore storage errors
  }
  if (!store) {
    store = cloneWebMock({
      bookmarks: WEB_FAVORITES_MOCK.bookmarks,
      tree: WEB_FAVORITES_MOCK.tree,
      order: {},
    });
  }
  syncWebFavoritesOrder(store);
  return store;
}

function writeWebFavoritesStore(store: WebFavoritesStore): void {
  try {
    window.localStorage.setItem(WEB_FAVORITES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(WEB_FAVORITES_CHANGE_EVENT));
}

function buildWebFavoritesFolders(
  nodes: BrowserBookmarkTreeNode[],
  path: string[] = [],
  parentId?: string
): BookmarkFolderEntry[] {
  return nodes.flatMap((node) => {
    const nextPath = [...path, node.name];
    return [
      { id: node.id, name: node.name, path: nextPath, parentId },
      ...buildWebFavoritesFolders(node.children || [], nextPath, node.id),
    ];
  });
}

function readWebFavoritesBookmarks(): BrowserBookmarksData {
  const store = readWebFavoritesStore();
  return {
    bookmarks: sortWebFavoritesBookmarks(store),
    folders: buildWebFavoritesFolders(store.tree),
    tree: store.tree,
  };
}

function ensureWebFavoritesTrashSeeded(): void {
  try {
    if (window.localStorage.getItem(WEB_FAVORITES_TRASH_SEED_KEY) === '1') return;
    writeTrashRecords(cloneWebMock(WEB_FAVORITES_MOCK.trash));
    window.localStorage.setItem(WEB_FAVORITES_TRASH_SEED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function readWebFavoritesTrashEntries(): TrashBookmarkEntry[] {
  ensureWebFavoritesTrashSeeded();
  return readTrashRecords();
}

function findWebFavoritesFolder(
  nodes: BrowserBookmarkTreeNode[],
  id: string
): BrowserBookmarkTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findWebFavoritesFolder(node.children || [], id);
    if (found) return found;
  }
  return null;
}

function isWebFavoritesDescendant(
  nodes: BrowserBookmarkTreeNode[],
  ancestorId: string,
  candidateId: string
): boolean {
  const ancestor = findWebFavoritesFolder(nodes, ancestorId);
  return Boolean(ancestor && findWebFavoritesFolder(ancestor.children || [], candidateId));
}

function collectWebFavoritesFolderIds(node: BrowserBookmarkTreeNode): string[] {
  return [node.id, ...(node.children || []).flatMap(collectWebFavoritesFolderIds)];
}

function syncWebFavoritesOrder(store: WebFavoritesStore): void {
  const validIds = new Set([
    ...store.bookmarks.map((bm) => bm.id),
    ...store.tree.flatMap(collectWebFavoritesFolderIds),
  ]);
  const seen = new Set<string>();
  const next: Record<string, string[]> = {};
  for (const [parentKey, list] of Object.entries(store.order || {})) {
    if (!Array.isArray(list)) continue;
    const filtered = list.filter((id) => validIds.has(id) && !seen.has(id));
    for (const id of filtered) seen.add(id);
    if (filtered.length > 0) next[parentKey] = filtered;
  }
  const append = (parentKey: string, id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    (next[parentKey] ||= []).push(id);
  };
  const walk = (nodes: BrowserBookmarkTreeNode[]) => {
    for (const node of nodes) {
      append(node.parentId || '', node.id);
      walk(node.children || []);
    }
  };
  walk(store.tree);
  for (const bm of store.bookmarks) append(bm.parentId || '', bm.id);
  store.order = next;
}

function applyWebFavoritesOrder(store: WebFavoritesStore): void {
  const sortByOrder = (nodes: BrowserBookmarkTreeNode[]): BrowserBookmarkTreeNode[] => {
    const list = store.order[nodes[0]?.parentId || ''] || [];
    return [...nodes]
      .sort((a, b) => list.indexOf(a.id) - list.indexOf(b.id))
      .map((node) => ({ ...node, children: sortByOrder(node.children || []) }));
  };
  store.tree = sortByOrder(store.tree);
}

function sortWebFavoritesBookmarks(store: WebFavoritesStore): BookmarkEntry[] {
  return [...store.bookmarks].sort((a, b) => {
    const list = store.order[a.parentId || ''] || [];
    return list.indexOf(a.id) - list.indexOf(b.id);
  });
}

function mapWebFavoritesTree(
  nodes: BrowserBookmarkTreeNode[],
  mapper: (node: BrowserBookmarkTreeNode) => BrowserBookmarkTreeNode,
  parentId?: string
): BrowserBookmarkTreeNode[] {
  return nodes.map((node) =>
    mapper({
      ...node,
      parentId,
      children: mapWebFavoritesTree(node.children || [], mapper, node.id),
    })
  );
}

function removeWebFavoritesNode(
  nodes: BrowserBookmarkTreeNode[],
  id: string
): BrowserBookmarkTreeNode[] {
  return nodes
    .filter((node) => node.id !== id)
    .map((node) => ({ ...node, children: removeWebFavoritesNode(node.children || [], id) }));
}

function insertWebFavoritesNode(
  nodes: BrowserBookmarkTreeNode[],
  parentId: string | null,
  node: BrowserBookmarkTreeNode
): BrowserBookmarkTreeNode[] {
  if (!parentId) return [...nodes, { ...node, parentId: undefined }];
  return nodes.map((item) =>
    item.id === parentId
      ? { ...item, children: [...(item.children || []), { ...node, parentId }] }
      : { ...item, children: insertWebFavoritesNode(item.children || [], parentId, node) }
  );
}

function syncWebFavoritesBookmarkPaths(store: WebFavoritesStore): void {
  const paths = new Map<string, string[]>();
  const walk = (nodes: BrowserBookmarkTreeNode[], parentPath: string[]) => {
    for (const node of nodes) {
      const path = [...parentPath, node.name];
      paths.set(node.id, path);
      walk(node.children || [], path);
    }
  };
  walk(store.tree, []);
  store.bookmarks = store.bookmarks.map((bm) => {
    const path = bm.parentId ? paths.get(bm.parentId) ?? [] : [];
    return { ...bm, path, category: path.join(' / ') || '未分类' };
  });
}

function reorderWebFavoritesList<T extends { id: string } | string>(
  items: T[],
  id: string,
  targetId: string,
  position: 'before' | 'after'
): T[] {
  const getId = (item: T) => (typeof item === 'string' ? item : item.id);
  const fromIndex = items.findIndex((item) => getId(item) === id);
  const targetIndex = items.findIndex((item) => getId(item) === targetId);
  if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return items;
  const next = items.filter((item) => getId(item) !== id);
  const nextTarget = next.findIndex((item) => getId(item) === targetId);
  const insertAt = position === 'before' ? nextTarget : nextTarget + 1;
  next.splice(insertAt, 0, items[fromIndex]);
  return next;
}

function toBrowserTree(nodes: BookmarkNode[], parentId?: string): BrowserBookmarkTreeNode[] {
  return nodes
    .filter((node) => !node.url)
    .map((node) => ({
      id: String(node.id),
      name: node.title || '未命名文件夹',
      parentId,
      children: toBrowserTree(node.children || [], String(node.id)),
    }));
}

export async function readBrowserBookmarks(): Promise<BrowserBookmarksData> {
  const api = getBookmarksApi();
  if (!api) return readWebFavoritesBookmarks();
  const tree = await getTree(api);
  const userRoots = tree.flatMap((node) => node.children || []);
  const bookmarks = flattenBookmarks(userRoots, []);
  const folders = flattenBookmarkFolders(userRoots, []);
  return { bookmarks, folders, tree: toBrowserTree(userRoots) };
}

async function seedTestBookmarksIfEmpty(api: BookmarksApi): Promise<void> {
  if (hasSeedFlag()) return;

  const existing = await readBrowserBookmarks();
  if (existing.bookmarks.length > 0) {
    setSeedFlag();
    return;
  }

  const tree = await getTree(api);
  let folder = findFolderByTitle(tree, TEST_FOLDER_NAME);

  if (!folder) {
    folder = await createNode(api, {
      parentId: getDefaultRootId(tree),
      title: TEST_FOLDER_NAME,
    });
  }

  for (const item of TEST_BOOKMARKS) {
    await createNode(api, {
      parentId: folder.id,
      title: item.title,
      url: normalizeUrl(item.url),
    });
  }

  setSeedFlag();
}

export async function ensureBrowserBookmarksReady(): Promise<BrowserBookmarksData> {
  const api = getBookmarksApi();
  if (!api) return readWebFavoritesBookmarks();

  try {
    await seedTestBookmarksIfEmpty(api);
    return await readBrowserBookmarks();
  } catch {
    return { bookmarks: [], folders: [], tree: [] };
  }
}

export async function removeBrowserBookmark(id: string): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    const folder = findWebFavoritesFolder(store.tree, id);
    if (folder) {
      const removedIds = new Set(collectWebFavoritesFolderIds(folder));
      store.tree = removeWebFavoritesNode(store.tree, id);
      store.bookmarks = store.bookmarks.filter((bm) => !removedIds.has(bm.parentId || ''));
    } else {
      store.bookmarks = store.bookmarks.filter((bm) => bm.id !== id);
    }
    syncWebFavoritesOrder(store);
    writeWebFavoritesStore(store);
    return;
  }
  await removeNode(api, id);
}

export async function updateBrowserBookmark(
  id: string,
  title: string,
  url: string
): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    store.bookmarks = store.bookmarks.map((bm) =>
      bm.id === id ? { ...bm, title, url: normalizeUrl(url) } : bm
    );
    writeWebFavoritesStore(store);
    return;
  }
  await updateNode(api, id, { title, url: normalizeUrl(url) });
}

export async function renameBrowserFolder(id: string, title: string): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    store.tree = mapWebFavoritesTree(store.tree, (node) =>
      node.id === id ? { ...node, name: title } : node
    );
    syncWebFavoritesBookmarkPaths(store);
    writeWebFavoritesStore(store);
    return;
  }
  await updateNode(api, id, { title });
}

// parentId 为 null 时创建在浏览器默认收藏根目录。
export async function createBrowserFolder(title: string, parentId: string | null): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    const node: BrowserBookmarkTreeNode = {
      id: `web-f-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: title,
      parentId: parentId ?? undefined,
      children: [],
    };
    store.tree = insertWebFavoritesNode(store.tree, parentId, node);
    syncWebFavoritesOrder(store);
    writeWebFavoritesStore(store);
    return;
  }

  let targetParentId = parentId;
  if (!targetParentId) {
    const tree = await getTree(api);
    targetParentId = getDefaultRootId(tree);
  }

  await createNode(api, { parentId: targetParentId, title });
}

// targetFolderId 为 null 时移动到浏览器默认收藏根目录。
export async function moveBrowserBookmark(id: string, targetFolderId: string | null): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    const folder = findWebFavoritesFolder(store.tree, id);
    if (folder) {
      if (
        targetFolderId &&
        (targetFolderId === id || isWebFavoritesDescendant(store.tree, id, targetFolderId))
      ) {
        return;
      }
      store.tree = insertWebFavoritesNode(removeWebFavoritesNode(store.tree, id), targetFolderId, {
        ...folder,
        parentId: targetFolderId ?? undefined,
      });
    } else {
      const targetFolder = targetFolderId
        ? findWebFavoritesFolder(store.tree, targetFolderId)
        : null;
      if (targetFolderId && !targetFolder) return;
      store.bookmarks = store.bookmarks.map((bm) =>
        bm.id === id ? { ...bm, parentId: targetFolderId ?? undefined } : bm
      );
    }
    for (const [parentKey, list] of Object.entries(store.order || {})) {
      const remaining = list.filter((itemId) => itemId !== id);
      if (remaining.length > 0) store.order[parentKey] = remaining;
      else delete store.order[parentKey];
    }
    syncWebFavoritesBookmarkPaths(store);
    syncWebFavoritesOrder(store);
    writeWebFavoritesStore(store);
    return;
  }

  let parentId = targetFolderId;
  if (!parentId) {
    const tree = await getTree(api);
    parentId = getDefaultRootId(tree);
  }

  await moveNode(api, id, { parentId });
}

export async function reorderBrowserBookmark(
  id: string,
  targetId: string,
  position: 'before' | 'after'
): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    const store = readWebFavoritesStore();
    const getParent = (itemId: string): string => {
      const folder = findWebFavoritesFolder(store.tree, itemId);
      return folder?.parentId || store.bookmarks.find((bm) => bm.id === itemId)?.parentId || '';
    };
    if (getParent(id) !== getParent(targetId)) return;
    const parentKey = getParent(id);
    const nextOrder = reorderWebFavoritesList(store.order[parentKey] || [], id, targetId, position);
    if (nextOrder === store.order[parentKey]) return;
    store.order = { ...store.order, [parentKey]: nextOrder };
    applyWebFavoritesOrder(store);
    syncWebFavoritesBookmarkPaths(store);
    writeWebFavoritesStore(store);
    return;
  }

  const tree = await getTree(api);
  const findParent = (nodes: BookmarkNode[], childId: string): BookmarkNode | null => {
    for (const node of nodes) {
      if (node.id === childId) return null;
      if ((node.children || []).some((child) => child.id === childId)) return node;
      const found = findParent(node.children || [], childId);
      if (found) return found;
    }
    return null;
  };

  const parent = findParent(tree, id);
  const targetParent = findParent(tree, targetId);
  if (!parent || !targetParent || parent.id !== targetParent.id) return;

  const siblings = parent.children || [];
  const fromIndex = siblings.findIndex((node) => node.id === id);
  const targetIndex = siblings.findIndex((node) => node.id === targetId);
  if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return;

  let index = position === 'before' ? targetIndex : targetIndex + 1;
  if (fromIndex < index) index -= 1;
  if (index === fromIndex) return;

  await moveNode(api, id, { parentId: parent.id, index });
}

export async function clearTestBookmarks(): Promise<void> {
  const api = getBookmarksApi();
  if (!api) {
    try {
      window.localStorage.removeItem(WEB_FAVORITES_STORAGE_KEY);
      window.localStorage.removeItem(WEB_FAVORITES_TRASH_SEED_KEY);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(WEB_FAVORITES_CHANGE_EVENT));
    return;
  }

  const tree = await getTree(api);
  const folder = findFolderByTitle(tree, TEST_FOLDER_NAME);
  if (folder) {
    for (const child of folder.children || []) {
      await removeNode(api, child.id);
    }
    await removeNode(api, folder.id);
  }

  try {
    window.localStorage.removeItem(SEED_FLAG_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readTrashRecords(): TrashBookmarkEntry[] {
  try {
    const raw = window.localStorage.getItem(TRASH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TrashBookmarkEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTrashRecords(records: TrashBookmarkEntry[]): void {
  try {
    window.localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function getBookmarkTrashEntries(): TrashBookmarkEntry[] {
  if (!getBookmarksApi()) return readWebFavoritesTrashEntries();
  return readTrashRecords();
}

export function addBookmarkToTrash(entry: BookmarkEntry): TrashBookmarkEntry {
  const record: TrashBookmarkEntry = {
    ...entry,
    path: entry.path ? [...entry.path] : [],
    deletedAt: Date.now(),
  };
  writeTrashRecords([record, ...readTrashRecords().filter((item) => item.id !== record.id)]);
  return record;
}

export function removeBookmarkFromTrash(id: string): void {
  writeTrashRecords(readTrashRecords().filter((item) => item.id !== id));
}

function ensureFolderPath(
  api: BookmarksApi,
  tree: BookmarkNode[],
  path: string[]
): Promise<string> {
  const userRoots = tree.flatMap((node) => node.children || []);
  let parentId = getDefaultRootId(tree);
  let segments = path.filter(Boolean);

  const firstRoot = userRoots.find((node) => !node.url && node.title === segments[0]);
  if (firstRoot) {
    parentId = firstRoot.id;
    segments = segments.slice(1);
  }

  const walk = async (currentParentId: string, remaining: string[]): Promise<string> => {
    if (remaining.length === 0) return currentParentId;
    const [head, ...rest] = remaining;
    const parentNode = findNodeById(tree, currentParentId);
    const existing = (parentNode?.children || []).find(
      (node) => !node.url && node.title === head
    );
    const folder =
      existing ||
      (await createNode(api, {
        parentId: currentParentId,
        title: head,
      }));
    return walk(folder.id, rest);
  };

  return walk(parentId, segments);
}

export async function restoreBookmarkFromTrash(id: string): Promise<boolean> {
  const api = getBookmarksApi();
  if (!api) {
    const records = readTrashRecords();
    const record = records.find((item) => item.id === id);
    if (!record) return false;
    const store = readWebFavoritesStore();
    const parentId =
      record.parentId && findWebFavoritesFolder(store.tree, record.parentId)
        ? record.parentId
        : undefined;
    const entry: BookmarkEntry = {
      id: `web-b-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: record.title,
      url: normalizeUrl(record.url),
      category: record.category,
      addedAt: record.addedAt,
      description: record.description,
      parentId,
      path: [],
      source: 'browser',
    };
    store.bookmarks = [...store.bookmarks, entry];
    syncWebFavoritesBookmarkPaths(store);
    syncWebFavoritesOrder(store);
    writeWebFavoritesStore(store);
    writeTrashRecords(records.filter((item) => item.id !== id));
    return true;
  }

  const records = readTrashRecords();
  const record = records.find((item) => item.id === id);
  if (!record) return false;

  try {
    const tree = await getTree(api);
    const originalFolder = record.parentId ? findNodeById(tree, record.parentId) : null;
    const parentId =
      originalFolder && !originalFolder.url
        ? originalFolder.id
        : await ensureFolderPath(api, tree, record.path || []);
    await createNode(api, {
      parentId,
      title: record.title,
      url: normalizeUrl(record.url),
    });
    writeTrashRecords(records.filter((item) => item.id !== id));
    return true;
  } catch {
    return false;
  }
}

export function subscribeBrowserBookmarks(listener: () => void): () => void {
  const api = getBookmarksApi();
  if (!api) {
    window.addEventListener(WEB_FAVORITES_CHANGE_EVENT, listener);
    return () => window.removeEventListener(WEB_FAVORITES_CHANGE_EVENT, listener);
  }

  const events = [
    api.onCreated,
    api.onRemoved,
    api.onChanged,
    api.onMoved,
    api.onChildrenReordered,
  ];
  events.forEach((event) => event.addListener(listener));
  return () => {
    events.forEach((event) => event.removeListener(listener));
  };
}
