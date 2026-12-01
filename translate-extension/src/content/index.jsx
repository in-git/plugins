import React from 'react';
import { createRoot } from 'react-dom/client';
import Panel from './Panel.jsx';
import panelCss from './panel.css?inline';
import { MSG_TYPE, ERR } from '../shared/messages.js';
import { errorMessage } from '../shared/error-codes.js';
import { getSettings, onSettingsChanged, updateSettings } from '../shared/storage.js';
import { reportColorScheme } from '../shared/theme.js';
import { MAX_TEXT_LENGTH } from '../shared/constants.js';
import { isBlacklisted } from './selection.js';
import {
  cleanupStaleArtifacts,
  disposePageTranslate,
  hideTopHint,
  setPageTranslationColor,
  showTopHint,
  togglePageTranslate,
} from './page-translate.js';
import {
  cancelElementPicker,
  isElementPickerActive,
  startElementPicker,
} from './element-picker.js';

const HOST_ID = 'edge-translate-panel-host';
const HOST_TAG = 'edge-translate-panel';

let settings = { selectionEnabled: false, targetLang: 'zh', translationColor: '#5a77ed' };
let host = null;
let container = null;
let root = null;

// 单例状态：同一时间只存在一个面板
let visible = false;
let status = 'loading';
let original = '';
let translated = '';
let detectedLang = '';
let truncated = false;
let errorCode = '';
let provider = '';
let anchorRect = null;

// 请求序号：关闭或新请求后自动丢弃过期响应
let requestSeq = 0;

// 整页翻译：浏览器只在首次安装时应用 suggested_key，
// 未绑定时用页内 keydown 兜底默认键 Alt+Shift+Z
let pageShortcutFallback = false;
let lastPageToggleAt = 0;

function renderPanel() {
  if (!root) return;
  // 面板只渲染截断后的原文，避免超长文本造成无谓的 DOM 开销
  const displayOriginal =
    original.length > MAX_TEXT_LENGTH ? original.slice(0, MAX_TEXT_LENGTH) : original;

  root.render(
    <Panel
      visible={visible}
      status={status}
      original={displayOriginal}
      translated={translated}
      detectedLang={detectedLang}
      targetLang={settings.targetLang}
      truncated={truncated}
      errorText={errorCode ? errorMessage(errorCode) : ''}
      provider={provider}
      anchor={anchorRect}
      translationColor={settings.translationColor}
      onColorChange={(color) => updateSettings({ translationColor: color })}
      onClose={hidePanel}
      onTranslatePage={requestPageTranslate}
    />
  );
}

function ensureMounted() {
  if (root) return;
  // 扩展重载后旧节点可能残留，先清理
  const stale = document.getElementById(HOST_ID);
  if (stale) stale.remove();

  host = document.createElement(HOST_TAG);
  host.id = HOST_ID;
  // ShadowDOM 隔离页面样式，closed 模式避免页面脚本介入
  const shadow = host.attachShadow({ mode: 'closed' });
  // 构造样式表注入，不受页面 CSP 与页面样式影响
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(panelCss);
  shadow.adoptedStyleSheets = [sheet];
  container = document.createElement('div');
  shadow.appendChild(container);
  root = createRoot(container);
}

function showPanel(info) {
  ensureMounted();
  if (!host.isConnected) document.documentElement.appendChild(host);

  visible = true;
  status = 'loading';
  original = info.text;
  translated = '';
  detectedLang = '';
  truncated = false;
  errorCode = '';
  provider = '';
  anchorRect = info.rect;
  renderPanel();
}

function hidePanel() {
  // 序号 +1 让在途请求结果失效
  requestSeq += 1;
  visible = false;
  if (host && host.isConnected) host.remove();
}

function isInsidePanel(target) {
  return Boolean(host && target && (target === host || host.contains(target)));
}

