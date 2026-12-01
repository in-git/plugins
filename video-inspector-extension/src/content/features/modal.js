import { boxes, dialog, grid, head, modal, numEl, selectAll, tip } from '../ui/mount.js';
import { capturePollTimer, currentItems, downloadTasks, setCache, setCapturePollTimer, setCurrentItems, setPicked, sizeCache } from '../core/state.js';
import { openNormalView, requestCapturedResources, requestResumeState, runSearch } from './discovery.js';
import { cleanPageTitle, copyText, describe, formatDuration, formatSize, isOwnEvent, itemKey, videoSrc } from '../core/utils.js';
import { t } from '../core/i18n.js';
import { FEEDBACK_URL } from '../core/constants.js';
import { clearFinishedDownloads, pauseAllDownloads, retryFailedDownloads, startDownload, toggleQueuePanel } from './downloads.js';

let dragState = null;
let dragInitialized = false;
let lastClickPosition = null;

function rememberClickPosition(event) {
  if (isOwnEvent(event)) return;
  lastClickPosition = { x: event.clientX, y: event.clientY };
}

function positionDialogAt(point = lastClickPosition) {
  if (!dialog) return;
  const rect = dialog.getBoundingClientRect();
  const width = rect.width || 400;
  const height = rect.height || 650;
  const x = point ? Math.min(Math.max(point.x, 0), Math.max(0, window.innerWidth - width)) : Math.max(0, (window.innerWidth - width) / 2);
  const y = point ? Math.min(Math.max(point.y, 0), Math.max(0, window.innerHeight - height)) : Math.max(0, (window.innerHeight - height) / 2);
  dialog.style.transform = 'none';
  dialog.style.left = x + 'px';
  dialog.style.top = y + 'px';
}

function onDragStart(event) {
  if (!dialog || !head || event.button !== 0) return;
  if (event.target instanceof Element && event.target.closest('.vi-x')) return;
  const rect = dialog.getBoundingClientRect();
  dragState = {
    pointerId: event.pointerId,
    target: event.currentTarget,
    dx: event.clientX - rect.left,
    dy: event.clientY - rect.top
  };
  try { event.currentTarget.setPointerCapture(event.pointerId); } catch (_) {}
  event.preventDefault();
}

function onDragMove(event) {
  if (!dialog || !dragState || dragState.pointerId !== event.pointerId) return;
  const rect = dialog.getBoundingClientRect();
  const maxX = Math.max(0, window.innerWidth - rect.width);
  const maxY = Math.max(0, window.innerHeight - rect.height);
  const x = Math.min(Math.max(event.clientX - dragState.dx, 0), maxX);
  const y = Math.min(Math.max(event.clientY - dragState.dy, 0), maxY);
  dialog.style.transform = 'none';
  dialog.style.left = x + 'px';
  dialog.style.top = y + 'px';
}

function onDragEnd(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  try { dragState.target.releasePointerCapture(event.pointerId); } catch (_) {}
  dragState = null;
}

export function initDialogDrag() {
  if (dragInitialized) return;
  dragInitialized = true;
  document.addEventListener('pointerdown', rememberClickPosition, true);
  if (!head || head.dataset.viDragReady) return;
  head.dataset.viDragReady = '1';
  head.addEventListener('pointerdown', onDragStart);
  head.addEventListener('pointermove', onDragMove);
  head.addEventListener('pointerup', onDragEnd);
  head.addEventListener('pointercancel', onDragEnd);
}

function openModal(root) {
  if (!root || !root.isConnected) root = document.body || document.documentElement;
  setCache(new WeakMap());
  setPicked(root);
  modal.hidden = false;
  positionDialogAt();
  if (numEl) numEl.textContent = '0';
  if (selectAll) selectAll.checked = true;
  openNormalView(root);

  requestCapturedResources();
  requestResumeState();
  if (capturePollTimer) clearInterval(capturePollTimer);
  setCapturePollTimer(setInterval(requestCapturedResources, 5000));
}


function closeModal() {
  modal.hidden = true;
  if (capturePollTimer) clearInterval(capturePollTimer);
  grid.querySelectorAll('.vi-thumb, video').forEach((el) => {
    try { el.pause && el.pause(); } catch (_) {}
  });
  setCurrentItems([]);
  boxes.replaceChildren();
  tip.style.display = 'none';
}

