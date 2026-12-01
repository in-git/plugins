import { MSG_TYPE } from '../shared/messages.js';
import { translate, translateBatch } from './translate.js';

// service worker 只做四件事：消息路由、快捷键分发、发起翻译请求、同步工具栏图标
// 不使用 React / DOM，不持有缓存（每次都是即时翻译）

// 明亮 / 暗黑两套图标；当前图标本身两种背景都可用，保留切换逻辑以便后续替换
const ICONS = {
  light: {
    16: 'icons/icon16.png',
    32: 'icons/icon32.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png',
  },
  dark: {
    16: 'icons/dark/icon16.png',
    32: 'icons/dark/icon32.png',
    48: 'icons/dark/icon48.png',
    128: 'icons/dark/icon128.png',
  },
};

function applyToolbarIcon(dark) {
  chrome.action.setIcon({ path: dark ? ICONS.dark : ICONS.light }).catch(() => {});
}

// service worker 重启后恢复上次的配色，避免图标回落到默认图标
chrome.storage.session
  .get('themeDark')
  .then(({ themeDark }) => {
    if (typeof themeDark === 'boolean') applyToolbarIcon(themeDark);
  })
  .catch(() => {});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return;

  if (message.type === MSG_TYPE.TRANSLATE) {
    const { text, targetLang } = message.payload || {};
    translate({ text, targetLang })
      .then(sendResponse)
      .catch(() => sendResponse({ ok: false, code: 'UNKNOWN' }));
    // 返回 true 表示异步响应
    return true;
  }

  if (message.type === MSG_TYPE.TRANSLATE_BATCH) {
    const { texts, targetLang } = message.payload || {};
    translateBatch({ texts, targetLang })
      .then(sendResponse)
      .catch(() => sendResponse({ ok: false, code: 'UNKNOWN' }));
    return true;
  }

  if (message.type === MSG_TYPE.GET_COMMAND_SHORTCUTS) {
    chrome.commands
      .getAll()
      .then((list) => {
        const read = (name) => {
          const command = list.find((item) => item.name === name);
          return (command && command.shortcut) || '';
        };
        sendResponse({
          ok: true,
          data: { selection: read('translate-selection'), page: read('translate-page') },
        });
      })
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === MSG_TYPE.OPEN_OPTIONS) {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
  }
  return undefined;
});

// 快捷键：转发命令给当前标签页的 content 脚本
// Alt+Z 翻译选区；Alt+Shift+Z 切换整页翻译 / 隐藏译文
chrome.commands.onCommand.addListener(async (command) => {
  const type =
    command === 'translate-selection'
      ? MSG_TYPE.TRIGGER_TRANSLATE
      : command === 'translate-page'
        ? MSG_TYPE.TOGGLE_PAGE_TRANSLATE
        : null;
  if (!type) return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || typeof tab.id !== 'number') return;
  try {
    const message = type === MSG_TYPE.TRIGGER_TRANSLATE ? { type, toggle: true } : { type };
    await chrome.tabs.sendMessage(tab.id, message);
  } catch (error) {
    // 页面没有 content 脚本（如 edge:// 页面）时忽略
  }
});
