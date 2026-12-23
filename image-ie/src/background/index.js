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

async function handle(message) {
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
    fd.append('parentId', message.parentId || 'root');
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
  if (!message || !['local:tree', 'local:createFolder', 'local:upload'].includes(message.type)) return false;
  handle(message)
    .then((result) => sendResponse(result))
    .catch((err) => sendResponse({ error: err?.message || String(err) }));
  return true;
});
