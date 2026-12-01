import { MSG_TYPE } from '../shared/messages.js';
import {
  PAGE_MAX_SEGMENTS,
  PAGE_MAX_SEGMENT_CHARS,
  PAGE_BATCH_MAX_ITEMS,
  PAGE_BATCH_MAX_CHARS,
  PAGE_BATCH_CONCURRENCY,
} from '../shared/constants.js';

// 整页翻译：把块级元素中的文本按批送去翻译，普通段落译文插到原文下方独占一行
// 按钮/链接类元素的译文直接替换原文文本；input/textarea 的 placeholder 一并翻译
// 找不到译文/无法翻译时一律保留原文；目标容器有宽度限制时临时解除使其自适应
// 只注入带 data 标记的节点和构造样式表，避免污染站点样式

const TX_ATTR = 'data-et-page-tx';
const REPLACED_ATTR = 'data-et-page-replaced'; // 按钮/链接译文替换原文时记录原始文本，便于还原
const PLACEHOLDER_ATTR = 'data-et-page-placeholder'; // 记录 placeholder 原文，便于还原
const WIDTH_ATTR = 'data-et-page-width'; // 记录容器被解除的宽度限制，便于还原
const LAYER_ATTR = 'data-et-page-tx-layer'; // 历史遗留标记，仅用于清理旧版本节点
const WRAPPER_ATTR = 'data-et-page-tx-unit'; // 历史遗留标记，仅用于清理旧版本节点
const FLOAT_ATTR = 'data-et-page-tx-float'; // 历史遗留标记，仅用于清理旧版本节点
const STATUS_ID = 'et-page-translate-status';
const TOP_HINT_ID = 'et-page-translate-hint';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';
// 按钮/链接类元素：译文直接替换其原文文本
const INTERACTIVE_SELECTOR = 'a[href], button, [role="button"], [role="tab"], [role="menuitem"]';

// 这些标签内的文本不翻译：脚本、样式、输入控件、代码块、内嵌内容、注音
const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'HEAD',
  'TITLE',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
  'OPTGROUP',
  'CODE',
  'PRE',
  'KBD',
  'SAMP',
  'VAR',
  'RT',
  'RP',
  'IFRAME',
  'FRAME',
  'OBJECT',
  'EMBED',
  'CANVAS',
  'VIDEO',
  'AUDIO',
]);

