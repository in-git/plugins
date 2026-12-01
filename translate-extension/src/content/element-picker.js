const PICK_ATTR = 'data-et-pick-target';
const SKIP_TAGS = new Set([
  'HTML',
  'BODY',
  'HEAD',
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'SVG',
  'PATH',
  'CANVAS',
  'IFRAME',
  'EDGE-TRANSLATE-PANEL',
  'ET-PAGE-TRANSLATE-HINT',
  'ET-PAGE-TRANSLATE-STATUS',
]);

let inspecting = false;
let hovered = null;
let styleSheet = null;
let onSelect = null;
let onCancel = null;

function ensureStyle() {
  if (styleSheet && document.adoptedStyleSheets.includes(styleSheet)) return;
  styleSheet = new CSSStyleSheet();
  styleSheet.replaceSync(`
    html.et-element-picking, html.et-element-picking * { cursor: crosshair !important; }
    [${PICK_ATTR}] {
      outline: 2px solid #5a77ed !important;
      outline-offset: 2px !important;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75) inset !important;
    }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, styleSheet];
}

function removeStyle() {
  if (!styleSheet) return;
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styleSheet);
  styleSheet = null;
}

function clearHover() {
  if (hovered) hovered.removeAttribute(PICK_ATTR);
  hovered = null;
}

function isPickable(element) {
  if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
  if (element.closest('[id="edge-translate-panel-host"]')) return false;
  if (SKIP_TAGS.has(element.tagName)) return false;
  if (element.getAttribute('translate') === 'no') return false;
  return true;
}

function setHover(element) {
  const target = isPickable(element) ? element : null;
  if (hovered === target) return;
  clearHover();
  hovered = target;
  if (hovered) hovered.setAttribute(PICK_ATTR, '');
}

function cleanup() {
  clearHover();
  document.documentElement.classList.remove('et-element-picking');
  document.removeEventListener('mousemove', handleMouseMove, true);
  document.removeEventListener('click', handleClick, true);
  document.removeEventListener('keydown', handleKeyDown, true);
  removeStyle();
  onSelect = null;
  onCancel = null;
}

function handleMouseMove(event) {
  setHover(event.target);
}

function handleClick(event) {
  if (!inspecting) return;
  const target = event.target;
  if (!isPickable(target)) return;
  event.preventDefault();
  event.stopPropagation();
  const chosen = target;
  const select = onSelect;
  stopElementPicker();
  select?.(chosen);
}

function handleKeyDown(event) {
  if (!inspecting) return;
  const cancel = event.key === 'Escape' || (event.altKey && !event.shiftKey && event.code === 'KeyZ');
  if (!cancel) return;
  event.preventDefault();
  event.stopPropagation();
  cancelElementPicker();
}

export function startElementPicker({ onSelect: select, onCancel: cancel } = {}) {
  if (inspecting) return;
  inspecting = true;
  onSelect = select || null;
  onCancel = cancel || null;
  ensureStyle();
  document.documentElement.classList.add('et-element-picking');
  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown, true);
}

export function stopElementPicker() {
  if (!inspecting) return;
  inspecting = false;
  cleanup();
}

export function cancelElementPicker() {
  if (!inspecting) return;
  const cancel = onCancel;
  stopElementPicker();
  cancel?.();
}

export function isElementPickerActive() {
  return inspecting;
}
