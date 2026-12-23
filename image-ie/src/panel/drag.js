export function isDraggableImage(target) {
  const el = target && target.nodeType === 1 ? target : null;
  if (!el) return false;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'img' || tag === 'picture' || tag === 'image') return true;
  if (tag === 'a' && typeof el.querySelector === 'function') return !!el.querySelector('img, picture');
  return false;
}

export function extractImageUrls(dt) {
  const urls = [];
  try {
    const html = dt.getData('text/html') || '';
    const re = /<img\b[^>]*>/gi;
    const attr = (name, source) => {
      const m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(["\'])([\\s\\S]*?)\\1', 'i').exec(source);
      return m ? m[2].replace(/&amp;/g, '&') : '';
    };
    let tag;
    while ((tag = re.exec(html)) !== null && urls.length < 20) {
      const source = tag[0];
      const lazy = attr('data-src', source) || attr('data-original', source);
      const src = attr('src', source);
      const srcset = attr('srcset', source);
      let chosen = lazy || src;
      if (!chosen && srcset) {
        const parts = srcset.split(',').map((v) => v.trim()).filter(Boolean);
        if (parts.length) chosen = parts[parts.length - 1].split(/\s+/)[0];
      }
      if (chosen) urls.push(chosen);
    }
  } catch (err) { /* 忽略 */ }

  if (!urls.length) {
    try {
      const uri = dt.getData('text/uri-list') || '';
      urls.push(...uri.split(/\r?\n/).map((v) => v.trim()).filter((v) => v && v.charAt(0) !== '#'));
    } catch (err) { /* 忽略 */ }
  }

  if (!urls.length) {
    const plain = (dt.getData('text/plain') || '').trim();
    if (/^(https?:|data:image|blob:)/i.test(plain)
      || /\.(png|jpe?g|gif|webp|svg|avif|bmp)(\?|#|$)/i.test(plain)) {
      urls.push(plain);
    }
  }
  return urls;
}

export function isImageFile(file) {
  if (!file) return false;
  if (/^image\//i.test(file.type || '')) return true;
  return /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(file.name || '');
}

export function hasImageFiles(dt) {
  const types = Array.from((dt && dt.types) || []);
  if (!types.includes('Files')) return false;
  const items = Array.from((dt && dt.items) || []).filter((it) => it.kind === 'file');
  if (!items.length) return true;
  return items.some((it) => !it.type || it.type.startsWith('image/'));
}

function compress(dataUrl) {
  return new Promise((resolve) => {
    if (dataUrl.length <= 250000) return resolve(dataUrl);
    const img = new Image();
    img.onload = () => {
      const max = 1600;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL('image/webp', 0.85));
      } catch (err) {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function readImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return resolve(null);
      if (file.type === 'image/svg+xml' || /^data:image\/svg/i.test(raw)) {
        return resolve({ origin: 'local', url: raw });
      }
      compress(raw).then((url) => resolve({ origin: 'local', url }));
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function readBlobUrl(url) {
  return fetch(url)
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => (blob ? readImageFile(blob) : null))
    .catch(() => null);
}

// 同步读取 DataTransfer，避免事件结束后数据失效
export function collectDroppedImages(dt) {
  if (!dt) return Promise.resolve([]);
  const urls = extractImageUrls(dt)
    .map((url) => {
      try {
        return new URL(url, location.href).href;
      } catch (err) {
        return '';
      }
    })
    .filter((url) => /^(https?:|data:image|blob:)/i.test(url));
  const blobs = urls.filter((url) => /^blob:/i.test(url));
  const remote = urls.filter((url) => !/^blob:/i.test(url)).map((url) => ({ origin: 'browser', url }));
  const files = urls.length ? [] : Array.from(dt.files || []).filter(isImageFile).slice(0, 20);
  console.log('[image-ie] collectDroppedImages', {
    types: Array.from(dt.types || []),
    urls: urls.length,
    blobs: blobs.length,
    remote: remote.length,
    files: files.length
  });
  if (!blobs.length && !files.length) return Promise.resolve(remote);
  return Promise.all([
    ...blobs.map(readBlobUrl),
    ...files.map(readImageFile)
  ]).then((list) => [...remote, ...list.filter(Boolean)]);
}