// 可作为译文插入位置的块级元素
const BLOCK_DISPLAY = /^(block|list-item|flex|grid|table|table-row|table-cell|table-caption|flow-root|contents)$/;
const HAS_LETTER = /\p{L}/u;
const CJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;
const NO_SPACE_BEFORE = /^[,.;:!?%)\]}]/;
const NO_SPACE_AFTER = /[(\[{]$/;

// 译文插在原文下方独占一行（块级文档流），纯文本无背景无标记
const TX_CSS = `
[${TX_ATTR}] {
  display: block !important;
  position: static !important;
  box-sizing: border-box !important;
  width: 100% !important;
  margin: 4px 0 8px !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: __ET_TX_COLOR__ !important;
  -webkit-text-fill-color: currentColor !important;
  font-family: inherit !important;
  font-size: inherit !important;
  font-style: normal !important;
  font-weight: normal !important;
  line-height: inherit !important;
  letter-spacing: normal !important;
  text-align: inherit !important;
  text-decoration: none !important;
  text-indent: 0 !important;
  text-shadow: none !important;
  text-transform: none !important;
  white-space: normal !important;
  word-break: break-word !important;
  overflow-wrap: anywhere !important;
  opacity: 1 !important;
  visibility: visible !important;
  user-select: text !important;
}
`;

// 让译文继承原文容器的实际字体/字号/行高，避免与原文视觉不一致
function applySourceTypography(node, container) {
  const source = container && container.isConnected ? window.getComputedStyle(container) : null;
  if (!source) return;
  node.style.setProperty('font-family', source.fontFamily, 'important');
  node.style.setProperty('font-size', source.fontSize, 'important');
  node.style.setProperty('line-height', source.lineHeight, 'important');
  node.style.setProperty('font-weight', source.fontWeight, 'important');
}

const STATUS_CSS = `
:host {
  all: initial;
  --et-radius-pill: 999px;
}
.box {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483647;
  max-width: 320px;
  padding: 8px 14px;
  border-radius: var(--et-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  font: 12px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  animation: et-page-fade 160ms ease-out;
}
.box[data-tone='error'] {
  background: rgba(185, 28, 28, 0.94);
  border-color: rgba(255, 255, 255, 0.2);
}
@keyframes et-page-fade {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .box { animation: none; }
}
`;

const TOP_HINT_CSS = `
:host {
  all: initial;
}
.hint {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  max-width: calc(100vw - 32px);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  font: 12px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.24);
}
`;

// 会话内缓存：同页面同段落不重复请求，刷新页面即清空（不写盘）
const cache = new Map();

const DEFAULT_TX_COLOR = '#5a77ed';
let translationColor = DEFAULT_TX_COLOR;

let active = false;
let runId = 0;
let injected = []; // 普通段落插入的译文节点
let replaced = []; // 按钮/链接被替换的原文：{ container, nodes, originals }
let wrapped = []; // 历史遗留 wrapper，仅用于兼容恢复
let styleSheet = null;
let statusHost = null;
let statusBox = null;
let statusTimer = 0;
let hintHost = null;

function isVisibleElement(el) {
  const style = window.getComputedStyle(el);
  if (style.display === 'none') return false;
  if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  if (Number(style.opacity) === 0) return false;
  return true;
}

// 找到文本节点所属的块级容器，译文插到它的末尾
function nearestBlock(element, displayCache, boundary = document.body) {
  let el = element;
  while (el && el !== boundary) {
    let isBlock = displayCache.get(el);
    if (isBlock === undefined) {
      isBlock = BLOCK_DISPLAY.test(window.getComputedStyle(el).display);
      displayCache.set(el, isBlock);
    }
    if (isBlock) return el;
    el = el.parentElement;
  }
  return boundary !== document.body && el === boundary ? boundary : null;
}

// 同一容器内的多个文本节点拼成一段，按文种决定是否补空格
function joinTextNodes(nodes) {
  let out = '';
  for (const node of nodes) {
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (!out) {
      out = text;
      continue;
    }
    const prev = out[out.length - 1];
    const next = text[0];
    const needSpace =
      !CJK.test(prev) && !CJK.test(next) && !NO_SPACE_BEFORE.test(next) && !NO_SPACE_AFTER.test(prev);
    out += (needSpace ? ' ' : '') + text;
  }
  return out;
}

// 遍历页面收集待翻译段落；只取前 PAGE_MAX_SEGMENTS 个块级容器
function collectSegments(root = document.body) {
  const groups = new Map();
  const displayCache = new Map();

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = node;
          if (el.namespaceURI !== XHTML_NS) return NodeFilter.FILTER_REJECT;
          if (SKIP_TAGS.has(el.tagName)) return NodeFilter.FILTER_REJECT;
          if (el.hasAttribute(TX_ATTR) || el.id === STATUS_ID) return NodeFilter.FILTER_REJECT;
          if (el.getAttribute('translate') === 'no' || el.classList.contains('notranslate')) {
            return NodeFilter.FILTER_REJECT;
          }
          if (el.isContentEditable) return NodeFilter.FILTER_REJECT;
          if (!isVisibleElement(el)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP;
        }

        const value = node.nodeValue;
        if (!value || !HAS_LETTER.test(value)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );

  let node = walker.nextNode();
  while (node) {
    const interactive =
      root === document.body && node.parentElement
        ? node.parentElement.closest(INTERACTIVE_SELECTOR)
        : null;
    const container = interactive || nearestBlock(node.parentElement, displayCache, root);
    if (container) {
      let group = groups.get(container);
      if (!group) {
        if (groups.size >= PAGE_MAX_SEGMENTS) break;
        group = { container, nodes: [], float: Boolean(interactive) };
        groups.set(container, group);
      }
      group.nodes.push(node);
    }
    node = walker.nextNode();
  }

  const segments = [];
  for (const group of groups.values()) {
    const source = joinTextNodes(group.nodes);
    if (!source) continue;
    segments.push({
      container: group.container,
      source: source.slice(0, PAGE_MAX_SEGMENT_CHARS),
      float: group.float,
      nodes: group.nodes,
    });
  }

  // input / textarea 的 placeholder 也是可翻译文本
  const fields = [];
  if (root.matches && root.matches('input[placeholder], textarea[placeholder]')) fields.push(root);
  fields.push(...root.querySelectorAll('input[placeholder], textarea[placeholder]'));
  for (const field of fields) {
    if (segments.length >= PAGE_MAX_SEGMENTS) break;
    if (field.namespaceURI !== XHTML_NS) continue;
    if (field.hasAttribute(PLACEHOLDER_ATTR)) continue;
    if (field.getAttribute('translate') === 'no' || field.classList.contains('notranslate')) continue;
    if (!isVisibleElement(field)) continue;
    const placeholder = field.getAttribute('placeholder') || '';
    if (!placeholder.trim() || !HAS_LETTER.test(placeholder)) continue;
    segments.push({
      container: field,
      source: placeholder.trim().slice(0, PAGE_MAX_SEGMENT_CHARS),
      placeholder: true,
    });
  }
  return segments;
}

function buildBatches(items) {
  const batches = [];
  let batch = [];
  let chars = 0;

  for (const item of items) {
    const tooMany = batch.length >= PAGE_BATCH_MAX_ITEMS;
    const tooLong = chars + item.source.length > PAGE_BATCH_MAX_CHARS;
    if (batch.length && (tooMany || tooLong)) {
      batches.push(batch);
      batch = [];
      chars = 0;
    }
    batch.push(item);
    chars += item.source.length;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

function normalizeColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : DEFAULT_TX_COLOR;
}

function ensureStyle() {
  if (styleSheet && document.adoptedStyleSheets.includes(styleSheet)) return;
  styleSheet = new CSSStyleSheet();
  styleSheet.replaceSync(TX_CSS.replace(/__ET_TX_COLOR__/g, translationColor));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, styleSheet];
}

// 把译文直接写入按钮/链接的文本节点（替换原文），记录原始值以便还原
function replaceOriginalText(segment, text) {
  const { container, nodes } = segment;
  if (!container || !container.isConnected || !nodes || !nodes.length) return false;

  const originals = nodes.map((node) => node.nodeValue);
  // 第一个文本节点写译文，其余清空（调用方保证 text 为有效译文）
  nodes.forEach((node, index) => {
    if (!node.isConnected) return;
    node.nodeValue = index === 0 ? text : '';
  });
  // 原文存到属性里，扩展重载后也能还原
  container.setAttribute(REPLACED_ATTR, JSON.stringify(originals));
  replaced.push({ container, nodes, originals });
  return true;
}

// 还原被替换的按钮/链接原文
function restoreReplacedText() {
  for (const { container, nodes, originals } of replaced) {
    if (!container.isConnected) continue;
    nodes.forEach((node, index) => {
      if (node.isConnected) node.nodeValue = originals[index];
    });
    container.removeAttribute(REPLACED_ATTR);
  }
  replaced = [];
}

// 把译文写入 input/textarea 的 placeholder，原文存属性便于还原
function replacePlaceholder(segment, text) {
  const field = segment.container;
  if (!field || !field.isConnected) return false;
  const original = field.getAttribute('placeholder') || '';
  field.setAttribute(PLACEHOLDER_ATTR, original);
  field.setAttribute('placeholder', text);
  return true;
}

// 还原 placeholder 原文
function restorePlaceholders() {
  document.querySelectorAll(`[${PLACEHOLDER_ATTR}]`).forEach((field) => {
    const original = field.getAttribute(PLACEHOLDER_ATTR);
    if (original) field.setAttribute('placeholder', original);
    else field.removeAttribute('placeholder');
    field.removeAttribute(PLACEHOLDER_ATTR);
  });
}

// 若目标容器有固定宽度或 max-width 限制，临时解除使其宽度自适应内容
// 原样式存属性，恢复时原样写回
function releaseWidthLimit(container) {
  if (!container || !container.isConnected || container.hasAttribute(WIDTH_ATTR)) return;
  const style = window.getComputedStyle(container);
  const hasFixedWidth = style.width !== 'auto' && /\d/.test(style.width);
  const hasMaxWidth = style.maxWidth !== 'none' && /\d/.test(style.maxWidth);
  if (!hasFixedWidth && !hasMaxWidth) return;

  const snapshot = {
    width: container.style.width,
    maxWidth: container.style.maxWidth,
    minWidth: container.style.minWidth,
  };
  container.setAttribute(WIDTH_ATTR, JSON.stringify(snapshot));
  container.style.setProperty('width', 'auto', 'important');
  container.style.setProperty('max-width', 'none', 'important');
}

// 还原被解除的宽度限制
function restoreWidthLimits() {
  document.querySelectorAll(`[${WIDTH_ATTR}]`).forEach((container) => {
    let snapshot = {};
    try {
      snapshot = JSON.parse(container.getAttribute(WIDTH_ATTR) || '{}');
    } catch {
      snapshot = {};
    }
    container.style.removeProperty('width');
    container.style.removeProperty('max-width');
    if (snapshot.width) container.style.setProperty('width', snapshot.width);
    else container.style.removeProperty('width');
    if (snapshot.maxWidth) container.style.setProperty('max-width', snapshot.maxWidth);
    else container.style.removeProperty('max-width');
    container.removeAttribute(WIDTH_ATTR);
  });
}

// 设置变化时实时更新已插入译文的颜色
export function setPageTranslationColor(value) {
  const next = normalizeColor(value);
  if (next === translationColor) return;
  translationColor = next;
  if (styleSheet) {
    styleSheet.replaceSync(TX_CSS.replace(/__ET_TX_COLOR__/g, translationColor));
  }
}

function removeStyle() {
  if (!styleSheet) return;
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styleSheet);
  styleSheet = null;
}

function hideStatus() {
  clearTimeout(statusTimer);
  if (statusHost) statusHost.remove();
  statusHost = null;
  statusBox = null;
}

function setStatus(text, options = {}) {
  if (!statusHost || !statusHost.isConnected) {
    statusHost = document.createElement('et-page-translate-status');
    statusHost.id = STATUS_ID;
    const shadow = statusHost.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(STATUS_CSS);
    shadow.adoptedStyleSheets = [sheet];
    statusBox = document.createElement('div');
    statusBox.className = 'box';
    statusBox.setAttribute('role', 'status');
    statusBox.setAttribute('aria-live', 'polite');
    shadow.appendChild(statusBox);
    document.documentElement.appendChild(statusHost);
  }

  statusBox.textContent = text;
  statusBox.dataset.tone = options.tone || 'info';
  clearTimeout(statusTimer);
  if (options.duration) {
    statusTimer = window.setTimeout(hideStatus, options.duration);
  }
}

export function showTopHint(text = 'Alt+Shift+Z 取消') {
  if (hintHost && hintHost.isConnected && hintHost.dataset.hint === text) return;
  hideTopHint();
  hintHost = document.createElement('et-page-translate-hint');
  hintHost.id = TOP_HINT_ID;
  hintHost.dataset.hint = text;
  const shadow = hintHost.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(TOP_HINT_CSS);
  shadow.adoptedStyleSheets = [sheet];
  const box = document.createElement('div');
  box.className = 'hint';
  box.textContent = text;
  shadow.appendChild(box);
  document.documentElement.appendChild(hintHost);
}

export function hideTopHint() {
  if (hintHost) hintHost.remove();
  hintHost = null;
}

function renderTranslation(segment, text) {
  const container = segment.container;
  if (!container || !container.isConnected) return false;
  const value = typeof text === 'string' ? text.trim() : '';
  // 译文为空或与原文一致，视为无有效译文
  const hasResult = Boolean(value) && value.toLowerCase() !== segment.source.toLowerCase();

  // 无有效译文（接口空、与原文相同、无法翻译）时一律保留原文，不做任何改动
  if (!hasResult) return false;

  // placeholder：写回属性
  if (segment.placeholder) {
    replacePlaceholder(segment, value);
    releaseWidthLimit(container);
    return true;
  }

  if (segment.float) {
    // 按钮/链接：译文直接替换原文
    replaceOriginalText(segment, value);
    releaseWidthLimit(container);
    return true;
  }

  // 普通段落：译文插到原文下方，独占一行
  const node = document.createElement('span');
  node.textContent = value;
  node.setAttribute(TX_ATTR, '');
  applySourceTypography(node, container);
  container.appendChild(node);
  injected.push(node);
  releaseWidthLimit(container);
  return true;
}

function hideTranslations() {
  // 还原被替换的按钮/链接原文、placeholder 与容器宽度限制
  restoreReplacedText();
  restorePlaceholders();
  restoreWidthLimits();
  for (const node of injected) {
    if (node.isConnected) node.remove();
  }
  injected = [];
  // 兼容历史遗留 wrapper / 浮层节点
  for (let i = wrapped.length - 1; i >= 0; i -= 1) {
    const { wrapper, original, parent, next } = wrapped[i];
    if (wrapper.isConnected && original.isConnected) {
      if (next && next.isConnected && next.parentNode === parent) {
        parent.insertBefore(original, next);
      } else {
        parent.appendChild(original);
      }
    }
    wrapper.remove();
  }
  wrapped = [];
  document.querySelectorAll(`[${LAYER_ATTR}]`).forEach((node) => node.remove());
}

async function requestBatch(texts, targetLang) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: MSG_TYPE.TRANSLATE_BATCH,
      payload: { texts, targetLang },
    });
    if (!response || typeof response !== 'object') return { ok: false };
    return response;
  } catch (error) {
    // service worker 不可用时按失败处理，不影响其余批次
    return { ok: false };
  }
}

