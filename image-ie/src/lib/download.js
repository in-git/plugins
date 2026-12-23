const MIME_EXT = {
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
  if (MIME_EXT[clean]) return MIME_EXT[clean];
  const m = /\/([^/?#]+)$/.exec(item.url || '');
  if (m) {
    const ext = m[1].split('.').pop()?.toLowerCase();
    if (ext && MIME_EXT['image/' + ext]) return MIME_EXT['image/' + ext];
  }
  return 'png';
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
