import { CHUNK_BYTES, DL_RESUME_QUERY, GET_RESOURCES, MANIFEST_FOUND, MAX_DEPTH, PROBE_SIZE, PROBE_SIZE_RESPONSE } from '../core/constants.js';
import { capturedByUrl, capturedResources, counters, currentItems, downloadTasks, picked, setCurrentItems, sizeCache } from '../core/state.js';
import { grid, modal, numEl, shadow } from '../ui/mount.js';
import { refreshDownloadButtons } from './downloads.js';
import { t } from '../core/i18n.js';
import { collectVideos, formatSize, itemKey } from '../core/utils.js';
import { buildItem, renderGrid } from './modal.js';

function forwardManifest(items) {
  (items || []).forEach((item) => {
    if (!item || !item.url) return;
    try {
      document.dispatchEvent(new CustomEvent(MANIFEST_FOUND, {
        detail: JSON.stringify({ url: item.url, kind: item.kind || '' })
      }));
    } catch (_) {}
  });
}

function blobToChunks(blob, id, stream) {
  return new Promise((resolve, reject) => {
    const reader = blob.stream().getReader();
    let index = 0;
    const pump = () => reader.read().then(({ done, value }) => {
      if (done) { resolve(); return; }
      let offset = 0;
      const sendChunk = () => {
        if (offset >= value.length) { pump(); return; }
        const slice = value.subarray(offset, offset + CHUNK_BYTES);
        offset += slice.length;
        let binary = '';
        for (let i = 0; i < slice.length; i += 8192) {
          binary += String.fromCharCode.apply(null, slice.subarray(i, i + 8192));
        }
        const b64 = btoa(binary);
        chrome.runtime.sendMessage({ type: 'vi-mux-chunk', id, stream, index: index++, b64 }, () => {
          if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
          sendChunk();
        });
      };
      sendChunk();
    }).catch(reject);
    pump();
  });
}

function runSearch() {
  if (modal.hidden) return;
  openNormalView(picked);
}

// 普通搜索：完全沿用原来的 DOM 视频扫描逻辑。
function openNormalView(root) {
  const videos = collectVideos(root, 0, 0, 0, [], new Set(), MAX_DEPTH);
  setCurrentItems(videos.map((item, index) => buildItem(item, index)));

  currentItems.forEach((item) => {
    const videoTask = downloadTasks.get(itemKey(item));
    if (videoTask) videoTask.item = item;
  });

  if (numEl) numEl.textContent = String(videos.length);
  try {
    renderGrid();
    refreshDownloadButtons();
  } catch (error) {
    grid.replaceChildren();
    const empty = document.createElement('div');
    empty.className = 'vi-empty';
    empty.textContent = '渲染视频列表时出错，请查看控制台。';
    grid.appendChild(empty);
  }
  loadSizes();
}

function requestCapturedResources() {
  try {
    document.dispatchEvent(new CustomEvent(GET_RESOURCES, { detail: JSON.stringify({}) }));
  } catch (_) {}
}


function applyCapturedResources(items) {
  if (!Array.isArray(items) || !items.length) return;
  if (!modal || modal.hidden) return;

  items.forEach((res) => {
    if (!res || !res.id) return;
    capturedResources.set(res.id, res);
    const keys = [res.matchUrl, res.url].filter((key) => typeof key === 'string' && key);
    keys.forEach((key) => {
      const prev = capturedByUrl.get(key);
      if (!prev || (Number(res.size) || 0) > (Number(prev.size) || 0)) capturedByUrl.set(key, res);
    });
  });

  currentItems.forEach((item) => {
    const src = item.src;
    if (!src) return;
    const res = capturedByUrl.get(src);
    if (!res || item.resourceId === res.id) return;
    item.resourceId = res.id;
    item.resourceType = res.type || '';
    item.resourceSize = Number(res.size) || 0;
    item.sizeText = formatSize(item.resourceSize);
    const card = shadow.querySelector('.vi-card[data-index="' + item.index + '"]');
    if (card) {
      const chip = card.querySelector('.vi-size');
      if (chip) chip.textContent = t('metaSize') + ' ' + item.sizeText;
    }
  });

  // 只为页面上真实存在的 video 补充资源信息，不再凭空生成嗅探卡片。
  // 之前这里会不断追加无对应元素的 blob/MSE，表现为“空白视频越来越多”。
}

function applyDownloadedSize(item, size) {
  if (!item || !Number.isFinite(size) || size <= 0) return;
  item.resourceSize = size;
  item.sizeText = formatSize(size);
  const card = shadow.querySelector('.vi-card[data-index="' + item.index + '"]');
  if (!card) return;
  const chip = card.querySelector('.vi-size');
  if (chip) chip.textContent = t('metaSize') + ' ' + item.sizeText;
}


function requestSize(url) {
  if (sizeCache.has(url)) return Promise.resolve(sizeCache.get(url));
  const id = 'vi-size-' + (++counters.size);
  return new Promise((resolve) => {
    let timer = 0;
    const finish = (size) => {
      clearTimeout(timer);
      document.removeEventListener(PROBE_SIZE_RESPONSE, onResponse, true);
      sizeCache.set(url, size);
      resolve(size);
    };
    const onResponse = (event) => {
      let data;
      try { data = JSON.parse(event.detail); } catch (_) { return; }
      if (data && data.id === id) finish(Number(data.size) || 0);
    };
    document.addEventListener(PROBE_SIZE_RESPONSE, onResponse, true);
    timer = setTimeout(() => finish(0), 12000);
    try {
      document.dispatchEvent(new CustomEvent(PROBE_SIZE, { detail: JSON.stringify({ id, url }) }));
    } catch (_) {
      finish(0);
    }
  });
}

function requestResumeState() {
  try {
    document.dispatchEvent(new CustomEvent(DL_RESUME_QUERY, {
      detail: JSON.stringify({ id: 'vi-resume-' + (++counters.resume), pageUrl: location.href })
    }));
  } catch (_) {}
}

function loadSizes() {
  currentItems.forEach((item) => {
    if (item.sizeText && item.sizeText !== '-') return;
    const url = item.src;
    if (!url || !/^https?:\/\//i.test(url)) return;
    requestSize(url).then((size) => {
      if (!size && item.sizeText && item.sizeText !== '-') return;
      item.sizeText = formatSize(size);
      const card = shadow.querySelector('.vi-card[data-index="' + item.index + '"]');
      if (!card) return;
      const chip = card.querySelector('.vi-size');
      if (chip) chip.textContent = t('metaSize') + ' ' + item.sizeText;
    });
  });
}


export { forwardManifest, blobToChunks, requestResumeState, runSearch, openNormalView, requestCapturedResources, requestSize, loadSizes, applyCapturedResources, applyDownloadedSize };
