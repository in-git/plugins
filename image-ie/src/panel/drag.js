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

const FULL_DATA_KEYS = [
  'data-full', 'data-full-image', 'data-fullsrc', 'data-original', 'data-original-src',
  'data-large', 'data-large-src', 'data-hd', 'data-hq', 'data-highres', 'data-raw',
  'data-zoom', 'data-big', 'data-image', 'data-img', 'data-href', 'data-url', 'data-src'
];

const RESIZE_PARAMS = [
  'w', 'h', 'width', 'height', 'size', 'thumb', 'thumbnail', 'crop', 'fit',
  'q', 'quality', 'fm', 'format', 's', 'sx', 'sy', 'auto', 'dpr'
];

function toAbsoluteUrl(url, base) {
  try { return new URL(url, base).href; } catch (err) { return ''; }
}

function parseSrcset(srcset, base) {
  if (!srcset) return [];
  return String(srcset).split(',')
    .map((part) => {
      const [url, descriptor] = part.trim().split(/\s+/);
      const w = /^(\d+)w$/.exec(descriptor || '');
      const d = /^([\d.]+)x$/.exec(descriptor || '');
      return { url: toAbsoluteUrl(url, base), weight: w ? Number(w[1]) : d ? Number(d[1]) * 1000 : 0 };
    })
    .filter((it) => it.url && /^https?:/i.test(it.url))
    .sort((a, b) => b.weight - a.weight)
    .map((it) => it.url);
}

