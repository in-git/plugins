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
  if (!api) return { bookmarks: [], folders: [], tree: [] };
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
  if (!api) return { bookmarks: [], folders: [], tree: [] };

  try {
    await seedTestBookmarksIfEmpty(api);
    return await readBrowserBookmarks();
  } catch {
    return { bookmarks: [], folders: [], tree: [] };
  }
}

export async function removeBrowserBookmark(id: string): Promise<void> {
  const api = getBookmarksApi();
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');
  await removeNode(api, id);
}

export async function updateBrowserBookmark(
  id: string,
  title: string,
  url: string
): Promise<void> {
  const api = getBookmarksApi();
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');
  await updateNode(api, id, { title, url: normalizeUrl(url) });
}

export async function renameBrowserFolder(id: string, title: string): Promise<void> {
  const api = getBookmarksApi();
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');
  await updateNode(api, id, { title });
}

// parentId 为 null 时创建在浏览器默认收藏根目录。
export async function createBrowserFolder(title: string, parentId: string | null): Promise<void> {
  const api = getBookmarksApi();
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');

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
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');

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
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');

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
  if (!api) return;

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
  if (!api) return false;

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
  if (!api) return () => undefined;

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