function buildItem(item, index) {
  const video = item.el;
  const src = item.src || videoSrc(video);
  const size = item.resourceSize || sizeCache.get(src) || 0;
  return {
    index,
    el: video,
    ox: item.ox,
    oy: item.oy,
    label: item.label || (video ? describe(video) : '视频资源'),
    customTitle: '',
    selected: true,
    src,
    poster: video ? (video.poster || '') : (item.poster || ''),
    duration: video ? formatDuration(video.duration) : '-',
    resolution: video && video.videoWidth && video.videoHeight ? video.videoWidth + '×' + video.videoHeight : '-',
    sizeText: formatSize(size),
    paused: video ? video.paused : true,
    currentTime: video ? (video.currentTime || 0) : 0,
    isResource: !video,
    resourceId: item.resourceId || '',
    resourceType: item.resourceType || '',
    resourceSize: item.resourceSize || 0
  };
}

function renderGrid() {
  grid.replaceChildren();

  if (!currentItems.length) {
    const empty = document.createElement('div');
    empty.className = 'vi-empty';
    const title = document.createElement('strong');
    title.textContent = t('emptyTitle');
    const desc = document.createElement('div');
    desc.textContent = t('emptyDesc');
    empty.append(title, desc);
    grid.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  currentItems.forEach((item) => frag.appendChild(createCard(item)));
  grid.appendChild(frag);
}

function createCard(item) {
  const card = document.createElement('article');
  card.className = 'vi-card';
  card.setAttribute('data-index', String(item.index));
  const key = itemKey(item);
  const task = downloadTasks.get(key);

  const media = document.createElement('div');
  media.className = 'vi-media';
  const preview = createPreview(item);
  media.appendChild(preview);

  const index = document.createElement('span');
  index.className = 'vi-index';
  index.textContent = '#' + (item.index + 1);
  media.appendChild(index);

  const check = document.createElement('label');
  check.className = 'vi-card-check';
  const checkBox = document.createElement('input');
  checkBox.type = 'checkbox';
  checkBox.checked = !!item.selected;
  checkBox.addEventListener('change', () => {
    item.selected = checkBox.checked;
    const all = currentItems.length > 0 && currentItems.every((i) => i.selected);
    selectAll.checked = all;
  });
  check.appendChild(checkBox);
  media.appendChild(check);

  const body = document.createElement('div');
  body.className = 'vi-body';

  const info = document.createElement('div');
  info.className = 'vi-info';
  const infoTitle = document.createElement('div');
  infoTitle.className = 'vi-info-title';
  infoTitle.textContent = item.label || (item.isResource ? t('resourcePreview') : 'video');
  infoTitle.title = infoTitle.textContent;
  info.appendChild(infoTitle);

  const meta = document.createElement('div');
  meta.className = 'vi-meta';
  [
    t('metaResolution') + ' ' + item.resolution,
    t('metaSize') + ' ' + item.sizeText
  ].forEach((text, metaIndex) => {
    const chip = document.createElement('span');
    chip.className = 'vi-chip' + (metaIndex === 1 ? ' vi-size' : '');
    chip.textContent = text;
    meta.appendChild(chip);
  });
  if (item.discovered) {
    const sourceChip = document.createElement('span');
    sourceChip.className = 'vi-chip';
    sourceChip.textContent = '发现 · ' + (item.discoverySource || 'scan');
    meta.appendChild(sourceChip);
  }
  if (task && task.phase === 'done') {
    const doneChip = document.createElement('span');
    doneChip.className = 'vi-chip done';
    doneChip.textContent = '✓ ' + t('completed');
    meta.appendChild(doneChip);
  }
  info.appendChild(meta);
  body.appendChild(info);

  const titleRow = document.createElement('label');
  titleRow.className = 'vi-title-field';
  const titleLabel = document.createElement('span');
  titleLabel.className = 'vi-title-label';
  titleLabel.textContent = t('customTitle');
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'vi-title-input';
  titleInput.placeholder = t('customTitlePlaceholder');
  if (!item.customTitle) item.customTitle = cleanPageTitle();
  titleInput.value = item.customTitle;
  titleInput.setAttribute('data-index', String(item.index));
  titleInput.addEventListener('input', () => {
    item.customTitle = titleInput.value;
  });
  titleRow.append(titleLabel, titleInput);

  const actions = document.createElement('div');
  actions.className = 'vi-card-actions';
  const downloadBtn = makeButton(t('download'), 'download', item.index, 'primary vi-card-download');
  setButtonText(downloadBtn, t('download'));
  downloadBtn.setAttribute('data-tip', t('download'));
  downloadBtn.title = t('download');
  if (task && task.phase === 'downloading') {
    setButtonLoading(downloadBtn, true, t('downloading'));
    downloadBtn.setAttribute('data-tip', t('downloading'));
  } else if (task && task.phase === 'done') {
    setButtonText(downloadBtn, t('downloadDone'));
    downloadBtn.setAttribute('data-tip', t('downloadDone'));
    downloadBtn.title = t('downloadDone');
  } else if (task && (task.phase === 'failed' || task.phase === 'cancelled')) {
    setButtonText(downloadBtn, t('downloadFailed'));
    downloadBtn.setAttribute('data-tip', task.lastError || t('downloadFailed'));
    downloadBtn.title = task.lastError || t('downloadFailed');
  }
  actions.appendChild(downloadBtn);

  const row = document.createElement('div');
  row.className = 'vi-card-row';
  row.append(titleRow, actions);
  body.appendChild(row);

  card.append(media, body);
  return card;
}

function makeDownloadIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('vi-btn-icon');
  const arrow = document.createElementNS(ns, 'path');
  arrow.setAttribute('d', 'M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7');
  const tray = document.createElementNS(ns, 'path');
  tray.setAttribute('d', 'M3 11.5v1.25A1.25 1.25 0 0 0 4.25 14h7.5A1.25 1.25 0 0 0 13 12.75V11.5');
  svg.append(arrow, tray);
  return svg;
}

