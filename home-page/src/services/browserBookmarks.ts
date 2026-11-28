import { BookmarkEntry } from '../types';
import { normalizeUrl } from '../utils/url';

type BookmarkNode = chrome.bookmarks.BookmarkTreeNode;
type BookmarksApi = typeof chrome.bookmarks;

const SEED_FLAG_KEY = 'wenlong_home_browser_bookmark_seed_v1';
const TEST_FOLDER_NAME = '文龙主页测试收藏';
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

function promisifyResult<T>(invoke: (callback: (result: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      invoke(resolve);
    } catch (error) {
      reject(error);
    }
  });
}

function promisifyVoid(invoke: (callback: () => void) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      invoke(resolve);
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

function removeTree(api: BookmarksApi, id: string): Promise<void> {
  return promisifyVoid((callback) => api.removeTree(id, callback));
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

export async function readBrowserBookmarks(): Promise<BookmarkEntry[]> {
  const api = getBookmarksApi();
  if (!api) return [];
  const tree = await getTree(api);
  const entries = flattenBookmarks(tree, []);
  console.log('[WenlongHome] 浏览器收藏夹数据:', entries);
  return entries;
}

async function seedTestBookmarksIfEmpty(api: BookmarksApi): Promise<void> {
  if (hasSeedFlag()) return;

  const existing = await readBrowserBookmarks();
  if (existing.length > 0) {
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

export async function ensureBrowserBookmarksReady(): Promise<BookmarkEntry[]> {
  const api = getBookmarksApi();
  if (!api) return [];

  try {
    await seedTestBookmarksIfEmpty(api);
    return await readBrowserBookmarks();
  } catch (error) {
    console.error('[WenlongHome] 读取浏览器收藏夹失败:', error);
    return [];
  }
}

export async function removeBrowserBookmark(id: string): Promise<void> {
  const api = getBookmarksApi();
  if (!api) throw new Error('当前环境不支持浏览器收藏夹 API');
  console.log('[WenlongHome] 触发浏览器收藏夹删除事件:', id);
  await removeNode(api, id);
}

export async function clearTestBookmarks(): Promise<void> {
  const api = getBookmarksApi();
  if (!api) return;

  const tree = await getTree(api);
  const folder = findFolderByTitle(tree, TEST_FOLDER_NAME);
  if (folder) {
    await removeTree(api, folder.id);
  }

  try {
    window.localStorage.removeItem(SEED_FLAG_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function subscribeBrowserBookmarks(listener: () => void): () => void {
  const api = getBookmarksApi();
  if (!api) return () => undefined;

  const events = [api.onCreated, api.onRemoved, api.onChanged, api.onMoved];
  events.forEach((event) => event.addListener(listener));
  return () => {
    events.forEach((event) => event.removeListener(listener));
  };
}
