import { MSG_OPEN_PANEL } from '../shared/constants';

const HISTORY_KEY = 'browserImageHistory';
const HISTORY_LIMIT = 100;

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

export function getHistory() {
  if (!chrome?.storage?.local?.get) return Promise.resolve([]);
  return new Promise((resolve) => {
    chrome.storage.local.get(HISTORY_KEY, (result) => {
      const list = result?.[HISTORY_KEY];
      resolve(Array.isArray(list) ? list : []);
    });
  });
}

export function saveHistory(items) {
  chrome?.storage?.local?.set?.({ [HISTORY_KEY]: items.slice(0, HISTORY_LIMIT) });
}

export async function openPanelOnActiveTab(mode) {
  if (!chrome?.tabs?.query) return false;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return false;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: MSG_OPEN_PANEL, mode });
    return true;
  } catch (err) {
    return false;
  }
}

export function onPanelMessage(handler) {
  if (!chrome?.runtime?.onMessage) return;
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== MSG_OPEN_PANEL) return false;
    handler(msg);
    sendResponse({ ok: true });
    return false;
  });
}
