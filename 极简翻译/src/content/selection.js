import { BUILTIN_BLACKLIST } from '../shared/constants.js';

// 域名黑名单匹配：精确域名或任意子域名
export function isBlacklisted(hostname) {
  if (!hostname) return false;
  const host = hostname.toLowerCase();
  return BUILTIN_BLACKLIST.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

// 输入框 / textarea / contenteditable 内不触发，避免干扰用户输入
function isEditableNode(node) {
  let element = node;
  if (element && element.nodeType !== Node.ELEMENT_NODE) {
    element = element.parentElement;
  }
  while (element && element !== document.body) {
    const tag = element.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (element.isContentEditable) return true;
    element = element.parentElement;
  }
  return false;
}

/**
 * 读取当前选区文本与定位矩形
 * @returns {{ text: string, rect: { left:number, top:number, right:number, bottom:number, width:number, height:number } } | null}
 */
export function readSelection() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;

  const text = selection.toString().trim();
  if (!text) return null;

  const range = selection.getRangeAt(0);
  if (!range || range.collapsed) return null;
  if (isEditableNode(range.commonAncestorContainer)) return null;

  // 多行选区取最后一行定位，面板更贴近选择结束处
  const rects = range.getClientRects();
  const rect = rects && rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;

  return {
    text,
    rect: {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    },
  };
}
