const HISTORY_KEY = 'browserImageHistory';
export const HISTORY_TREE_KEY = 'historyFolderTree';
const TARGET_KEY = 'localTargetFolder';
const BROWSER_TARGET_KEY = 'browserTargetFolder';
const HISTORY_LIMIT = 60;
const LOG = '[image-ie]';

function summarize(list) {
  return list.map((item) => ({
    origin: item?.origin,
    length: String(item?.url || '').length,
    url: String(item?.url || '').slice(0, 120)
  }));
}

export function getManifest() {
  if (!chrome?.runtime?.getManifest) return { name: '文龙图片采集助手', version: '0.1.0' };
  return chrome.runtime.getManifest();
}

export function getStoredMode() {
  if (!chrome?.storage?.local?.get) return Promise.resolve(null);
  return new Promise((resolve) => {
    chrome.storage.local.get('mode', ({ mode }) => resolve(mode));
  });
}

export function saveMode(mode) {
  chrome?.storage?.local?.set?.({ mode });
}

export function getStoredTarget() {
  if (!chrome?.storage?.local?.get) return Promise.resolve(null);
  return new Promise((resolve) => {
    chrome.storage.local.get(TARGET_KEY, (result) => resolve(result?.[TARGET_KEY] || null));
  });
}

export function saveTarget(id) {
  chrome?.storage?.local?.set?.({ [TARGET_KEY]: id });
}

export function getBrowserTarget() {
  if (!chrome?.storage?.local?.get) return Promise.resolve(null);
  return new Promise((resolve) => {
    chrome.storage.local.get(BROWSER_TARGET_KEY, (result) => resolve(result?.[BROWSER_TARGET_KEY] || null));
  });
}

export function saveBrowserTarget(id) {
  chrome?.storage?.local?.set?.({ [BROWSER_TARGET_KEY]: id });
}

export function getHistory() {
  if (!chrome?.storage?.local?.get) {
    console.log(LOG, 'getHistory unavailable: chrome.storage.local.get missing');
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    chrome.storage.local.get(HISTORY_KEY, (result) => {
      const list = result?.[HISTORY_KEY];
      const items = Array.isArray(list) ? list : [];
      console.log(LOG, 'getHistory', items.length, summarize(items));
      resolve(items);
    });
  });
}

export function saveHistory(items) {
  const list = Array.isArray(items) ? items.slice(0, HISTORY_LIMIT) : [];
  if (!chrome?.storage?.local?.set) {
    console.log(LOG, 'saveHistory unavailable: chrome.storage.local.set missing');
    return Promise.resolve(list);
  }
  return new Promise((resolve) => {
    chrome.storage.local.set({ [HISTORY_KEY]: list }, () => {
      const err = chrome.runtime?.lastError;
      console.log(LOG, 'saveHistory', list.length, err ? err.message : 'ok', summarize(list));
      if (!err) return resolve(list);
      if (list.length > 1) {
        saveHistory(list.slice(0, Math.floor(list.length / 2))).then(resolve);
      } else {
        resolve([]);
      }
    });
  });
}

export async function addHistory(added) {
  const existing = await getHistory();
  const seen = new Set(existing.map((item) => item.url));
  const unique = added.filter((item) => item?.url && !seen.has(item.url))
    .map((item) => ({ ...item, addedAt: Date.now() }));
  console.log(LOG, 'addHistory', { added: added.length, unique: unique.length, existing: existing.length });
  if (!unique.length) return existing;
  return saveHistory([...unique, ...existing]);
}

export async function removeHistory(url) {
  const existing = await getHistory();
  return saveHistory(existing.filter((item) => item.url !== url));
}

export function clearHistory() {
  return saveHistory([]);
}

export async function setHistoryFolder(urls, folderId) {
  const existing = await getHistory();
  const chosen = new Set(urls);
  return saveHistory(existing.map((item) => (
    chosen.has(item.url) ? { ...item, folderId: folderId || null } : item
  )));
}

export function getHistoryTree() {
  if (!chrome?.storage?.local?.get) return Promise.resolve([]);
  return new Promise((resolve) => {
    chrome.storage.local.get(HISTORY_TREE_KEY, (result) => {
      const list = result?.[HISTORY_TREE_KEY];
      resolve(Array.isArray(list) ? list : []);
    });
  });
}

export function saveHistoryTree(nodes) {
  if (!chrome?.storage?.local?.set) return Promise.resolve(nodes);
  return new Promise((resolve) => {
    chrome.storage.local.set({ [HISTORY_TREE_KEY]: nodes }, () => resolve(nodes));
  });
}

export function openHistoryPage() {
  chrome?.tabs?.create?.({ url: chrome.runtime.getURL('history.html') });
}