function setButtonText(button, text) {
  button.replaceChildren(makeDownloadIcon(), document.createTextNode(text));
}

function makeButton(text, action, index, extra) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vi-btn ' + (extra || '');
  button.textContent = text;
  button.setAttribute('data-action', action);
  button.setAttribute('data-index', String(index));
  return button;
}

function makePlaceholder(text) {
  const placeholder = document.createElement('div');
  placeholder.className = 'vi-ph';
  const icon = document.createElement('span');
  icon.className = 'vi-ph-icon';
  icon.textContent = '▶';
  const label = document.createElement('span');
  label.textContent = text;
  placeholder.append(icon, label);
  return placeholder;
}

function frameFromVideo(video) {
  try {
    if (!video || !video.videoWidth || !video.videoHeight || video.readyState < 2) return null;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 480 / video.videoWidth);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch (_) {
    return null;
  }
}

function createPreview(item) {
  const frame = frameFromVideo(item.el) || item.poster;
  if (frame) {
    const image = document.createElement('img');
    image.className = 'vi-thumb';
    image.src = frame;
    image.alt = item.label;
    return image;
  }
  const placeholder = makePlaceholder(item.isResource ? (t('resourcePreview') || item.label.slice(0, 20)) : t('previewUnavailable'));
  if (item.label && /音频|audio/i.test(item.label)) {
    const icon = placeholder.querySelector('.vi-ph-icon');
    if (icon) icon.textContent = '♫';
  }
  return placeholder;
}


function onShadowClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const actionEl = target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.getAttribute('data-action');
  const index = Number(actionEl.getAttribute('data-index'));

  if (action === 'close') closeModal();
  else if (action === 'feedback') window.open(FEEDBACK_URL, '_blank', 'noopener,noreferrer');
  else if (action === 'refresh' || action === 'search') runSearch();
  else if (action === 'download-all') {
    currentItems.filter((item) => item.selected).forEach((item) => startDownload(item));
  } else if (action === 'dl-pause') {
    pauseAllDownloads();
  } else if (action === 'dl-retry') {
    retryFailedDownloads();
  } else if (action === 'dl-clear') {
    clearFinishedDownloads();
  } else if (action === 'queue-toggle') {
    toggleQueuePanel();
  } else if (action === 'queue-close') {
    toggleQueuePanel(false);
  } else if (action === 'download') {
    const item = currentItems[index];
    if (item) startDownload(item);
  } else if (action === 'copy-all') {
    copyText(currentItems.filter((item) => item.selected).map((item) => item.src).filter(Boolean).join('\n'));
    flashButton(actionEl, t('copied'));
  } else if (action === 'copy') {
    const item = currentItems[index];
    if (item) copyText(item.src);
    flashButton(actionEl, t('copied'));
  }
}

function setButtonLoading(button, loading, loadingText) {
  if (!button || !button.isConnected) return;
  if (button.dataset.viOriginalHtml === undefined) button.dataset.viOriginalHtml = button.innerHTML;
  if (loading) {
    button.classList.add('vi-loading');
    button.disabled = true;
    button.replaceChildren();
    const spinner = document.createElement('span');
    spinner.className = 'vi-spinner';
    const label = document.createElement('span');
    label.textContent = loadingText || t('downloading');
    button.append(spinner, label);
  } else {
    button.classList.remove('vi-loading');
    button.disabled = false;
    const original = button.dataset.viOriginalHtml;
    delete button.dataset.viOriginalHtml;
    button.innerHTML = original !== undefined ? original : t('download');
  }
}

function flashButton(button, text) {
  const old = button.textContent;
  button.textContent = text;
  setTimeout(() => {
    if (button.isConnected) button.textContent = old;
  }, 1200);
}


export { openModal, closeModal, positionDialogAt, buildItem, renderGrid, createCard, makeButton, makePlaceholder, createPreview, onShadowClick, setButtonLoading, setButtonText, flashButton };
