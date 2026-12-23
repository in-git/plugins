import { createRoot } from 'react-dom/client';
import Panel from '../panel/Panel';
import { collectDroppedImages, extractImageUrls, hasImageFiles, isDraggableImage, isImageFile } from '../panel/drag';
import { addHistory, getStoredMode, getStoredTarget, saveTarget } from '../lib/chrome';
import { fetchLocalTree, uploadLocalFiles } from '../shared/localApi';
import { buildFolderTree, findFolder, findFolderPath } from '../panel/folderTree';

const WIDTH = 320;
const HEIGHT = 264;
const LOCAL_WIDTH = 560;
const LOCAL_HEIGHT = 300;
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
    position: { x: MARGIN, y: MARGIN },
    mode: 'browser',
    tree: null,
    treeLoading: false,
    treeError: '',
    selectedId: 'root',
    upload: null
  };

  function size() {
    const local = state.mode === 'local';
    return {
      w: Math.min(local ? LOCAL_WIDTH : WIDTH, window.innerWidth - MARGIN * 2),
      h: Math.min(local ? LOCAL_HEIGHT : HEIGHT, window.innerHeight - MARGIN * 2)
    };
  }

  function render() {
    const selectedPath = state.mode === 'local' ? findFolderPath(state.tree, state.selectedId) : '';
    reactRoot.render(
      <Panel
        {...state}
        selectedPath={selectedPath}
        onSelectFolder={selectFolder}
        onRefreshTree={loadTree}
      />
    );
  }

  function selectFolder(id) {
    state = { ...state, selectedId: id, upload: null };
    saveTarget(id);
    render();
  }

  function loadTree() {
    if (state.treeLoading) return Promise.resolve();
    state = { ...state, treeLoading: true, treeError: '' };
    render();
    return fetchLocalTree().then((data) => {
      const tree = buildFolderTree(data);
      const selectedId = findFolder(tree, state.selectedId) ? state.selectedId : 'root';
      state = { ...state, tree, treeLoading: false, treeError: '', selectedId };
      render();
    }).catch((err) => {
      state = { ...state, treeLoading: false, treeError: err?.message || '加载目录失败' };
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
      upload: null,
      position: { x: box.x, y: box.y }
    };
    render();
  }

  function hide() {
    state = { ...state, open: false, over: false };
    render();
  }

  function isOverPanel(e) {
    const { x, y } = state.position;
    const { w, h } = size();
    return e.clientX >= x && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + h;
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

  function handleLocalDrop(dt) {
    const files = Array.from(dt.files || []).filter(isImageFile);
    const urls = extractImageUrls(dt);
    state = { ...state, over: false, upload: { uploading: true } };
    render();
    (async () => {
      let payload = files;
      if (!payload.length && urls.length) {
        const converted = await Promise.all(urls.map((url) => urlToFile(url).catch(() => null)));
        payload = converted.filter(Boolean);
      }
      if (!payload.length) throw new Error('未获取到可上传的图片');
      await uploadLocalFiles(state.selectedId, payload, location.href);
    }).then(() => {
      state = { ...state, upload: null };
      hide();
    }).catch((err) => {
      console.log(LOG, 'local upload error', err);
      state = { ...state, upload: { error: err?.message || '上传失败' } };
      render();
    });
  }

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
    if (state.mode === 'local') {
      handleLocalDrop(e.dataTransfer);
      return;
    }
    const addedPromise = collectDroppedImages(e.dataTransfer);
    hide();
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
      if (dragOverCount < 5 || !state.over) {
        console.log(LOG, 'dragover over panel', { clientX: e.clientX, clientY: e.clientY, types });
      }
      if (!state.over) {
        state = { ...state, over: true };
        render();
      }
      dragOverCount += 1;
      return;
    }
    try { e.dataTransfer.dropEffect = 'none'; } catch (err) { /* 忽略 */ }
    if (state.over) {
      console.log(LOG, 'dragover left panel', { clientX: e.clientX, clientY: e.clientY });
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

  document.addEventListener('drop', handleDrop, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.open) hide();
  }, true);

  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.mode) return;
      const mode = changes.mode.newValue === 'local' ? 'local' : 'browser';
      state = { ...state, mode, upload: null };
      if (mode === 'local') loadTree(); else render();
    });
  }

  Promise.all([getStoredMode(), getStoredTarget()]).then(([mode, target]) => {
    const nextMode = mode === 'local' ? 'local' : 'browser';
    state = { ...state, mode: nextMode, selectedId: target || 'root' };
    if (nextMode === 'local') loadTree(); else render();
  });
}