async function translateText(info) {
  showPanel(info);
  const seq = ++requestSeq;
  const targetLang = settings.targetLang;

  let response;
  try {
    response = await chrome.runtime.sendMessage({
      type: MSG_TYPE.TRANSLATE,
      payload: { text: info.text, targetLang },
    });
  } catch (error) {
    // 扩展被重载、service worker 不可用等
    if (seq !== requestSeq) return;
    status = 'error';
    errorCode = ERR.UNKNOWN;
    renderPanel();
    return;
  }

  if (seq !== requestSeq) return;

  if (!response || !response.ok) {
    status = 'error';
    errorCode = (response && response.code) || ERR.UNKNOWN;
    renderPanel();
    return;
  }

  status = 'done';
  translated = response.data.text;
  detectedLang = response.data.sourceLang || '';
  truncated = Boolean(response.data.truncated);
  provider = response.data.provider || 'suapi';
  renderPanel();
}

function handleMouseDown(event) {
  if (!visible) return;
  if (isInsidePanel(event.target)) return;
  hidePanel();
}

function handleMouseUp(event) {
  // 划词不再自动弹窗翻译：选中文字后需按 Alt+Z 才触发
  if (isInsidePanel(event.target)) return;
  if (visible) hidePanel();
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && visible) {
    hidePanel();
    event.stopPropagation();
  }
}

function handleScroll(event) {
  if (!visible) return;
  // 面板内部滚动不关闭
  if (isInsidePanel(event.target)) return;
  hidePanel();
}

function requestPageTranslate() {
  if (isElementPickerActive()) cancelElementPicker();
  // 浏览器命令与页内兜底可能同时触发，短时间内的重复请求只处理一次
  const now = Date.now();
  if (now - lastPageToggleAt < 200) return;
  lastPageToggleAt = now;

  if (isBlacklisted(location.hostname)) return;
  // 整页翻译与划词面板互不干扰，开始前先收起面板
  hidePanel();
  togglePageTranslate({
    targetLang: settings.targetLang,
    translationColor: settings.translationColor,
  });
}

function handlePageShortcutKey(event) {
  if (!pageShortcutFallback) return;
  if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
  if (event.code !== 'KeyZ' || event.repeat || event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  requestPageTranslate();
}

function handleRuntimeMessage(message) {
  if (!message || !message.type) return;

  if (message.type === MSG_TYPE.TOGGLE_PAGE_TRANSLATE) {
    requestPageTranslate();
    return;
  }

  if (message.type !== MSG_TYPE.TRIGGER_TRANSLATE) return;
  // Alt+Z 进入审查元素模式；再按一次取消
  if (isElementPickerActive()) {
    cancelElementPicker();
    return;
  }
  if (visible) {
    hidePanel();
    return;
  }
  if (!settings.selectionEnabled) return;

  showTopHint('Alt+Z 取消');
  startElementPicker({
    onSelect(element) {
      hideTopHint();
      const rect = element.getBoundingClientRect();
      const text = (element.innerText || element.textContent || '').trim();
      if (!text) return;
      translateText({ text, rect });
    },
    onCancel: hideTopHint,
  });
}

async function init() {
  settings = await getSettings();
  // 扩展重载后清掉残留的整页译文
  cleanupStaleArtifacts();

  onSettingsChanged((next) => {
    const previouslyEnabled = settings.selectionEnabled;
    settings = next;
    setPageTranslationColor(next.translationColor);
    if (previouslyEnabled && !next.selectionEnabled) hidePanel();
    if (visible) renderPanel();
  });

  document.addEventListener('mousedown', handleMouseDown, true);
  document.addEventListener('mouseup', handleMouseUp, true);
  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('keydown', handlePageShortcutKey, true);
  window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
  window.addEventListener('pagehide', () => {
    cancelElementPicker();
    hidePanel();
    disposePageTranslate();
    if (root) {
      root.unmount();
      root = null;
      host = null;
      container = null;
    }
  });

  chrome.runtime.onMessage.addListener(handleRuntimeMessage);

  // 查询快捷键绑定状态：未绑定时启用页内默认键
  chrome.runtime
    .sendMessage({ type: MSG_TYPE.GET_COMMAND_SHORTCUTS })
    .then((response) => {
      if (response && response.ok && response.data && !response.data.page) {
        pageShortcutFallback = true;
      }
    })
    .catch(() => {});
}

init();