export async function togglePageTranslate({
  targetLang,
  translationColor: color,
  root = document.body,
  hint = 'Alt+Shift+Z 取消',
}) {
  if (active) {
    restorePage();
    return;
  }

  if (document.contentType === 'application/pdf') return;

  translationColor = normalizeColor(color);
  hideTranslations();
  active = true;
  const currentRun = ++runId;

  const segments = collectSegments(root);
  if (!segments.length) {
    active = false;
    return;
  }

  ensureStyle();
  showTopHint(hint);

  let translated = 0;
  let unchanged = 0;

  const applyResult = (segment, value) => {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) return;
    cache.set(`${targetLang}\u0000${segment.source}`, text);
    if (renderTranslation(segment, text)) translated += 1;
    else unchanged += 1;
  };

  // 缓存命中：直接插入，累计计数
  const pending = [];
  for (const segment of segments) {
    const cached = cache.get(`${targetLang}\u0000${segment.source}`);
    if (cached) {
      if (renderTranslation(segment, cached)) translated += 1;
      else unchanged += 1;
    } else {
      pending.push(segment);
    }
  }

  const finish = () => {
    if (translated === 0 && unchanged === 0) {
      // 一段都没成功：回滚状态，下次快捷键可重试
      active = false;
      hideTranslations();
      removeStyle();
      hideTopHint();
      return;
    }

    if (translated === 0) {
      active = false;
      hideTranslations();
      removeStyle();
      hideTopHint();
      return;
    }
  };

  if (!pending.length) {
    finish();
    return;
  }

  // 单个批次失败时拆成两半重试一次，仍失败则整批记为失败
  const processBatch = async (batch, allowSplit) => {
    if (currentRun !== runId) return;

    const response = await requestBatch(
      batch.map((item) => item.source),
      targetLang
    );
    // 已按快捷键恢复原文：丢弃在途结果
    if (currentRun !== runId) return;

    if (response.ok && response.data && Array.isArray(response.data.texts)) {
      batch.forEach((item, index) => applyResult(item, response.data.texts[index]));
      return;
    }

    if (allowSplit && batch.length > 1) {
      const mid = Math.ceil(batch.length / 2);
      await processBatch(batch.slice(0, mid), false);
      await processBatch(batch.slice(mid), false);
      return;
    }

  };

  const batches = buildBatches(pending);
  let cursor = 0;
  const worker = async () => {
    while (currentRun === runId && cursor < batches.length) {
      const batch = batches[cursor];
      cursor += 1;
      await processBatch(batch, true);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(PAGE_BATCH_CONCURRENCY, batches.length) }, () => worker())
  );

  if (currentRun !== runId) return;
  finish();
}

