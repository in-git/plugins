const BASE = 'http://localhost:51837';
const HEADERS = { 'X-Access-Mode': 'local' };

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: { ...HEADERS, ...(options.headers || {}) }
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch (err) { /* 纯文本错误 */ }
  if (!res.ok) throw new Error((body && body.message) || text || `HTTP ${res.status}`);
  return body ? body.data : null;
}

function fromBase64(base64) {
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const size = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += size) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + size));
  }
  return btoa(binary);
}

const REFERER_RULE_ID = 1;
let refererRuleKey = '';

function getReferer(message, sender) {
  const from = message.referer || sender?.tab?.url || sender?.url || '';
  try {
    const u = new URL(from);
    if (/^https?:/i.test(u.protocol)) return u.origin + '/';
  } catch (err) { /* 忽略 */ }
  return '';
}

async function ensureRefererRule(referer, url) {
  if (!referer || !chrome?.declarativeNetRequest?.updateDynamicRules) return;
  let host = '';
  try { host = new URL(url).hostname; } catch (err) { return; }
  if (!host) return;
  const key = `${referer}|${host}`;
  if (refererRuleKey === key) return;
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [REFERER_RULE_ID],
      addRules: [{
        id: REFERER_RULE_ID,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{ header: 'Referer', operation: 'set', value: referer }]
        },
        condition: {
          requestDomains: [host],
          resourceTypes: ['xmlhttprequest', 'image', 'media', 'other']
        }
      }]
    });
    refererRuleKey = key;
  } catch (err) { /* 规则不可用时仍尝试直接请求 */ }
}

async function fetchImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  if (!/^image\//i.test(blob.type || '')) throw new Error('不是图片');
  const type = blob.type || 'image/png';
  let name = '';
  try { name = decodeURIComponent(new URL(url).pathname.split('/').pop() || ''); } catch (err) { /* 忽略 */ }
  const ext = (type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
  if (!name || !/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name || 'image'}.${ext}`;
  return { name, type, base64: toBase64(await blob.arrayBuffer()) };
}

async function fetchVideo(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  let name = '';
  try { name = decodeURIComponent(new URL(url).pathname.split('/').pop() || ''); } catch (err) { /* 忽略 */ }
  const isVideo = /^video\//i.test(blob.type || '') || /\.(mp4|webm|m4v|mov|mkv|ogv|ogg|avi)(?:\?|#|$)/i.test(name);
  if (!isVideo) throw new Error('不是视频');
  const type = blob.type || 'video/mp4';
  const ext = (type.split('/')[1] || 'mp4').replace('quicktime', 'mov').replace('x-matroska', 'mkv');
  if (!name || !/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name || 'video'}.${ext}`;
  return { name, type, base64: toBase64(await blob.arrayBuffer()) };
}

async function probeImage(url) {
  let res = await fetch(url, { method: 'HEAD' });
  let type = res.headers.get('content-type') || '';
  if (!res.ok || !/^image\//i.test(type)) {
    res = await fetch(url, { headers: { Range: 'bytes=0-2047' } });
    type = res.headers.get('content-type') || '';
  }
  const size = Number(res.headers.get('content-length') || 0) || 0;
  return { ok: res.ok && /^image\//i.test(type), type, size, url: res.url || url };
}

async function handle(message, sender) {
  const referer = getReferer(message, sender);
  if (message.type === 'video:fetch' || message.type === 'image:probe' || message.type === 'image:fetch') {
    await ensureRefererRule(referer, message.url);
    if (message.type === 'video:fetch') return { data: await fetchVideo(message.url) };
    if (message.type === 'image:probe') return { data: await probeImage(message.url) };
    return { data: await fetchImage(message.url) };
  }
  if (message.type === 'local:tree') {
    return { data: await request('/api/v1/files/tree') };
  }
  if (message.type === 'local:createFolder') {
    return { data: await request('/api/v1/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: message.name, parentId: message.parentId || 'root' })
    }) };
  }
  if (message.type === 'local:upload') {
    const fd = new FormData();
    if (message.category) fd.append('category', message.category);
    if (message.parentId && message.category !== 'uncategorized') fd.append('parentId', message.parentId);
    if (message.sourceUrl) fd.append('sourceUrl', message.sourceUrl);
    for (const item of message.files || []) {
      const blob = new Blob([fromBase64(item.base64)], { type: item.type || 'application/octet-stream' });
      fd.append('files', blob, item.name);
    }
    return { data: await request('/api/v1/files/upload', { method: 'POST', body: fd }) };
  }
  throw new Error('未知请求');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !['video:fetch', 'image:probe', 'image:fetch', 'local:tree', 'local:createFolder', 'local:upload'].includes(message.type)) return false;
  handle(message, sender)
    .then((result) => sendResponse(result))
    .catch((err) => sendResponse({ error: err?.message || String(err) }));
  return true;
});
