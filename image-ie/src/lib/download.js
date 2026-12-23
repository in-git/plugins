const MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/bmp': 'bmp'
};

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function createZip(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
  let offset = 0;

  for (const { name, data, mime } of files) {
    const nameBuf = enc.encode(name);
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBuf.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBuf.length, true);
    local.set(nameBuf, 30);
    chunks.push(local, data);

    const cd = new Uint8Array(46 + nameBuf.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBuf.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBuf, 46);
    central.push(cd);

    offset += local.length + data.length;
  }

  const centralBuf = new Uint8Array(central.reduce((n, c) => n + c.length, 0));
  let pos = 0;
  for (const c of central) {
    centralBuf.set(c, pos);
    pos += c.length;
  }

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralBuf.length, true);
  ev.setUint32(16, offset, true);

  return new Blob([...chunks, centralBuf, eocd], { type: 'application/zip' });
}

function extFrom(item, mime) {
  const clean = (mime || '').split(';')[0].trim().toLowerCase();
  if (MIME_TO_EXT[clean]) return MIME_TO_EXT[clean];
  const m = /\/([^/?#]+)$/.exec(item.url || '');
  if (m) {
    const ext = m[1].split('.').pop()?.toLowerCase();
    if (ext && MIME_TO_EXT['image/' + ext]) return MIME_TO_EXT['image/' + ext];
  }
  return 'png';
}

function parseMeta(item) {
  const url = String(item?.url || '');
  const dataUrl = /^data:/i.test(url);
  let mime = '';
  let size = null;
  let name = '';
  if (dataUrl) {
    const m = /^data:([^;,]+)?([^,]*),([\s\S]*)$/i.exec(url);
    mime = m?.[1] || '';
    const body = m?.[3] || '';
    if (/;base64/i.test(m?.[2] || '')) {
      const clean = body.replace(/\s/g, '');
      size = Math.floor(clean.length * 3 / 4) - (clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0);
    } else {
      try { size = new TextEncoder().encode(decodeURIComponent(body)).length; } catch { size = body.length; }
    }
  } else {
    try {
      name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
    } catch (err) { /* 忽略 */ }
  }
  return { url, dataUrl, mime, size, name };
}

export function formatBytes(bytes) {
  if (bytes == null || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const infoCache = new Map();

export function getItemInfo(item) {
  const url = item?.url;
  if (!url) return Promise.resolve(null);
  if (infoCache.has(url)) return infoCache.get(url);
  const meta = parseMeta(item);
  const task = (async () => {
    let size = meta.size;
    let mime = meta.mime;
    let width = 0;
    let height = 0;
    try {
      const res = await fetch(url);
      if (res.ok) {
        const blob = await res.blob();
        size = blob.size;
        if (blob.type) mime = blob.type.split(';')[0].trim();
        if (typeof createImageBitmap === 'function') {
          try {
            const bmp = await createImageBitmap(blob);
            width = bmp.width;
            height = bmp.height;
            bmp.close();
          } catch (err) { /* 忽略 */ }
        }
      }
    } catch (err) { /* 忽略 */ }
    if (!width || !height) {
      const dim = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve({ width: 0, height: 0 });
        img.src = url;
      });
      width = dim.width;
      height = dim.height;
    }
    let hostname = '';
    try { hostname = new URL(url).hostname; } catch (err) { /* 忽略 */ }
    return {
      url,
      origin: meta.dataUrl || item.origin === 'local' ? '本地' : '浏览器',
      mime,
      size,
      width,
      height,
      name: meta.name || `image.${extFrom(item, mime)}`,
      hostname: meta.dataUrl ? '' : hostname,
      addedAt: item.addedAt,
      dataUrl: meta.dataUrl
    };
  })();
  infoCache.set(url, task);
  return task;
}

export async function saveAsItem(item) {
  const res = await fetch(item.url);
  if (!res.ok) throw new Error('读取失败');
  const blob = await res.blob();
  const mime = blob.type || parseMeta(item).mime || 'image/png';
  const baseName = (parseMeta(item).name || 'image').replace(/\.[^.]+$/, '');
  const filename = `${baseName}.${extFrom(item, mime)}`;
  const objectUrl = URL.createObjectURL(blob);
  try {
    if (chrome?.downloads?.download) {
      await chrome.downloads.download({ url: objectUrl, filename, saveAs: true });
      return;
    }
    saveBlob(blob, filename);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function downloadItems(items) {
  if (!items.length) return { failed: 0 };
  const entries = [];
  let failed = 0;

  for (let i = 0; i < items.length; i++) {
    try {
      const res = await fetch(items[i].url);
      if (!res.ok) throw new Error('fetch failed');
      const data = new Uint8Array(await res.arrayBuffer());
      const mime = (res.headers.get('content-type') || '').split(';')[0].trim() || 'image/png';
      const ext = extFrom(items[i], mime);
      entries.push({ name: `${String(i + 1).padStart(3, '0')}.${ext}`, data, mime });
    } catch (err) {
      failed += 1;
    }
  }

  if (!entries.length) return { failed };
  if (items.length === 1 && entries.length === 1) {
    saveBlob(new Blob([entries[0].data], { type: entries[0].mime }), `image.${entries[0].name.split('.').pop()}`);
  } else {
    saveBlob(createZip(entries), `已存图片-${items.length}张.zip`);
  }
  return { failed };
}
