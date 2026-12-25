import { createRoot } from 'react-dom/client';
import Panel, { UploadStatus } from '../panel/Panel';
import {
  collectDroppedImages, collectOriginalCandidates, extractImageUrls,
  findVideoUrl, isDraggableImage, isImageFile
} from '../panel/drag';
import {
  addHistory, getBrowserTarget, getHistoryTree, getStoredMode, getStoredTarget,
  HISTORY_TREE_KEY, saveBrowserTarget, saveTarget
} from '../lib/chrome';
import { fetchLocalTree, fetchRemoteImage, fetchRemoteVideo, probeImageUrl, uploadLocalFiles } from '../shared/localApi';
import { buildFolderTree, findFolder, getFolderAncestors } from '../panel/folderTree';

const WIDTH = 560;
const HEIGHT = 300;
const TREE_WIDTH = 200;
const MARGIN = 12;
const OFFSET_RATIO = 0.1;
const OFFSET_Y = -40;
const PREVIEW_MAX = 180;

function setDragPreview(dt, img) {
  if (!dt?.setDragImage || !img) return;
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!nw || !nh) return;
  const scale = Math.min(1, PREVIEW_MAX / nw, PREVIEW_MAX / nh);
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.style.cssText = `position:fixed;left:-9999px;top:-9999px;width:${w}px;height:${h}px;pointer-events:none;`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    (document.body || document.documentElement).appendChild(canvas);
    dt.setDragImage(canvas, w / 2, h / 2);
    setTimeout(() => canvas.remove(), 0);
  } catch (err) { /* 失败时沿用浏览器默认拖拽预览 */ }
}

if (!window.__IMAGE_IE_PANEL_LOADED__) {
  window.__IMAGE_IE_PANEL_LOADED__ = true;
  mount();
}

