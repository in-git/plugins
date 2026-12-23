import { createRoot } from 'react-dom/client';
import Panel from '../panel/Panel';
import { collectDroppedImages, extractImageUrls, hasImageFiles, isDraggableImage, isImageFile } from '../panel/drag';
import {
  addHistory, getBrowserTarget, getHistoryTree, getStoredMode, getStoredTarget,
  HISTORY_TREE_KEY, saveBrowserTarget, saveTarget
} from '../lib/chrome';
import { fetchLocalTree, uploadLocalFiles } from '../shared/localApi';
import { buildFolderTree, findFolder, findFolderPath, getFolderAncestors } from '../panel/folderTree';

const WIDTH = 560;
const HEIGHT = 300;
const TREE_WIDTH = 200;
const MARGIN = 12;
const OFFSET_RATIO = 0.1;
const OFFSET_Y = -40;
const LOG = '[image-ie]';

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

  let state = {
    open: false,
    over: false,
    hoverPanel: false,
    position: { x: MARGIN, y: MARGIN },
    mode: 'browser',
    trees: { local: null, browser: null },
    treeLoading: false,
    treeError: '',
    selected: { local: 'root', browser: 'root' },
    expanded: { local: new Set(['root']), browser: new Set(['root']) }
  };

  function size() {
    return {
      w: Math.min(WIDTH, window.innerWidth - MARGIN * 2),
      h: Math.min(HEIGHT, window.innerHeight - MARGIN * 2)
    };
  }

  function render() {
    const mode = state.mode;
    reactRoot.render(
      <Panel
        {...state}
        tree={state.trees[mode]}
        selectedId={state.selected[mode]}
        expanded={state.expanded[mode]}
        selectedPath={findFolderPath(state.trees[mode], state.selected[mode])}
        onExpandedChange={(next) => {
          state = { ...state, expanded: { ...state.expanded, [mode]: next } };
          render();
        }}
        onSelectFolder={selectFolder}
        onRefreshTree={loadTree}
      />
    );
  }

  function selectFolder(id) {
    const mode = state.mode;
    state = { ...state, selected: { ...state.selected, [mode]: id } };
    if (mode === 'local') saveTarget(id);
    else saveBrowserTarget(id);
    render();
  }

  function loadTree() {
    const mode = state.mode;
    state = { ...state, treeLoading: true, treeError: '' };
    render();
    const request = mode === 'local' ? fetchLocalTree() : getHistoryTree();
    return request.then((data) => {
      const tree = buildFolderTree(data);
      const selectedId = findFolder(tree, state.selected[mode]) ? state.selected[mode] : 'root';
      const expanded = new Set([...state.expanded[mode], ...getFolderAncestors(tree, selectedId)]);
      state = {
        ...state,
        trees: { ...state.trees, [mode]: tree },
        selected: { ...state.selected, [mode]: selectedId },
        expanded: { ...state.expanded, [mode]: expanded }
      };
      if (state.mode === mode) state = { ...state, treeLoading: false, treeError: '' };
      render();
    }).catch((err) => {
      if (state.mode === mode) state = { ...state, treeLoading: false, treeError: err?.message || '加载目录失败' };
      render();
    });
  }

  function place(clientX, clientY) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { w, h } = size();
    const offset = Math.round(vw * OFFSET_RATIO);
    let x = clientX + offset;
    if (x + w > vw - MARGIN) x = vw - w - MARGIN;
    x = Math.max(MARGIN, x);
    const y = Math.max(MARGIN, Math.min(clientY + OFFSET_Y, vh - h - MARGIN));
    return { x, y };
  }

  function show(clientX, clientY) {
    const box = place(clientX, clientY);
    state = {
      ...state,
      open: true,
      over: false,
      hoverPanel: false,
      position: { x: box.x, y: box.y }
    };
    render();
  }

  function hide() {
    state = { ...state, open: false, over: false, hoverPanel: false };
    render();
  }

  function isOverPanel(e) {
    const { x, y } = state.position;
    const { w, h } = size();
    return e.clientX >= x && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + h;
  }

  function isOverDropZone(e) {
    const { x, y } = state.position;
    const { w, h } = size();
    return e.clientX >= x + TREE_WIDTH && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + h;
  }

  // 拖拽经过文件夹时视为拖入该目录；含子文件夹则自动展开
  function hoverFolder(e) {
    const mode = state.mode;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const el = path.find((node) => node && node.nodeType === 1 && node.getAttribute?.('data-folder-id'));
    if (!el) return false;
    const id = el.getAttribute('data-folder-id');
    const node = findFolder(state.trees[mode], id);
    if (!node) return false;
    const currentExpanded = state.expanded[mode];
    const expanded = node.children?.length && !currentExpanded.has(id)
      ? new Set([...currentExpanded, id])
      : currentExpanded;
    if (state.selected[mode] === id && expanded === currentExpanded) return false;
    state = {
      ...state,
      selected: { ...state.selected, [mode]: id },
      expanded: { ...state.expanded, [mode]: expanded }
    };
    return true;
  }

  async function urlToFile(url) {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    let name = '';
    try {
      name = decodeURIComponent(new URL(url, location.href).pathname.split('/').pop() || '');
    } catch (err) { /* 忽略 */ }
    const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    if (!name || !/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name || 'image'}.${ext}`;
    return new File([blob], name, { type: blob.type || 'image/png' });
  }

  // [禁止修改] 同步读取拖放数据，随后在后台上传；面板关闭不影响上传
  function uploadDroppedImages(dt, parentId) {
    const files = Array.from(dt.files || []).filter(isImageFile);
    const urls = extractImageUrls(dt);
    (async () => {
      let payload = files;
      if (!payload.length && urls.length) {
        const converted = await Promise.all(urls.map((url) => urlToFile(url).catch(() => null)));
        payload = converted.filter(Boolean);
      }
      if (!payload.length) throw new Error('未获取到可上传的图片');
      const created = await uploadLocalFiles(parentId, payload, location.href);
      console.log(LOG, 'local upload created', created?.length || 0);
    }).catch((err) => {
      console.log(LOG, 'local upload error', err);
    });
  }

  // [禁止修改] 放入图片后立即关闭拖拽面板；上传或保存继续在后台执行，不再保留或重开面板
  function handleDrop(e) {
    if (!state.open) {
      console.log(LOG, 'drop ignored (panel closed)');
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const overPanel = isOverPanel(e);
    const inPanel = overPanel || state.over;
    console.log(LOG, 'drop', {
      clientX: e.clientX,
      clientY: e.clientY,
      overPanel,
      stateOver: state.over,
      inPanel,
      mode: state.mode,
      types: Array.from(e.dataTransfer?.types || []),
      items: Array.from(e.dataTransfer?.items || []).map((it) => ({ kind: it.kind, type: it.type })),
      files: Array.from(e.dataTransfer?.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size }))
    });
    if (!inPanel) {
      hide();
      return;
    }
    const dt = e.dataTransfer;
    const mode = state.mode;
    const parentId = state.selected[mode];
    hide();
    if (mode === 'local') {
      uploadDroppedImages(dt, parentId);
      return;
    }
    const addedPromise = collectDroppedImages(dt);
    addedPromise.then((added) => {
      console.log(LOG, 'drop collected', added.map((item) => ({ origin: item.origin, length: item.url.length, url: item.url.slice(0, 120) })));
      if (added.length) return addHistory(added);
    }).catch((err) => {
      console.log(LOG, 'drop save error', err);
    });
  }

  document.addEventListener('dragstart', (e) => {
    console.log(LOG, 'dragstart', {
      target: String(e.target?.tagName || ''),
      clientX: e.clientX,
      clientY: e.clientY,
      draggable: isDraggableImage(e.target),
      types: Array.from(e.dataTransfer?.types || [])
    });
    if (!isDraggableImage(e.target)) return;
    show(e.clientX, e.clientY);
  }, true);

  let dragOverCount = 0;
  document.addEventListener('dragover', (e) => {
    const types = Array.from(e.dataTransfer?.types || []);
    if (!state.open) {
      if (hasImageFiles(e.dataTransfer)) {
        e.preventDefault();
        console.log(LOG, 'dragover show panel', { clientX: e.clientX, clientY: e.clientY, types });
        show(e.clientX, e.clientY);
      }
      return;
    }
    e.preventDefault();
    const overPanel = isOverPanel(e);
    if (overPanel) {
      try { e.dataTransfer.dropEffect = 'copy'; } catch (err) { /* 忽略 */ }
      const hoverChanged = hoverFolder(e);
      const overDropZone = isOverDropZone(e);
      if (dragOverCount < 5 || !state.over) {
        console.log(LOG, 'dragover over panel', { clientX: e.clientX, clientY: e.clientY, types, overDropZone });
      }
      if (state.over !== overDropZone || hoverChanged || !state.hoverPanel) {
        state = { ...state, over: overDropZone, hoverPanel: true };
        render();
      }
      dragOverCount += 1;
      return;
    }
    try { e.dataTransfer.dropEffect = 'none'; } catch (err) { /* 忽略 */ }
    if (state.over || state.hoverPanel) {
      console.log(LOG, 'dragover left panel', { clientX: e.clientX, clientY: e.clientY });
      state = { ...state, over: false, hoverPanel: false };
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

  document.addEventListener('drop', handleDrop, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) hide();
  }, true);

  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.mode) {
        state = { ...state, mode: changes.mode.newValue === 'local' ? 'local' : 'browser' };
        loadTree();
      } else if (changes[HISTORY_TREE_KEY] && state.mode === 'browser') {
        loadTree();
      }
    });
  }

  Promise.all([getStoredMode(), getStoredTarget(), getBrowserTarget()]).then(([mode, localTarget, browserTarget]) => {
    state = {
      ...state,
      mode: mode === 'local' ? 'local' : 'browser',
      selected: { local: localTarget || 'root', browser: browserTarget || 'root' }
    };
    loadTree();
  });
}