function upgradeThumbnail(url) {
  const out = [];
  try {
    const u = new URL(url);
    const stripped = u.pathname.replace(/[-_](?:\d{2,5}x\d{2,5}|\d{2,5})(?=\.[a-z0-9]{2,5}$)/i, '');
    if (stripped !== u.pathname) {
      const next = new URL(url);
      next.pathname = stripped;
      out.push(next.href);
    }
    const segments = [
      [/\/thumbs?\//i, '/full/'],
      [/\/thumbnails?\//i, '/original/'],
      [/\/small\//i, '/large/'],
      [/\/medium\//i, '/large/'],
      [/\/preview\//i, '/original/']
    ];
    for (const [re, replacement] of segments) {
      if (re.test(u.pathname)) {
        const next = new URL(url);
        next.pathname = u.pathname.replace(re, replacement);
        out.push(next.href);
      }
    }
    for (const param of RESIZE_PARAMS) {
      if (u.searchParams.has(param)) u.searchParams.delete(param);
    }
    if (u.href !== url) out.push(u.href);
  } catch (err) { /* 忽略 */ }
  return out;
}

// 通用原图候选：DOM 大图属性、srcset、通用缩略图 URL 升级、页面元数据
export function collectOriginalCandidates(img, doc = document) {
  if (!img || img.nodeType !== 1) return [];
  const base = doc.baseURI || location.href;
  const groups = [[], [], [], [], []];
  const add = (group, url) => {
    try {
      const abs = toAbsoluteUrl(url, base);
      if (abs && /^(https?:|data:image|blob:)/i.test(abs) && !groups[group].includes(abs)) {
        groups[group].push(abs);
      }
    } catch (err) { /* 忽略 */ }
  };
  const readAttrs = (el) => {
    if (!el || el.nodeType !== 1) return;
    for (const key of FULL_DATA_KEYS) {
      const value = el.getAttribute?.(key);
      if (!value) continue;
      const trimmed = value.trim();
      if (/^(?:[^\s]+\s+\d+[wx]\s*,?)+$/.test(trimmed)) {
        for (const u of parseSrcset(trimmed, base)) add(1, u);
      } else {
        add(/full|original|hd|hq|highres|raw|zoom|big|large/i.test(key) ? 0 : 1, trimmed);
      }
    }
  };

  readAttrs(img);
  for (const u of parseSrcset(img.getAttribute('srcset'), base)) add(1, u);
  const picture = img.closest?.('picture');
  for (const source of picture?.querySelectorAll?.('source[srcset]') || []) {
    for (const u of parseSrcset(source.getAttribute('srcset'), base)) add(1, u);
  }
  const direct = [img.currentSrc, img.src].filter(Boolean);
  for (const url of direct) add(3, url);
  for (const url of [...groups[0], ...groups[1], ...groups[3]]) {
    for (const up of upgradeThumbnail(url)) add(2, up);
  }

  let node = img.parentElement;
  for (let depth = 0; node && depth < 6; depth++, node = node.parentElement) {
    readAttrs(node);
    const href = node.getAttribute?.('href');
    if (href && /\.(?:png|jpe?g|gif|webp|avif|bmp)(?:\?|#|$)/i.test(href)) add(3, href);
  }

  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]', 'link[rel="image_src"]']) {
    const el = doc.querySelector?.(selector);
    const url = el?.getAttribute?.('content') || el?.getAttribute?.('href');
    if (url) add(4, url);
  }

  return [...new Set([...groups[0], ...groups[1], ...groups[2], ...groups[3], ...groups[4]])];
}

const VIDEO_EXT = /\.(mp4|webm|m4v|mov|mkv|ogv|ogg|avi)(?:\?|#|$)/i;

function isVideoUrl(url, base) {
  if (!url) return false;
  const abs = toAbsoluteUrl(url, base);
  return /^https?:/i.test(abs) && VIDEO_EXT.test(abs);
}

function videoFromElement(el, base) {
  const candidates = [
    el.currentSrc,
    el.getAttribute?.('src'),
    ...Array.from(el.querySelectorAll?.('source[src]') || []).map((s) => s.getAttribute('src'))
  ];
  const found = candidates.find((url) => isVideoUrl(url, base));
  return found ? toAbsoluteUrl(found, base) : '';
}

// 识别拖拽的封面是否对应可下载视频
export function findVideoUrl(img, doc = document, dt = null) {
  const base = doc.baseURI || location.href;
  try {
    if (Array.from(dt?.types || []).some((type) => /^video\//i.test(type))) {
      const html = dt.getData?.('text/html') || '';
      const match = /<video[^>]+src=["']([^"']+)["']/i.exec(html)
        || /["'](https?:\/\/[^"']+\.(?:mp4|webm|m4v|mov|mkv|ogv|ogg|avi))[^"']*["']/i.exec(html);
      if (match) return toAbsoluteUrl(match[1], base);
      const uri = (dt.getData?.('text/uri-list') || dt.getData?.('text/plain') || '').trim();
      if (isVideoUrl(uri, base)) return toAbsoluteUrl(uri, base);
    }
  } catch (err) { /* 忽略 */ }

  let node = img;
  for (let depth = 0; node && depth < 6; depth++, node = node.parentElement) {
    for (const attr of ['data-video-url', 'data-video-src', 'data-video', 'data-media-url', 'data-url', 'data-href', 'href']) {
      const value = node.getAttribute?.(attr);
      if (value && isVideoUrl(value.trim(), base)) return toAbsoluteUrl(value.trim(), base);
    }
    if (node.tagName === 'VIDEO') {
      const url = videoFromElement(node, base);
      if (url) return url;
    }
    const video = node.querySelector?.('video');
    if (video) {
      const url = videoFromElement(video, base);
      if (url) return url;
    }
  }
  return '';
}

// 同步读取 DataTransfer，避免事件结束后数据失效
export function collectDroppedImages(dt, extraUrls = []) {
  if (!dt) return Promise.resolve([]);
  const urls = [...new Set([...extraUrls, ...extractImageUrls(dt)])]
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
  if (!blobs.length && !files.length) return Promise.resolve(remote);
  return Promise.all([
    ...blobs.map(readBlobUrl),
    ...files.map(readImageFile)
  ]).then((list) => [...remote, ...list.filter(Boolean)]);
}