function mount() {
  const hostStyle = document.createElement('style');
  hostStyle.setAttribute('data-image-ie-style', '');
  hostStyle.textContent = '[data-image-ie="panel"],[data-image-ie-status-host]{all:initial!important;position:fixed!important;z-index:2147483647!important;pointer-events:none!important}[data-image-ie="panel"]{top:0;left:0}[data-image-ie-status-host]{right:20px;bottom:20px}';
  document.documentElement.appendChild(hostStyle);

  const host = document.createElement('div');
  host.setAttribute('data-image-ie', 'panel');
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = typeof __PANEL_CSS__ !== 'undefined' ? __PANEL_CSS__ : '';
  shadow.appendChild(style);
  document.documentElement.appendChild(host);

  const reactRoot = createRoot(shadow);

  const statusHost = document.createElement('div');
  statusHost.setAttribute('data-image-ie-status-host', '');
  document.documentElement.appendChild(statusHost);
  const statusRoot = createRoot(statusHost);

  let state = {
    open: false,
    over: false,
    hoverPanel: false,
    position: { x: MARGIN, y: MARGIN },
    dragImageUrl: '',
    dragImageCandidates: [],
    dragVideoUrl: '',
    mode: 'browser',
    trees: { local: null, browser: null },
    treeLoading: false,
    treeError: '',
    selected: { local: 'root', browser: 'root' },
    expanded: { local: new Set(['root']), browser: new Set(['root']) }
  };
  let statusTimer = null;

  function size() {
    return {
      w: Math.min(WIDTH, window.innerWidth - MARGIN * 2),
      h: Math.min(HEIGHT, window.innerHeight - MARGIN * 2)
    };
  }

  function showStatus(phase, mode = 'local', count = 0) {
    clearTimeout(statusTimer);
    const verb = mode === 'local' ? '上传' : '保存';
    const texts = {
      preparing: mode === 'local' ? '获取文件中…' : '读取图片中…',
      uploading: `${verb}中…`,
      success: `${verb}成功`,
      error: `${verb}失败`
    };
    if (phase) {
      if (host.isConnected) document.documentElement.appendChild(host);
      if (statusHost.isConnected) document.documentElement.appendChild(statusHost);
    }
    statusRoot.render(<UploadStatus status={phase ? { phase, text: texts[phase], count } : null} />);
    if (phase) {
      statusTimer = setTimeout(
        () => statusRoot.render(<UploadStatus status={null} />),
        phase === 'success' || phase === 'error' ? 2500 : 60000
      );
    }
  }

  function render() {
    const mode = state.mode;
    reactRoot.render(
      <Panel
        {...state}
        tree={state.trees[mode]}
        selectedId={state.selected[mode]}
        expanded={state.expanded[mode]}
        onExpandedChange={(next) => {
          state = { ...state, expanded: { ...state.expanded, [mode]: next } };
          render();
        }}
        onSelectFolder={selectFolder}
        onRefreshTree={() => loadTree()}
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

  function loadTree(silent = false) {
    const mode = state.mode;
    if (!silent) {
      state = { ...state, treeLoading: true, treeError: '' };
      render();
    }
    const request = Promise.resolve(mode === 'local' ? fetchLocalTree() : getHistoryTree());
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
    Promise.resolve(getStoredMode()).then((stored) => {
      const mode = stored === 'local' ? 'local' : 'browser';
      if (state.mode !== mode) state = { ...state, mode };
      return loadTree(true);
    });
  }

  function hide() {
    state = { ...state, open: false, over: false, hoverPanel: false, dragImageUrl: '', dragImageCandidates: [], dragVideoUrl: '' };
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

  async function urlToUploadItem(url) {
    let absolute;
    try { absolute = new URL(url, location.href).href; } catch (err) { return null; }
    if (!/^(https?:|data:image|blob:)/i.test(absolute)) return null;
    const direct = await Promise.resolve(urlToFile(absolute)).catch(() => null);
    if (direct) return direct;
    try {
      return await fetchRemoteImage(absolute);
    } catch (err) {
      console.error('[image-ie] 图片获取失败', absolute, err);
      return null;
    }
  }

  // [禁止修改] 同步读取拖放数据，随后在后台上传；面板关闭不影响上传
  async function resolveOriginalUrl(candidates) {
    const urls = [...new Set(candidates)].slice(0, 10);
    if (!urls.length) return null;
    const probes = await Promise.all(urls.map((url) => probeImageUrl(url).catch(() => null)));
    const valid = probes
      .map((probe, index) => ({ probe, index }))
      .filter(({ probe }) => probe?.ok);
    if (!valid.length) return null;
    valid.sort((a, b) => (b.probe.size - a.probe.size) || (a.index - b.index));
    const maxSize = valid[0].probe.size;
    const chosen = [...valid].sort((a, b) => a.index - b.index)
      .find(({ probe }) => probe.size >= maxSize * 0.8) || valid[0];
    return urls[chosen.index];
  }

  async function videoToUploadItem(url) {
    let absolute;
    try { absolute = new URL(url, location.href).href; } catch (err) { return null; }
    if (!/^https?:/i.test(absolute)) return null;
    return Promise.resolve(fetchRemoteVideo(absolute)).catch((err) => {
      console.error('[image-ie] 视频获取失败', absolute, err);
      return null;
    });
  }

  function uploadDroppedImages(dt, parentId, extraUrls = [], resolvedUrl = null, category = '', videoUrl = '') {
    let files = Array.from(dt.files || []).filter(isImageFile);
    if (!files.length) {
      const untyped = Array.from(dt.files || []).filter((f) => !f.type && !/\./.test(f.name || ''));
      if (untyped.length) files = untyped;
    }
    const urls = resolvedUrl
      ? [resolvedUrl]
      : [...new Set([...extractImageUrls(dt), ...extraUrls])];
    let count = 0;
    Promise.resolve().then(async () => {
      let payload = files;
      if (!payload.length && urls.length) {
        const converted = await Promise.all(urls.map((url) => urlToUploadItem(url)));
        payload = converted.filter(Boolean);
      }
      if (videoUrl) {
        const videoItem = await videoToUploadItem(videoUrl);
        if (videoItem) payload = [...payload, videoItem];
      }
      if (!payload.length) {
        console.error('[image-ie] 上传失败：未获取到可上传的文件', { parentId, category, urls, videoUrl });
        showStatus('error', 'local');
        return;
      }
      count = payload.length;
      showStatus('uploading', 'local', count);
      await uploadLocalFiles(parentId, payload, location.href, category);
      showStatus('success', 'local', count);
    }).catch((err) => {
      console.error('[image-ie] 上传失败', err);
      showStatus('error', 'local', count);
    });
  }

  // [禁止修改] 放入图片后立即关闭拖拽面板；上传或保存继续在后台执行，不再保留或重开面板
  function handleDrop(e) {
    if (!state.open) return;
    const overPanel = isOverPanel(e);
    const inPanel = overPanel || state.over;
    if (!inPanel) {
      hide();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const videoUrl = state.dragVideoUrl;
    const mode = state.mode;
    const inDropZone = isOverDropZone(e) || state.over;
    const parentId = state.selected[mode];
    const extraUrls = state.dragImageUrl ? [state.dragImageUrl] : [];
    const candidates = state.dragImageCandidates || [];
    const dt = e.dataTransfer;
    const category = mode === 'local' && inDropZone ? 'uncategorized' : '';
    hide();
    showStatus('preparing', mode);
    const readData = (type) => {
      try { return dt.getData(type); } catch (err) { return ''; }
    };
    const html = readData('text/html');
    const uriList = readData('text/uri-list');
    const plain = readData('text/plain');
    const snapshot = {
      files: Array.from(dt.files || []),
      types: Array.from(dt.types || []),
      getData: (type) => (
        type === 'text/html' ? html
          : type === 'text/uri-list' ? uriList
            : type === 'text/plain' ? plain : ''
      )
    };
    Promise.resolve(resolveOriginalUrl(candidates)).then((resolvedUrl) => {
      if (mode === 'local') {
        uploadDroppedImages(snapshot, parentId, extraUrls, resolvedUrl, category, videoUrl);
        return null;
      }
      return Promise.resolve(collectDroppedImages(snapshot, resolvedUrl ? [resolvedUrl] : [], !!resolvedUrl))
        .then((added) => {
          if (!added.length) {
            console.error('[image-ie] 保存失败：未获取到可保存的图片');
            showStatus('error', 'browser');
            return null;
          }
          showStatus('uploading', 'browser', added.length);
          return addHistory(added).then(() => showStatus('success', 'browser', added.length));
        });
    }).catch((err) => {
      console.error('[image-ie] 保存失败', err);
      showStatus('error', 'browser');
    });
  }

  document.addEventListener('dragstart', (e) => {
    if (!isDraggableImage(e.target)) return;
    const img = e.target.tagName === 'IMG' ? e.target : e.target.querySelector?.('img');
    setDragPreview(e.dataTransfer, img);
    state = {
      ...state,
      dragImageUrl: img?.currentSrc || img?.src || '',
      dragImageCandidates: collectOriginalCandidates(img, document),
      dragVideoUrl: findVideoUrl(img, document)
    };
    show(e.clientX, e.clientY);
  }, true);

  document.addEventListener('dragover', (e) => {
    if (!state.open) return;
    const overPanel = isOverPanel(e);
    if (overPanel) {
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'copy'; } catch (err) { /* 忽略 */ }
      const hoverChanged = hoverFolder(e);
      const overDropZone = isOverDropZone(e);
      if (state.over !== overDropZone || hoverChanged || !state.hoverPanel) {
        state = { ...state, over: overDropZone, hoverPanel: true };
        render();
      }
      return;
    }
    if (state.over || state.hoverPanel) {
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
