(function () {
  const VERSION = '1.0.71';

  // 纯逻辑层：扫描、布局、下载、状态管理。
  // DOM 渲染完全交给 React（src/ui.jsx → ui.js）。
  const inFrame = window.top !== window;
  const prev = window.__IMG_INSPECTOR_SESSION__;
  if (prev && prev.version === VERSION) {
    // 同版本重复注入：直接忽略。打开面板统一交给 bootstrap.js，
    // 否则 iframe 的 all_frames 注入会在页面加载时误弹面板。
    return;
  }
  if (prev && typeof prev.dispose === 'function') {
    try { prev.dispose(); } catch (e) { /* 忽略 */ }
  }
  document.querySelectorAll('#__img_inspector_host__').forEach((n) => n.remove());

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const UI = () => globalThis.__IMG_INSPECTOR_UI__;
  // 插件自身的资源地址（图标等），扫描时一律排除
  const SELF_URL = (() => {
    try { return chrome.runtime.getURL(''); } catch (e) { return ''; }
  })();

  // 记录页面内最后一次左键点击的位置，面板从该位置弹出（面板自身的点击不算）
  const lastClick = { x: 0, y: 0, ready: false, drag: false };
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target && e.target.id === '__img_inspector_host__') return;
    lastClick.x = e.clientX;
    lastClick.y = e.clientY;
    lastClick.ready = true;
    lastClick.drag = false;
  }, true);

  // ==================== 扫描 ====================

  function abs(u, base) {
    if (!u) return '';
    u = String(u).trim();
    if (/^(data|blob|chrome-extension):/i.test(u)) return u;
    if (/^\/\//.test(u)) u = location.protocol + u;
    try { return new URL(u, base || location.href).href; } catch (e) { return u; }
  }

  function srcsetCandidates(s) {
    if (!s) return [];
    return s.split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
  }

  // 图片候选地址：页面扫描与 Alt + 左键共用，避免两处规则不一致
  function imgCandidates(el) {
    const tag = String(el.tagName || '').toLowerCase();
    if (tag === 'img') {
      const ss = srcsetCandidates(el.getAttribute('srcset'));
      return [
        el.currentSrc, el.src, ss.length ? ss[ss.length - 1] : '',
        el.getAttribute('data-src'), el.getAttribute('data-original'),
        el.getAttribute('data-lazy-src'), el.getAttribute('data-echo'),
        el.getAttribute('data-url'), el.getAttribute('data-image'),
        el.getAttribute('data-full'), el.getAttribute('data-large'),
        el.getAttribute('data-href')
      ].filter(Boolean);
    }
    if (tag === 'source') return srcsetCandidates(el.getAttribute('srcset'));
    return [];
  }

  function bgUrls(el, view) {
    let bg = '';
    try { bg = view.getComputedStyle(el).backgroundImage || ''; } catch (e) { return []; }
    const re = /url\(\s*(?:'([^']*)'|"([^"]*)"|([^)]*))\s*\)/g;
    const out = [];
    let m;
    while ((m = re.exec(bg)) !== null) {
      const u = m[1] || m[2] || m[3];
      if (u) out.push(u.trim());
    }
    return out;
  }

  function scanDoc(doc) {
    const view = doc.defaultView;
    const base = doc.baseURI || (doc.location && doc.location.href) || location.href;
    const results = [];
    const seen = Object.create(null);

    function add(u, source, width, height) {
      if (!u) return;
      const full = abs(u, base);
      if (!full || seen[full]) return;
      if (SELF_URL && full.indexOf(SELF_URL) === 0) return;
      if (/^data:/i.test(full) && full.length < 100) return;
      seen[full] = 1;
      results.push({ url: full, source: source || 'img', width: width || 0, height: height || 0 });
    }

    const elements = [];
    function walk(root) {
      let all;
      try { all = root.querySelectorAll('*'); } catch (e) { return; }
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        // 跳过插件自身面板的宿主及其 Shadow DOM，避免扫到自己的图标
        if (el.id === '__img_inspector_host__') continue;
        elements.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    }
    walk(doc.documentElement || doc);

    for (const el of elements) {
      const tag = String(el.tagName || '').toLowerCase();
      if (tag === 'img') {
        const candidates = imgCandidates(el);
        if (candidates.length) add(candidates[0], 'img', el.naturalWidth, el.naturalHeight);
      } else if (tag === 'source') {
        imgCandidates(el).forEach((u) => add(u, 'picture'));
      } else if (tag === 'link') {
        const rel = (el.getAttribute('rel') || '').toLowerCase();
        const as = (el.getAttribute('as') || '').toLowerCase();
        if (rel === 'icon' || rel === 'apple-touch-icon' || rel === 'apple-touch-icon-precomposed' ||
            rel === 'image_src' || (rel === 'preload' && as === 'image')) add(el.href, 'link');
      } else if (tag === 'meta') {
        const key = (el.getAttribute('property') || el.getAttribute('name') || '').toLowerCase();
        if (key === 'og:image' || key === 'og:image:url' || key === 'og:image:secure_url' ||
            key === 'twitter:image' || key === 'twitter:image:src' ||
            key === 'thumbnail' || key === 'msapplication-tileimage') add(el.content, 'meta');
      } else if (tag === 'image') {
        add(el.getAttribute('href') || el.getAttribute('xlink:href'), 'svg');
      } else if (tag === 'input' && el.type === 'image') {
        add(el.src, 'input');
      }

      bgUrls(el, view).forEach((u) => add(u, 'background'));
      const style = el.getAttribute('style') || '';
      if (/background-image/i.test(style)) {
        const probe = doc.createElement('div');
        probe.style.cssText = style;
        bgUrls(probe, view).forEach((u) => add(u, 'background'));
      }
    }
    return { images: results, title: doc.title || '', url: base };
  }

  function scanAll() {
    const main = scanDoc(document);
    const merged = [];
    const seen = Object.create(null);
    function push(data) {
      (data.images || []).forEach((img) => {
        if (!img.url || seen[img.url]) return;
        seen[img.url] = 1;
        merged.push(img);
      });
    }
    push(main);
    try {
      document.querySelectorAll('iframe,frame').forEach((frame) => {
        let doc = null;
        try { doc = frame.contentDocument; } catch (e) { /* 跨域 */ }
        if (doc && doc.documentElement) push(scanDoc(doc));
      });
    } catch (e) { /* 忽略 */ }
    return { images: merged, title: main.title, url: main.url };
  }

  // ==================== 状态（useSyncExternalStore） ====================

  let images = [];

  let layout = [];
  let visible = [];
  let canvasHeight = 0;
  let currentUrl = '';
  let site = '';
  let title = '';
  let status = '准备就绪';
  let statusKind = '';
  // 上次选择的本地相册目录 { id, name }
  let localTarget = null;
  function dataUrlToBlob(dataUrl) {
    const comma = dataUrl.indexOf(',');
    if (comma < 0) throw new Error('裁剪数据无效');
    const mime = (/^data:([^;]+)/.exec(dataUrl.slice(0, comma)) || [])[1] || 'image/png';
    const binary = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function saveDataUrl(dataUrl, filename) {
    const href = URL.createObjectURL(dataUrlToBlob(dataUrl));
    const link = document.createElement('a');
    link.href = href;
    link.download = filename || 'crop.png';
    link.style.display = 'none';
    (document.body || document.documentElement).appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    return { ok: 1 };
  }

  let scrollTop = 0;
  let viewport = 600;
  let canvasWidth = 0;
  let busy = false;
  const selected = new Set();
  const listeners = new Set();
  let snapshot = null;

  function buildSnapshot() {
    const chosen = images.reduce((n, img) => n + (selected.has(img.url) ? 1 : 0), 0);
    return {
      site, title, currentUrl,
      total: images.length,
      matched: images.length,
      selectedCount: chosen,
      allSelected: images.length > 0 && chosen === images.length,
      status, statusKind,
      localTarget,
      layout, visible, canvasHeight,
      selected
    };
  }

  function notify() {
    snapshot = buildSnapshot();
    listeners.forEach((fn) => {
      try { fn(); } catch (e) { console.error('[图片探查器] 订阅回调失败', e); }
    });
  }

  function setStatus(text, kind) {
    status = text || '';
    statusKind = kind || '';
    notify();
  }

  // ==================== 布局（瀑布流 + 虚拟渲染） ====================

  const GAP = 16;
  const CARD_MIN = 150;
  const BUFFER = 700;
  const PAD = 10;

  function ratioOf(img, i) {
    if (img.width && img.height) return clamp(img.width / img.height, 0.3, 3.5);
    const seq = [0.78, 1, 1.28, 0.9, 1.45, 0.82, 1.12];
    return seq[i % seq.length];
  }

  function updateVisible() {
    const from = scrollTop - BUFFER;
    const to = scrollTop + viewport + BUFFER;
    const next = [];
    for (let i = 0; i < layout.length; i++) {
      const item = layout[i];
      if (item.top + item.height >= from && item.top <= to) next.push(i);
    }
    const changed = next.length !== visible.length || next.some((v, i) => v !== visible[i]);
    if (changed) { visible = next; return true; }
    return false;
  }

  // 始终用面板实测宽度排版；重扫等重算布局时必须沿用上次测量值，
  // 否则会退回默认宽度、卡片全挤在左侧。还没测到宽度时按面板尺寸估算。
  function fallbackWidth() {
    return Math.min(window.innerWidth * 0.7, 1600) - 72;
  }

  function computeLayout(width) {
    const canvas = Math.max(240, Math.round(width || canvasWidth || fallbackWidth()));
    const cols = clamp(Math.floor((canvas + GAP) / (CARD_MIN + GAP)), 2, 8);
    const colWidth = Math.floor((canvas - GAP * (cols - 1)) / cols);
    const innerWidth = colWidth - PAD * 2;
    const heights = new Array(cols).fill(0);

    layout = images.map((img, i) => {
      const imgH = Math.round(innerWidth / ratioOf(img, i));
      const h = PAD + imgH + PAD;
      let c = 0;
      for (let k = 1; k < cols; k++) if (heights[k] < heights[c]) c = k;
      const item = { img, index: i, left: c * (colWidth + GAP), top: heights[c], width: colWidth, imgH, height: h };
      heights[c] += h + GAP;
      return item;
    });
    canvasHeight = images.length ? Math.max(0, Math.max.apply(null, heights) - GAP) : 0;
    // 列表变化后内容变短时，把视口钳回有效范围，避免停在一片空白里
    scrollTop = clamp(scrollTop, 0, Math.max(0, canvasHeight - viewport));
    visible = [];
    updateVisible();
    notify();
  }

  // 列表变化后重新排版并刷新面板
  function refreshList() {
    const urls = new Set(images.map((img) => img.url));
    Array.from(selected).forEach((u) => { if (!urls.has(u)) selected.delete(u); });
    computeLayout();
  }

  // 清空已勾选的图片：下载完成后、关闭面板时调用
  function clearSelection() {
    if (!selected.size) return;
    selected.clear();
    notify();
  }

  // ==================== 扫描 / 尺寸探测 ====================

  function probeOne(url) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      try {
        const probe = new Image();
        probe.onload = () => finish(probe.naturalWidth && probe.naturalHeight
          ? { w: probe.naturalWidth, h: probe.naturalHeight } : null);
        probe.onerror = () => finish(null);
        probe.src = url;
        setTimeout(() => finish(null), 3000);
      } catch (e) { finish(null); }
    });
  }

  async function probeMissingSizes(list) {
    const unknown = list.filter((img) => !(img.width && img.height));
    if (!unknown.length) return;
    let changed = false;
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(6, unknown.length) }, async () => {
      while (next < unknown.length) {
        const img = unknown[next++];
        const size = await probeOne(img.url);
        if (size) { img.width = size.w; img.height = size.h; changed = true; }
      }
    }));
    if (changed && UI() && UI().isOpen()) refreshList();
  }

  // ==================== 文件大小 ====================

  const byteCache = Object.create(null);

  function dataUrlByteLength(u) {
    const comma = u.indexOf(',');
    if (comma < 0) return 0;
    const body = u.slice(comma + 1);
    const pad = (body.match(/=+$/) || [''])[0].length;
    return Math.max(0, Math.round(body.length * 3 / 4) - pad);
  }

  // 优先用资源计时里已有的字节数，避免额外请求
  function attachTimingBytes(list) {
    let entries = [];
    try { entries = performance.getEntriesByType('resource') || []; } catch (e) { /* 忽略 */ }
    const map = Object.create(null);
    entries.forEach((e) => {
      const bytes = e.encodedBodySize || e.transferSize || e.decodedBodySize || 0;
      if (bytes > 0 && e.name) map[e.name] = bytes;
    });
    list.forEach((img) => {
      if (img.bytes) return;
      if (/^data:/i.test(img.url)) { img.bytes = dataUrlByteLength(img.url); return; }
      if (map[img.url]) img.bytes = map[img.url];
    });
  }

  // 资源计时拿不到的，用后台 HEAD 取 Content-Length 补齐
  async function probeByteOne(url) {
    if (byteCache[url]) return byteCache[url];
    try {
      const res = await chrome.runtime.sendMessage({ type: 'IMAGE_SIZE', url });
      const bytes = res && Number(res.bytes) > 0 ? Math.round(Number(res.bytes)) : 0;
      if (bytes) byteCache[url] = bytes;
      return bytes;
    } catch (e) { return 0; }
  }

  async function probeMissingBytes(list) {
    const missing = list.filter((img) => !img.bytes).slice(0, 150);
    if (!missing.length) return;
    let changed = false;
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, missing.length) }, async () => {
      while (next < missing.length) {
        const img = missing[next++];
        const bytes = await probeByteOne(img.url);
        if (bytes) { img.bytes = bytes; changed = true; }
      }
    }));
    if (changed && UI() && UI().isOpen()) notify();
  }

  function rescan() {
    let data;
    try { data = scanAll(); }
    catch (err) { setStatus('扫描出错：' + (err && err.message ? err.message : err), 'error'); return; }
    images = (data.images || []).map((img, i) => { img.order = i; return img; });
    currentUrl = data.url || '';
    title = ((data.title || '') + '\n' + currentUrl).trim();
    site = '';
    try { site = new URL(currentUrl).hostname; } catch (e) { /* 忽略 */ }
    refreshList();
    attachTimingBytes(images);
    probeMissingSizes(images).catch((err) => console.warn('[图片探查器] 尺寸探测失败', err));
    probeMissingBytes(images).catch((err) => console.warn('[图片探查器] 大小探测失败', err));
    if (images.length) setStatus('扫描到 ' + images.length + ' 张图', 'success');
    else setStatus('没有扫描到图片，可滚动页面后重试', 'error');
  }

  async function loadMore() {
    if (busy) return;
    busy = true;
    const html = document.documentElement;
    const startY = window.scrollY;
    const prevOverflow = html.style.overflow;
    let error = '';
    try {
      html.style.overflow = 'auto';
      const maxScroll = () => Math.max(0, document.body.scrollHeight - window.innerHeight);
      let before = -1;
      for (let step = 0; step < 30; step++) {
        const y = window.scrollY;
        setStatus('正在滚动网页触发懒加载… ' + (step + 1) + '/30');
        window.scrollTo(0, Math.min(maxScroll(), y + Math.round(window.innerHeight * 0.9)));
        await new Promise((r) => setTimeout(r, 200));
        if (window.scrollY >= maxScroll() - 2 && window.scrollY === before) break;
        before = window.scrollY;
      }
    } catch (err) {
      error = (err && err.message) ? err.message : String(err);
    } finally {
      html.style.overflow = prevOverflow;
      window.scrollTo(0, startY);
      rescan();
      if (error) setStatus('滚动触发失败，已按现有内容重扫：' + error, 'error');
      busy = false;
    }
  }

  // ==================== 下载 ====================

  // ==================== 打包 ====================
  // 后台 Service Worker 不支持 URL.createObjectURL，
  // 因此 ZIP 在页面里用 zip.js 构建，再用临时 <a download> 触发保存。

  const ZIP_EXT = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif',
    'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/bmp': 'bmp',
    'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'image/avif': 'avif'
  };

  function fileExt(url, mime) {
    try {
      const m = new URL(url).pathname.match(/\.(jpe?g|png|gif|webp|svg|bmp|ico|avif)$/i);
      if (m) return m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
    } catch (e) { /* data URL */ }
    return ZIP_EXT[(mime || '').split(';')[0].trim()] || 'bin';
  }

  function zipEntryName(img, index, mime) {
    let host = 'image';
    try { host = new URL(img.url).hostname || 'image'; } catch (e) { /* data URL */ }
    const dim = img.width && img.height ? '-' + img.width + 'x' + img.height : '';
    const safe = String(host).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 60) || 'image';
    return String(index + 1).padStart(3, '0') + '-' + safe + dim + '.' + fileExt(img.url, mime);
  }

  function dataUrlBytes(dataUrl) {
    const at = dataUrl.indexOf(',');
    const meta = dataUrl.slice(0, at);
    const body = dataUrl.slice(at + 1);
    if (!/;base64/i.test(meta)) return new TextEncoder().encode(decodeURIComponent(body));
    const bin = atob(body);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function zipStamp() {
    return new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  }

  async function fetchImageBytes(url) {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'FETCH_IMAGE_BYTES', url });
      return res && res.dataUrl ? res : null;
    } catch (e) { return null; }
  }

  async function buildZip(list) {
    const Zip = globalThis.ZipWriter;
    if (typeof Zip !== 'function') return null;
    const zip = new Zip();
    const used = Object.create(null);
    const total = list.length;
    const BATCH = 5;
    let ok = 0;
    let fail = 0;
    for (let start = 0; start < total; start += BATCH) {
      const batch = list.slice(start, start + BATCH);
      setStatus('正在打包 ' + Math.min(start + BATCH, total) + '/' + total + ' 张…');
      const results = await Promise.all(batch.map((img) => /^data:/i.test(img.url)
        ? Promise.resolve({ dataUrl: img.url, type: ((img.url.match(/^data:([^;,]+)/i) || [])[1] || '') })
        : fetchImageBytes(img.url)));
      for (let i = 0; i < batch.length; i++) {
        const res = results[i];
        if (!res) { fail++; continue; }
        let bytes;
        try { bytes = dataUrlBytes(res.dataUrl); } catch (e) { bytes = null; }
        if (!bytes || !bytes.length) { fail++; continue; }
        let name = zipEntryName(batch[i], start + i, res.type);
        if (used[name]) name = (start + i + 1) + '-' + name;
        used[name] = 1;
        zip.addFile(name, bytes);
        ok++;
      }
    }
    return { zip, ok, fail };
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    (document.body || document.documentElement).appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function requestDownload(list, zip) {
    if (busy) { setStatus('已有任务进行中，请稍候'); return { ok: 0, fail: 0, error: 'busy' }; }
    if (!list.length) { setStatus('没有可下载的图片', 'error'); return { ok: 0, fail: 0, error: 'empty' }; }
    busy = true;
    let okCount = 0;
    try {
      if (zip) {
        const built = await buildZip(list);
        if (!built) { setStatus('打包组件未加载，请重新加载插件后重试', 'error'); return { ok: 0, fail: list.length, error: 'zip-unavailable' }; }
        if (built.ok) {
          saveBlob(built.zip.build(), 'images-' + zipStamp() + '.zip');
          setStatus('打包完成，共 ' + built.ok + ' 张'
            + (built.fail ? '，' + built.fail + ' 张失败（部分站点有防盗链）' : ''),
            built.fail ? 'error' : 'success');
          okCount = built.ok;
          return { ok: built.ok, fail: built.fail };
        }
        setStatus('没有成功获取到图片，改为逐张下载…');
      }

      let result;
      try {
        result = await chrome.runtime.sendMessage({
          type: 'DOWNLOAD',
          items: list.map((img) => ({ url: img.url, width: img.width, height: img.height, name: img.name || '' }))
        });
      } catch (err) {
        result = { ok: 0, fail: list.length, error: err && err.message ? err.message : String(err) };
      }

      okCount = (result && Number(result.ok)) || 0;
      if (!result) setStatus('下载失败：后台未响应，请在 edge://extensions 重新加载插件', 'error');
      else if (result.error && !result.ok) setStatus('下载失败：' + result.error, 'error');
      else if (result.fail) setStatus('完成：' + result.ok + ' 张成功，' + result.fail + ' 张失败（部分站点有防盗链）', 'error');
      else setStatus('已下载 ' + result.ok + ' 张图片', 'success');
      return result || { ok: 0, fail: list.length, error: 'no-response' };
    } finally {
      busy = false;
      // 下载完成后清空勾选，避免同一批图片被重复下载
      if (okCount > 0) clearSelection();
    }
  }

  // 上传到本地相册：由后台逐张提交，并回报进度
  async function requestSendToLocal(parentId, parentName, scope) {
    if (busy) { setStatus('已有任务进行中，请稍候'); return { ok: 0, fail: 0, error: 'busy' }; }
    const list = scope === 'all' || !selected.size
      ? images.slice()
      : images.filter((img) => selected.has(img.url));
    if (!list.length) { setStatus('没有可上传的图片', 'error'); return { ok: 0, fail: 0, error: 'empty' }; }

    const targetId = String(parentId || 'root');
    const targetName = String(parentName || '根目录');
    busy = true;
    localTarget = { id: targetId, name: targetName };
    setStatus('正在上传 1/' + list.length + ' 张到「' + targetName + '」…');
    let result;
    try {
      result = await chrome.runtime.sendMessage({
        type: 'UPLOAD_FILES',
        parentId: targetId,
        sourceUrl: String(location.href || ''),
        items: list.map((img) => ({ url: img.url, width: img.width, height: img.height, name: img.name || '' }))
      });
    } catch (err) {
      result = { ok: 0, fail: list.length, error: (err && err.message) ? err.message : String(err) };
    } finally {
      busy = false;
    }

    if (!result) {
      setStatus('上传失败：后台未响应，请在扩展页重新加载插件', 'error');
      return { ok: 0, fail: list.length, error: 'no-response' };
    }
    if (result.ok) {
      setStatus('已上传 ' + result.ok + ' 张到「' + targetName + '」'
        + (result.fail ? '，' + result.fail + ' 张失败' : ''), result.fail ? 'error' : 'success');
      if (!result.fail) clearSelection();
      else notify();
    } else {
      setStatus('上传失败：' + (result.error || '请检查本地相册服务是否已启动'), 'error');
    }
    return result;
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function fetchInPage(url) {
    const response = await fetch(url, {
      credentials: 'include', referrer: location.href,
      referrerPolicy: 'no-referrer-when-downgrade'
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return { dataUrl: await blobToDataUrl(await response.blob()) };
  }

  // ==================== Actions ====================

  const actions = {
    rescan,
    loadMore,
    close: () => { if (UI()) UI().close(); },
    clearSelection,
    selectAll: () => {
      const all = images.length > 0 && images.every((img) => selected.has(img.url));
      images.forEach((img) => { if (all) selected.delete(img.url); else selected.add(img.url); });
      notify();
    },
    toggleSelect: (idx) => {
      const item = layout[idx];
      if (!item) return;
      if (selected.has(item.img.url)) selected.delete(item.img.url);
      else selected.add(item.img.url);
      notify();
    },
    // 从列表移除单张图片
    removeImage: (idx) => {
      const item = layout[idx];
      if (!item) return;
      const url = item.img.url;
      images = images.filter((img) => img.url !== url);
      selected.delete(url);
      refreshList();
      setStatus('已移除 1 张，已选 ' + selected.size + ' 张');
    },
    // 一键清空列表
    clearAll: () => {
      if (!images.length) return;
      images = [];
      selected.clear();
      refreshList();
      setStatus('列表已清空');
    },
    // 下载选中：多张时打成 ZIP，单张直接下载
    downloadSelected: () => {
      const list = images.filter((img) => selected.has(img.url));
      return requestDownload(list, list.length > 1);
    },
    // 打包下载 = 当前列表里的全部图片
    downloadAll: () => requestDownload(images, true),
    downloadOne: (idx) => {
      const item = layout[idx];
      if (item) return requestDownload([item.img], false);
      return Promise.resolve();
    },
    // 本地相册：读取目录树、上传选中/全部图片
    fetchFolders: () => chrome.runtime.sendMessage({ type: 'FETCH_FOLDER_TREE' }),
    sendToLocal: (opts) => requestSendToLocal(
      opts && opts.parentId, opts && opts.parentName, opts && opts.scope
    ),
    // 裁剪：先在后台抓取图片字节（绕过防盗链/CORS），再交给裁剪器
    fetchImage: (url) => chrome.runtime.sendMessage({ type: 'FETCH_IMAGE', url }),
    // 裁剪结果不直接下载，而是作为新图片加入下载队列
    addCropped: (dataUrl, width, height, name) => {
      try {
        if (!dataUrl) return { ok: 0, error: '裁剪数据为空' };
        const img = {
          url: dataUrl,
          source: 'crop',
          width: Math.round(width) || 0,
          height: Math.round(height) || 0,
          bytes: dataUrlByteLength(dataUrl),
          order: images.length,
          name: name || ''
        };
        images.push(img);
        selected.add(img.url);
        refreshList();
        setStatus('裁剪完成，已加入下载队列', 'success');
        return { ok: 1 };
      } catch (err) {
        return { ok: 0, error: String((err && err.message) || err) };
      }
    },
    // 拖拽放入的图片文件：转成 data URL 后加入下载队列
    addFiles: async (files) => {
      const list = Array.from(files || []).filter((f) => f && /^image\//i.test(f.type || ''));
      if (!list.length) { setStatus('未识别到图片文件', 'error'); return { ok: 0, added: 0, error: 'no-image' }; }
      setStatus('正在读取 ' + list.length + ' 个文件…');
      let added = 0;
      for (const file of list) {
        try {
          const dataUrl = await blobToDataUrl(file);
          if (!dataUrl) continue;
          if (images.some((item) => item.url === dataUrl)) { selected.add(dataUrl); added++; continue; }
          const size = await probeOne(dataUrl);
          images.push({
            url: dataUrl,
            source: 'drop',
            width: size ? size.w : 0,
            height: size ? size.h : 0,
            bytes: file.size || dataUrlByteLength(dataUrl),
            order: images.length,
            name: file.name || ''
          });
          selected.add(dataUrl);
          added++;
        } catch (e) { /* 单个文件读取失败则跳过 */ }
      }
      if (!added) { setStatus('图片读取失败', 'error'); return { ok: 0, added: 0, error: 'read-failed' }; }
      refreshList();
      setStatus('已加入 ' + added + ' 张图片，当前已选 ' + selected.size + ' 张', 'success');
      return { ok: 1, added };
    },
    // 从其他页面拖入的图片链接：直接加入下载队列
    // 若拿到的是网页地址（如拖拽 Dribbble 卡片），先尝试解析页面封面图
    addUrls: async (urls) => {
      const added = [];
      const list = Array.from(urls || []);
      for (const u of list) {
        const full = abs(u);
        if (!full) continue;
        let target = full;
        if (!/^data:image\//i.test(full) && !/^blob:/i.test(full)
          && !/\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)(\?|#|$)/i.test(full)) {
          try {
            const resolved = await chrome.runtime.sendMessage({ type: 'RESOLVE_IMAGE_URL', url: full });
            if (resolved && resolved.url) target = resolved.url;
          } catch (err) { /* 解析失败则保留原始链接 */ }
        }
        if (images.some((item) => item.url === target)) { selected.add(target); continue; }
        const img = { url: target, source: 'drop', width: 0, height: 0, order: images.length };
        images.push(img);
        selected.add(target);
        added.push(img);
      }
      if (added.length) {
        refreshList();
        probeMissingSizes(added).catch(() => {});
        probeMissingBytes(added).catch(() => {});
      }
      setStatus(added.length ? '已加入 ' + added.length + ' 张图片，当前已选 ' + selected.size + ' 张'
        : '未识别到图片链接', added.length ? 'success' : 'error');
      return { ok: added.length ? 1 : 0, added: added.length };
    },
    onScroll: (top, height, width) => {
      scrollTop = top || 0;
      viewport = height || 600;
      const measured = Math.round(width || 0);
      if (measured > 0 && Math.abs(measured - canvasWidth) > 4) {
        canvasWidth = measured;
        computeLayout(measured);
        return;
      }
      if (updateVisible()) notify();
    }
  };

  // ==================== Alt + 左键：页面图片加入下载队列 ====================

  // Shadow DOM 中 e.target 会被重定向到宿主，需从 composedPath 里取真正被点的节点
  function firstElement(e) {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    for (const node of path) {
      if (node && node.nodeType === 1 && node.id !== '__img_inspector_host__') return node;
    }
    return e.target;
  }

  function parentOf(node) {
    if (!node) return null;
    if (node.parentElement) return node.parentElement;
    const root = typeof node.getRootNode === 'function' ? node.getRootNode() : null;
    return root && root.host ? root.host : null;
  }

  // 从点击目标向上找图片：img/picture 元素优先，其次 background-image。
  // html/body 的装饰性背景不算图片，避免点空白处也弹面板。
  function elementImage(el) {
    let node = el;
    while (node && node.nodeType === 1) {
      const tag = String(node.tagName || '').toLowerCase();
      const candidates = imgCandidates(node);
      if (candidates.length) return { url: candidates[0], el: node };
      if (tag !== 'html' && tag !== 'body') {
        const urls = bgUrls(node, document.defaultView);
        if (urls.length) return { url: urls[0], el: node };
      }
      node = parentOf(node);
    }
    return null;
  }

  function addPageImage(hit) {
    const full = abs(hit.url);
    if (!full) return;
    let img = images.find((item) => item.url === full);
    if (!img) {
      img = {
        url: full,
        source: 'img',
        width: hit.el.naturalWidth || 0,
        height: hit.el.naturalHeight || 0,
        order: images.length
      };
      images.push(img);
      refreshList();
      probeMissingSizes([img]).catch(() => {});
      probeMissingBytes([img]).catch(() => {});
    }
    selected.add(full);
    notify();
    setStatus('已选 ' + selected.size + ' 张');
    if (UI() && !UI().isOpen()) UI().open();
  }

  // 点击来自插件面板自身时不处理（Shadow DOM 事件会被重定向到宿主节点）
  function fromPanel(e) {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    return path.some((node) => node && node.id === '__img_inspector_host__');
  }

  // Alt + 左键：拦截默认行为（文字选中、链接下载/跳转），并加入下载队列
  let altLeftTarget = null;
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.altKey || fromPanel(e)) { altLeftTarget = null; return; }
    altLeftTarget = e.target;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  document.addEventListener('click', (e) => {
    const downTarget = altLeftTarget;
    altLeftTarget = null;
    if (!downTarget && !e.altKey) return;
    if (fromPanel(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const hit = elementImage(firstElement(e) || downTarget || e.target);
    if (!hit || !hit.url) return;
    const full = abs(hit.url);
    if (!full) return;
    if (inFrame) {
      // iframe 里的面板属于顶层页面，交给后台转发到主框架入队
      chrome.runtime.sendMessage({
        type: 'FRAME_ADD_IMAGE',
        url: full,
        width: hit.el.naturalWidth || 0,
        height: hit.el.naturalHeight || 0
      }).catch(() => {});
      return;
    }
    addPageImage(hit);
  }, true);

  // Alt + 右键：只唤出面板，不把点击处的图片加入队列
  document.addEventListener('contextmenu', (e) => {
    if (!e.altKey || fromPanel(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // 面板从右键位置弹出；下一次点击图标也会沿用这个位置
    lastClick.x = e.clientX;
    lastClick.y = e.clientY;
    lastClick.ready = true;
    if (inFrame) {
      chrome.runtime.sendMessage({ type: 'FRAME_OPEN_PANEL' }).catch(() => {});
    } else if (UI()) {
      UI().open();
    }
  }, true);

  // ==================== 拖拽图片：直接在鼠标右侧打开面板 ====================

  // 页面内拖拽图片（dragstart）或从系统拖入图片文件（dragenter Files）时启动面板。
  // 锚点取拖拽起点，由 ui.jsx 把面板放在鼠标右侧；右侧放不下会自动翻到左侧。
  let dragSession = false;
  let dragTimer = 0;

  function isDraggableImage(e) {
    const el = firstElement(e) || e.target;
    if (!el || el.nodeType !== 1) return false;
    const tag = String(el.tagName || '').toLowerCase();
    if (tag === 'img' || tag === 'picture' || tag === 'image') return true;
    if (tag === 'a' && typeof el.querySelector === 'function') return !!el.querySelector('img, picture');
    return false;
  }

  function openAtDragPoint(e) {
    if (dragSession || fromPanel(e)) return;
    dragSession = true;
    clearTimeout(dragTimer);
    // 外部文件拖拽不会触发 dragend，用超时兜底允许下一轮重新定位
    dragTimer = setTimeout(() => { dragSession = false; }, 2000);
    const hasPoint = !!(e.clientX || e.clientY);
    lastClick.x = hasPoint ? e.clientX : lastClick.x;
    lastClick.y = hasPoint ? e.clientY : lastClick.y;
    lastClick.ready = true;
    lastClick.drag = true;
    // 等 dragstart 处理完再插入面板，避免打断浏览器原生的拖拽
    setTimeout(() => {
      if (inFrame) {
        chrome.runtime.sendMessage({ type: 'FRAME_OPEN_PANEL' }).catch(() => {});
      } else if (UI() && !UI().isOpen()) {
        UI().open();
      }
    }, 0);
  }

  document.addEventListener('dragstart', (e) => {
    if (!isDraggableImage(e)) return;
    openAtDragPoint(e);
  }, true);

  document.addEventListener('dragenter', (e) => {
    const dt = e.dataTransfer;
    if (!dt || Array.from(dt.types || []).indexOf('Files') < 0) return;
    openAtDragPoint(e);
  }, true);

  ['dragend', 'drop'].forEach((name) => {
    document.addEventListener(name, () => {
      dragSession = false;
      clearTimeout(dragTimer);
    }, true);
  });

  // ==================== 注册 ====================

  const handler = function (msg, sender, sendResponse) {
    if (!msg) return false;
    if (msg.type === 'PING') {
      sendResponse({ version: VERSION });
      return false;
    }
    if (msg.type === 'FETCH_INPAGE') {
      fetchInPage(msg.url).then(sendResponse,
        (err) => sendResponse({ error: String((err && err.message) || err) }));
      return true;
    }
    if (msg.type === 'SAVE_IMAGE_DATA') {
      try { sendResponse(saveDataUrl(msg.dataUrl, msg.filename)); }
      catch (e) { sendResponse({ ok: 0, error: String((e && e.message) || e) }); }
      return false;
    }
    if (msg.type === 'UPLOAD_PROGRESS') {
      setStatus('正在上传 ' + msg.done + '/' + msg.total + ' 张到本地相册…'
        + (msg.fail ? '（' + msg.fail + ' 张失败）' : ''));
      return false;
    }
    if (msg.type === 'OPEN') {
      try { if (UI()) UI().open(); } catch (e) { console.error('[图片探查器] OPEN 失败', e); }
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === 'FRAME_ADD_IMAGE' && !inFrame && msg.url) {
      addPageImage({
        url: msg.url,
        el: { naturalWidth: msg.width || 0, naturalHeight: msg.height || 0 }
      });
      sendResponse({ ok: true });
      return false;
    }
    // 备用窗口 popup.js 仍通过这个消息取扫描结果
    if (msg.type === '__IMG_INSPECTOR_SCAN__') {
      try { sendResponse(scanAll()); }
      catch (e) { sendResponse({ error: String((e && e.message) || e) }); }
      return false;
    }
    return false;
  };

  chrome.runtime.onMessage.addListener(handler);
  snapshot = buildSnapshot();

  window.__IMG_INSPECTOR_CONTROLLER__ = {
    getSnapshot: () => snapshot,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    getPoint: () => ({ x: lastClick.x, y: lastClick.y, ready: lastClick.ready, drag: lastClick.drag }),
    actions
  };

  window.__IMG_INSPECTOR_BOOT__ = () => { if (UI()) UI().open(); };

  window.__IMG_INSPECTOR_SESSION__ = {
    version: VERSION,
    dispose: () => {
      try { chrome.runtime.onMessage.removeListener(handler); } catch (e) { /* 忽略 */ }
      try { if (UI()) UI().dispose(); } catch (e) { /* 忽略 */ }
    }
  };
})();
