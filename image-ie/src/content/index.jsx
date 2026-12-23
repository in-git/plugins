import { createRoot } from 'react-dom/client';
import Panel from '../panel/Panel';
import { collectBrowserImages, isDraggableImage } from '../panel/drag';
import { getHistory, onPanelMessage, saveHistory } from '../lib/chrome';
import { EVENT_IMAGES_ADDED } from '../shared/constants';

const WIDTH = 320;
const HEIGHT = 264;
const MARGIN = 12;
const OFFSET_RATIO = 0.1;
const OFFSET_Y = -40;

if (!window.__IMAGE_IE_PANEL_LOADED__) {
  window.__IMAGE_IE_PANEL_LOADED__ = true;
  mount();
}

function mount() {
  const host = document.createElement('div');
  host.setAttribute('data-image-ie', 'panel');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = typeof __PANEL_CSS__ !== 'undefined' ? __PANEL_CSS__ : '';
  shadow.appendChild(style);
  document.documentElement.appendChild(host);

  const reactRoot = createRoot(shadow);

  const items = [];
  let state = {
    open: false,
    over: false,
    position: { x: MARGIN, y: MARGIN },
    error: ''
  };
  let errorTimer = 0;
  let dragDepth = 0;

  function render() {
    reactRoot.render(<Panel {...state} items={items} onDragEnter={onPanelDragEnter} onDragOver={onPanelDragOver} onDragLeave={onPanelDragLeave} onDrop={onPanelDrop} />);
  }

  function place(clientX, clientY) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(WIDTH, vw - MARGIN * 2);
    const h = Math.min(HEIGHT, vh - MARGIN * 2);
    const offset = Math.round(vw * OFFSET_RATIO);
    let x = clientX + offset;
    if (x + w > vw - MARGIN) x = vw - w - MARGIN;
    x = Math.max(MARGIN, x);
    const y = Math.max(MARGIN, Math.min(clientY + OFFSET_Y, vh - h - MARGIN));
    return { x, y, w, h };
  }

  function show(clientX, clientY) {
    clearTimeout(errorTimer);
    const box = place(clientX, clientY);
    state = {
      open: true,
      over: false,
      position: { x: box.x, y: box.y },
      error: ''
    };
    render();
  }

  function hide() {
    dragDepth = 0;
    state = { ...state, open: false, over: false, error: '' };
    render();
  }

  function isOverPanel(e) {
    const { x, y } = state.position;
    const w = Math.min(WIDTH, window.innerWidth - MARGIN * 2);
    const h = Math.min(HEIGHT, window.innerHeight - MARGIN * 2);
    return e.clientX >= x && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + h;
  }

  function onPanelDragEnter(e) {
    e.preventDefault();
    e.stopPropagation();
    dragDepth += 1;
    state = { ...state, over: true };
    render();
  }

  function onPanelDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    try { e.dataTransfer.dropEffect = 'copy'; } catch (err) { /* 忽略 */ }
    if (!state.over) {
      state = { ...state, over: true };
      render();
    }
  }

  function onPanelDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      state = { ...state, over: false };
      render();
    }
  }

  function onPanelDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    dragDepth = 0;
    const added = collectBrowserImages(e.dataTransfer);
    if (!added.length) {
      state = { ...state, over: false, error: '请拖入浏览器图片' };
      render();
      clearTimeout(errorTimer);
      errorTimer = setTimeout(() => {
        state = { ...state, error: '' };
        render();
      }, 1800);
      return;
    }
    const seen = new Set(items.map((item) => item.url));
    const unique = added.filter((item) => !seen.has(item.url));
    if (unique.length) {
      items.unshift(...unique);
      saveHistory(items);
      window.__IMAGE_IE_ITEMS__ = items;
      window.dispatchEvent(new CustomEvent(EVENT_IMAGES_ADDED, { detail: unique }));
    }
    hide();
  }

  // 仅浏览器页面内拖拽图片时弹出面板，Windows 文件拖入不触发
  document.addEventListener('dragstart', (e) => {
    if (!isDraggableImage(e.target)) return;
    show(e.clientX, e.clientY);
  }, true);

  document.addEventListener('dragover', (e) => {
    if (!state.open) return;
    e.preventDefault();
    if (isOverPanel(e)) return;
    try { e.dataTransfer.dropEffect = 'none'; } catch (err) { /* 忽略 */ }
    if (state.over) {
      dragDepth = 0;
      state = { ...state, over: false };
      render();
    }
  }, true);

  document.addEventListener('dragleave', (e) => {
    if (!state.open) return;
    if (e.relatedTarget === null && (e.clientX <= 0 || e.clientY <= 0
      || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) {
      hide();
    }
  }, true);

  document.addEventListener('drop', (e) => {
    if (!state.open) return;
    e.preventDefault();
    if (isOverPanel(e)) return;
    e.stopPropagation();
    hide();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) hide();
  }, true);

  onPanelMessage(() => {
    getHistory().then((history) => {
      items.splice(0, items.length, ...history);
      window.__IMAGE_IE_ITEMS__ = items;
      const box = place(window.innerWidth - WIDTH - 32, 80);
      show(box.x, box.y);
    });
  });
}