export function restorePage() {
  runId += 1;
  active = false;
  hideTranslations();
  removeStyle();
  hideTopHint();
  hideStatus();
}

// 扩展重载或页面离开时清理，不打扰用户
export function disposePageTranslate() {
  runId += 1;
  active = false;
  hideTranslations();
  removeStyle();
  hideStatus();
}

// 清掉上次异常退出遗留的译文节点
export function cleanupStaleArtifacts() {
  // 先还原被 wrapper 包裹的原文，再删除节点，避免异常退出后按钮被困在 wrapper 里
  document.querySelectorAll(`[${WRAPPER_ATTR}]`).forEach((wrapper) => {
    const original = wrapper.firstElementChild;
    if (original && wrapper.parentElement) {
      wrapper.parentElement.insertBefore(original, wrapper);
    }
    wrapper.remove();
  });
  // 还原按钮/链接原文、placeholder 与宽度限制
  document.querySelectorAll(`[${REPLACED_ATTR}]`).forEach((container) => {
    try {
      const originals = JSON.parse(container.getAttribute(REPLACED_ATTR) || '[]');
      const textNodes = [];
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      textNodes.forEach((node, index) => {
        if (index < originals.length) node.nodeValue = originals[index];
      });
    } catch {
      // 属性损坏则忽略，保持页面现状
    }
    container.removeAttribute(REPLACED_ATTR);
  });
  restorePlaceholders();
  restoreWidthLimits();
  document.querySelectorAll(`[${TX_ATTR}]`).forEach((node) => node.remove());
  document.querySelectorAll(`[${FLOAT_ATTR}]`).forEach((node) => node.remove());
  document.querySelectorAll(`[${LAYER_ATTR}]`).forEach((node) => node.remove());
  const stale = document.getElementById(STATUS_ID);
  if (stale) stale.remove();
  const staleHint = document.getElementById(TOP_HINT_ID);
  if (staleHint) staleHint.remove();
}
