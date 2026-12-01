import {
  SETTINGS_KEY,
  DEFAULT_SETTINGS,
} from './constants.js';

// chrome.storage.local 统一读写，多模块通过 onChanged 保持同步

const SETTINGS_VERSION_KEY = 'settingsVersion';
// v2：Alt+Z 快捷键翻译开关默认开启，旧用户一次性迁移
const SETTINGS_VERSION = 2;

export async function getSettings() {
  const data = await chrome.storage.local.get([SETTINGS_KEY, SETTINGS_VERSION_KEY]);
  const stored = data[SETTINGS_KEY] || {};
  const version = Number(data[SETTINGS_VERSION_KEY]) || 1;

  if (version < SETTINGS_VERSION) {
    const next = { ...DEFAULT_SETTINGS, ...stored, selectionEnabled: true };
    await chrome.storage.local.set({
      [SETTINGS_KEY]: next,
      [SETTINGS_VERSION_KEY]: SETTINGS_VERSION,
    });
    return next;
  }

  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function updateSettings(patch) {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

// 订阅设置变化，返回取消订阅函数（组件卸载时调用，避免监听泄漏）
export function onSettingsChanged(callback) {
  const handler = (changes, areaName) => {
    if (areaName !== 'local' || !changes[SETTINGS_KEY]) return;
    callback({ ...DEFAULT_SETTINGS, ...(changes[SETTINGS_KEY].newValue || {}) });
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}
