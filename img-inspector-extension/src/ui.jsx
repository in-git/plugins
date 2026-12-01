import React, { useSyncExternalStore, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import { Rnd } from 'react-rnd';
import Cropper from 'cropperjs';
import cropperCss from 'cropperjs/dist/cropper.css';

const controller = () => window.__IMG_INSPECTOR_CONTROLLER__;

// Apple 原生弹簧过渡：入场淡入 + 上移，退场反向
const SWIFTUI_SMOOTH = { type: 'spring', stiffness: 300, damping: 20 };
const SHEET_SPRING = { type: 'spring', stiffness: 320, damping: 30 };

// 作者联系方式 + 版本号（与记事本扩展保持一致）
const AUTHOR_URL = 'https://space.bilibili.com/3706965849016893';
const APP_VERSION = (() => {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return '';
  }
})();
const AUTHOR_ICON = (() => {
  try {
    return chrome.runtime.getURL('bilibili.png');
  } catch {
    return '';
  }
})();

const ICON_PATHS = {
  photos: <><rect x="2.6" y="2.6" width="6.2" height="6.2" rx="1.4" /><rect x="11.2" y="2.6" width="6.2" height="6.2" rx="1.4" /><rect x="2.6" y="11.2" width="6.2" height="6.2" rx="1.4" /><rect x="11.2" y="11.2" width="6.2" height="6.2" rx="1.4" /></>,
  sliders: <><path d="M3 5h5M12 5h5M3 10h11M18 10h-1M3 15h3M10 15h7" /><circle cx="10" cy="5" r="1.5" /><circle cx="16" cy="10" r="1.5" /><circle cx="8" cy="15" r="1.5" /></>,
  back: <><path d="M12 4l-6 6 6 6" /></>,
  refresh: <><path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6" /><path d="M16.5 3.5v4h-4" /></>,
  close: <><path d="M5 5l10 10M15 5L5 15" /></>,
  check: <><path d="M4.5 10.5l3.5 3.5 7.5-8" /></>,
  crop: <><path d="M6 2.5v11.5a1.5 1.5 0 0 0 1.5 1.5H19" /><path d="M2.5 6H14a1.5 1.5 0 0 1 1.5 1.5V19" /></>,
  download: <><path d="M10 3v9" /><path d="M6.5 8.5L10 12l3.5-3.5" /><path d="M4 16h12" /></>,
  more: <><path d="M5.5 8l4.5 4.5L14.5 8" /></>,
  package: <><path d="M10 2.8l6 3.2v8l-6 3.2-6-3.2v-8l6-3.2z" /><path d="M4 6l6 3.2 6-3.2" /><path d="M10 9.2v8" /></>,
  trash: <><path d="M3.5 5.5h13" /><path d="M7.8 5.5V4.2a1.2 1.2 0 0 1 1.2-1.2h2a1.2 1.2 0 0 1 1.2 1.2v1.3" /><path d="M5.2 5.5l.7 9.8a1.2 1.2 0 0 0 1.2 1.1h5.8a1.2 1.2 0 0 0 1.2-1.1l.7-9.8" /><path d="M8.4 8.6v4.8M11.6 8.6v4.8" /></>,
  info: <><circle cx="10" cy="10" r="7.3" /><path d="M10 9.2v4.6" /><path d="M10 6.4v.01" /></>,
  bili: <><rect x="2.6" y="4.8" width="14.8" height="11.4" rx="3.2" /><path d="M6.6 4.6L5.1 3" /><path d="M13.4 4.6L14.9 3" /><path d="M7.4 9.6v1.5" /><path d="M12.6 9.6v1.5" /></>
};

function Icon({ name, size = 14, strokeWidth = 1.5 }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[name]}
    </svg>
  );
}

function EmptyIcon() {
  return (
    <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor"
      strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7" y="10" width="34" height="28" rx="3" />
      <circle cx="17" cy="20" r="3" />
      <path d="M7 33l10-9 7 6 7-8 10 11" />
    </svg>
  );
}

// 文件大小展示：B / KB / MB
function fmtBytes(n) {
  if (!n || n < 1) return '';
  if (n < 1024) return Math.round(n) + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function Thumb({ url, height, children }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={'ii-media' + (broken ? ' is-broken' : '')} style={{ height }}>
      {!broken && (
        <img className="ii-img" src={url} alt="" loading="lazy" decoding="async"
          onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
          onError={() => setBroken(true)} />
      )}
      {children}
    </div>
  );
}

function Card({ item, chosen, actions, onCrop, notify }) {
  const img = item.img;
  const [busy, setBusy] = useState(false);
  const download = async (e) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      const res = await actions.downloadOne(item.index);
      if (res && res.fail) notify('下载失败，请重试');
      else notify('已开始下载' + (img.width ? ' ' + img.width + ' × ' + img.height : ''));
    } catch (err) {
      notify('下载失败：' + (err.message || err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <motion.div
      className={'ii-card' + (chosen ? ' is-selected' : '')}
      style={{ left: item.left, top: item.top, width: item.width, height: item.height }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SWIFTUI_SMOOTH, delay: Math.min(((item.index || 0) % 12) * 0.012, 0.12) }}
      onClick={() => actions.toggleSelect(item.index)}>
      <Thumb url={img.url} height={item.imgH}>
        {img.width && img.height ? (
          <span className="ii-res">{img.width} × {img.height}</span>
        ) : null}
        <motion.button type="button" data-tip="选择这张图片" whileTap={{ scale: 0.88 }}
          className={'ii-pick' + (chosen ? ' is-on' : '')}
          onClick={(e) => { e.stopPropagation(); actions.toggleSelect(item.index); }}>
          <Icon name="check" size={13} strokeWidth={1.8} />
        </motion.button>
        <div className="ii-meta">
          <span className="ii-size">{fmtBytes(img.bytes)}</span>
          <motion.button type="button" whileTap={{ scale: 0.88 }} className="ii-icon-btn" data-tip="从列表移除"
            onClick={(e) => { e.stopPropagation(); actions.removeImage(item.index); }}>
            <Icon name="trash" size={14} />
          </motion.button>
          <motion.button type="button" whileTap={{ scale: 0.88 }} className="ii-icon-btn" data-tip="裁剪后下载"
            onClick={(e) => { e.stopPropagation(); onCrop(img); }}>
            <Icon name="crop" size={15} />
          </motion.button>
          <motion.button type="button" whileTap={{ scale: 0.88 }} className={'ii-icon-btn' + (busy ? ' is-busy' : '')}
            data-tip={busy ? '下载中…' : '下载原图'} disabled={busy} onClick={download}>
            {busy ? <span className="ii-spinner" /> : <Icon name="download" size={15} />}
          </motion.button>
        </div>
      </Thumb>
    </motion.div>
  );
}

function EmptyState({ s, actions }) {
  return (
    <div className="ii-empty">
      <div className="mb-6 text-secondary/50"><EmptyIcon /></div>
      <div className="text-[14px] font-medium text-label">列表中还没有图片</div>
      <div className="mt-3 flex max-w-[420px] items-start gap-1.5 text-left text-[11px] leading-[1.9] text-secondary">
        <span className="mt-[3px] shrink-0 text-secondary/70"><Icon name="info" size={13} /></span>
        <span>Alt + 左键加入到此列表，或把图片拖入面板</span>
      </div>
      <button type="button" className="ii-btn-primary mt-7 gap-1.5" data-tip="扫描"
        onClick={actions.rescan}>
        <Icon name="refresh" />
        扫描
      </button>
    </div>
  );
}

const CROP_RATIOS = [
  { key: 'free', label: '自由裁剪', value: NaN },
  { key: '1:1', label: '1 : 1', value: 1 },
  { key: '16:9', label: '16 : 9', value: 16 / 9 },
  { key: '9:19', label: '9 : 19', value: 9 / 19 }
];

const CROP_FORMATS = [
  { key: 'png', label: 'PNG', mime: 'image/png', ext: 'png', lossy: false },
  { key: 'jpg', label: 'JPEG', mime: 'image/jpeg', ext: 'jpg', lossy: true },
  { key: 'webp', label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true }
];

function cropFileName(image, ext) {
  let host = 'image';
  try { host = new URL(image.url).hostname || 'image'; } catch (e) { /* data URL */ }
  const size = image.width && image.height ? '-' + image.width + 'x' + image.height : '';
  return host + size + '-crop.' + ext;
}

function CropDialog({ image, actions, onClose }) {
  const imgRef = useRef(null);
  const cropperRef = useRef(null);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [ratio, setRatio] = useState('free');
  const ratioRef = useRef('free');
  const [format, setFormat] = useState('png');

  // 先在后台抓取图片字节，转成 data URL，避免跨域导致画布被污染
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await actions.fetchImage(image.url);
        if (!alive) return;
        if (res && res.dataUrl) setSrc(res.dataUrl);
        else setError((res && res.error) || '图片读取失败');
      } catch (err) {
        if (alive) setError('图片读取失败：' + (err.message || err));
      }
    })();
    return () => { alive = false; };
  }, [image.url]);

  useEffect(() => {
    if (!src || !imgRef.current) return;
    const cropper = new Cropper(imgRef.current, {
      viewMode: 1, autoCropArea: 0.82, background: false, responsive: true,
      movable: true, zoomable: true, rotatable: false, highlight: false,
      aspectRatio: ratioValue(ratioRef.current)
    });
    cropperRef.current = cropper;
    return () => { cropper.destroy(); cropperRef.current = null; };
  }, [src]);

  const current = CROP_FORMATS.find((f) => f.key === format) || CROP_FORMATS[0];
  const ratioValue = (key) => {
    const preset = CROP_RATIOS.find((r) => r.key === key);
    return preset ? preset.value : NaN;
  };
  // 初始尺寸：屏幕宽 70%、高 80%，居中显示；之后可拖拽、缩放
  const [initialBox] = useState(() => {
    const w = Math.max(560, Math.round(window.innerWidth * 0.7));
    const h = Math.max(420, Math.round(window.innerHeight * 0.8));
    return { width: w, height: h, x: Math.round((window.innerWidth - w) / 2), y: Math.round((window.innerHeight - h) / 2) };
  });

  // 选中比例立即生效，无需再点「应用」
  const selectRatio = (key) => {
    setRatio(key);
    ratioRef.current = key;
    if (cropperRef.current) cropperRef.current.setAspectRatio(ratioValue(key));
  };

  const save = async () => {
    const cropper = cropperRef.current;
    if (!cropper) return;
    setSaving(true);
    setError('');
    try {
      const canvas = cropper.getCroppedCanvas({ maxWidth: 8192, maxHeight: 8192, imageSmoothingQuality: 'high' });
      if (!canvas) throw new Error('裁剪区域为空');
      const dataUrl = current.lossy
        ? canvas.toDataURL(current.mime, 0.85)
        : canvas.toDataURL(current.mime);
      const res = await actions.addCropped(dataUrl, canvas.width, canvas.height, cropFileName(image, current.ext));
      if (!res || !res.ok) throw new Error((res && res.error) || '加入队列失败');
      onClose();
    } catch (err) {
      setError('导出失败：' + (err.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div className="ii-crop-mask"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}>
      <Rnd className="ii-crop-rnd" default={initialBox}
        minWidth={560} minHeight={420} bounds="parent"
        dragHandleClassName="ii-crop-head" cancel=".ii-no-drag"
        enableResizing={{ top: true, right: true, bottom: true, left: true, topLeft: true, topRight: true, bottomLeft: true, bottomRight: true }}
        resizeHandleClasses={{
          top: 'ii-rnd-handle ii-rnd-handle-top',
          right: 'ii-rnd-handle ii-rnd-handle-right',
          bottom: 'ii-rnd-handle ii-rnd-handle-bottom',
          left: 'ii-rnd-handle ii-rnd-handle-left',
          topLeft: 'ii-rnd-handle ii-rnd-handle-nw',
          topRight: 'ii-rnd-handle ii-rnd-handle-ne',
          bottomLeft: 'ii-rnd-handle ii-rnd-handle-sw',
          bottomRight: 'ii-rnd-handle ii-rnd-handle-se'
        }}
        onResize={() => { if (cropperRef.current) cropperRef.current.resize(); }}
        onResizeStop={() => { if (cropperRef.current) cropperRef.current.resize(); }}>
        <div className="ii-crop" onClick={(e) => e.stopPropagation()}>
          <div className="ii-crop-head flex cursor-move items-center justify-between" data-tip="拖拽标题栏移动窗口">
            <span className="text-[15px] font-semibold text-label">裁剪图片</span>
            <button type="button" data-tip="关闭裁剪窗口" className="ii-close ii-no-drag" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>

          <div className="ii-crop-body">
            <div className="ii-crop-stage">
              {!src && !error && <span className="ii-spinner ii-spinner-dark" />}
              {error && <div className="ii-crop-error">{error}</div>}
              {src && <img ref={imgRef} className="ii-crop-img" src={src} alt="" />}
            </div>
            <div className="ii-crop-side">
              <div className="ii-label mb-2">裁剪比例</div>
              {CROP_RATIOS.map((r) => (
                <button key={r.key} type="button"
                  className={'ii-ratio' + (ratio === r.key ? ' is-on' : '')}
                  data-tip={'裁剪比例 ' + r.label}
                  onClick={() => selectRatio(r.key)}>
                  {ratio === r.key && (
                    <motion.span layoutId="ii-crop-ratio" className="absolute inset-0 rounded-control bg-blue/10"
                      transition={SWIFTUI_SMOOTH} />
                  )}
                  <span className="relative">{r.label}</span>
                </button>
              ))}
              <div className="ii-label mb-2 mt-4">格式</div>
              <select className="ii-field w-full" value={format} data-tip="选择导出格式"
                onChange={(e) => setFormat(e.target.value)}>
                {CROP_FORMATS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-3 flex shrink-0 items-center justify-end gap-2">
            <button type="button" className="ii-btn h-8 px-4" data-tip="取消裁剪" onClick={onClose}>取消</button>
            <button type="button" className="ii-btn-primary h-8 px-4"
              disabled={!src || saving}
              data-tip="裁剪"
              onClick={save}>
              {saving ? '正在导出…' : '裁剪'}
            </button>
          </div>
        </div>
      </Rnd>
    </motion.div>
  );
}

function Library({ s, actions, onCrop, notify }) {
  const scrollerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const canvas = canvasRef.current;
    if (!scroller || !canvas) return;
    actions.onScroll(scroller.scrollTop, scroller.clientHeight, canvas.clientWidth);
  }, [s.layout]);

  // 画布宽度变化（窗口缩放、出现滚动条）或面板缩放时重新排版，避免瀑布流只铺在左侧
  useEffect(() => {
    const canvas = canvasRef.current;
    const scroller = scrollerRef.current;
    if (!canvas || !scroller || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      actions.onScroll(scroller.scrollTop, scroller.clientHeight, canvas.clientWidth);
    });
    observer.observe(canvas);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={scrollerRef} className="ii-scroll h-full min-h-0 overflow-y-auto px-4 pb-4 pt-4"
      onScroll={(e) => actions.onScroll(e.currentTarget.scrollTop, e.currentTarget.clientHeight,
        canvasRef.current ? canvasRef.current.clientWidth : 0)}>
      <div ref={canvasRef} className="relative w-full" style={{ height: s.matched ? s.canvasHeight : 'auto' }}>
        {s.matched === 0
          ? <EmptyState s={s} actions={actions} />
          : s.visible.map((idx) => {
              const item = s.layout[idx];
              if (!item) return null;
              return <Card key={item.img.url} item={item} chosen={s.selected.has(item.img.url)}
                actions={actions} onCrop={onCrop} notify={notify} />;
            })}
      </div>
    </div>
  );
}

function Panel({ onCrop, cropOpen }) {
  const c = controller();
  const s = useSyncExternalStore(c.subscribe, c.getSnapshot, c.getSnapshot);
  const actions = c.actions;
  const [packing, setPacking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const toastTimer = useRef(null);
  // 面板初始位置：页面最后一次点击处，靠边时收进视口；尺寸与旧样式一致
  const [initialBox] = useState(() => {
    const width = Math.max(320, Math.min(400, window.innerWidth - 24));
    const height = Math.max(360, Math.min(700, window.innerHeight - 24));
    const a = state.anchor;
    const x = a && a.ready ? a.x : (window.innerWidth - width) / 2;
    const y = a && a.ready ? a.y : (window.innerHeight - height) / 2;
    return {
      width,
      height,
      x: Math.max(12, Math.min(x, window.innerWidth - width - 12)),
      y: Math.max(12, Math.min(y, window.innerHeight - height - 12))
    };
  });
  const notify = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // ---------- 拖拽放入图片 ----------
  const DRAG_TYPES = ['Files', 'text/uri-list', 'text/html'];
  const isImageDrag = (e) => {
    const dt = e.dataTransfer;
    if (!dt) return false;
    const types = Array.from(dt.types || []);
    return DRAG_TYPES.some((t) => types.indexOf(t) >= 0);
  };
  const onDragEnter = (e) => {
    if (!isImageDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current += 1;
    setDragging(true);
  };
  const onDragOver = (e) => {
    if (!isImageDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    try { e.dataTransfer.dropEffect = 'copy'; } catch (err) { /* 忽略 */ }
    if (!dragging) setDragging(true);
  };
  const onDragLeave = () => {
    // dragleave 阶段部分浏览器读不到 types，这里只做深度计数，避免提示层卡住
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragging(false);
    const dt = e.dataTransfer;
    if (!dt) return;
    const files = Array.from(dt.files || []).filter((f) => /^image\//i.test(f.type || ''));
    if (files.length) {
      const res = await actions.addFiles(files);
      const count = (res && res.added) || 0;
      notify(count ? '已加入 ' + count + ' 张图片' : '未识别到图片文件');
      return;
    }
    // 从其他页面拖来的图片：优先 uri-list，其次 HTML 里的 <img src>
    let urls = [];
    try {
      const uri = dt.getData('text/uri-list') || dt.getData('text/plain') || '';
      urls = uri.split(/\r?\n/).map((v) => v.trim()).filter((v) => v && v.charAt(0) !== '#');
    } catch (err) { /* 忽略 */ }
    if (!urls.length) {
      try {
        const m = /<img[^>]+src=["']([^"']+)["']/i.exec(dt.getData('text/html') || '');
        if (m) urls = [m[1]];
      } catch (err) { /* 忽略 */ }
    }
    if (!urls.length) { notify('请拖入图片文件'); return; }
    const res = await actions.addUrls(urls);
    const count = (res && res.added) || 0;
    notify(count ? '已加入 ' + count + ' 张图片' : '未识别到图片链接');
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !cropOpen) actions.close();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [cropOpen]);

  const downloadSelected = async () => {
    if (downloading || !s.selectedCount) return;
    setDownloading(true);
    try {
      const res = await actions.downloadSelected();
      if (res && res.ok) notify('已下载 ' + res.ok + ' 张' + (res.fail ? '，' + res.fail + ' 张失败' : ''));
      else notify('下载失败，请重试');
    } catch (err) {
      notify('下载失败，请重试');
    } finally {
      setDownloading(false);
    }
  };

  const downloadAll = async () => {
    if (packing || downloading) return;
    setPacking(true);
    try {
      await actions.downloadAll();
    } finally {
      setPacking(false);
    }
  };

  return (
    <motion.div className="pointer-events-none absolute inset-0 overflow-hidden"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}>
      <Rnd className="pointer-events-auto"
        default={initialBox}
        minWidth={320} minHeight={360}
        bounds="parent"
        dragHandleClassName="ii-panel-head"
        cancel=".ii-close"
        enableResizing={{ top: true, right: true, bottom: true, left: true, topLeft: true, topRight: true, bottomLeft: true, bottomRight: true }}
        resizeHandleClasses={{
          top: 'ii-rnd-handle ii-rnd-handle-top',
          right: 'ii-rnd-handle ii-rnd-handle-right',
          bottom: 'ii-rnd-handle ii-rnd-handle-bottom',
          left: 'ii-rnd-handle ii-rnd-handle-left',
          topLeft: 'ii-rnd-handle ii-rnd-handle-nw',
          topRight: 'ii-rnd-handle ii-rnd-handle-ne',
          bottomLeft: 'ii-rnd-handle ii-rnd-handle-sw',
          bottomRight: 'ii-rnd-handle ii-rnd-handle-se'
        }}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}>
        <motion.div className="ii-panel flex h-full w-full overflow-hidden font-sans text-label antialiased"
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.985 }}
          transition={SHEET_SPRING}>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="ii-panel-head flex h-14 shrink-0 cursor-grab items-center justify-between gap-3 border-b border-separator/10 px-4 active:cursor-grabbing">
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold tracking-tight text-label">图片库</h1>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="rounded-full bg-grouped px-3 py-1 text-[11px] tabular-nums text-secondary">
                {s.matched} 张 · 已选 {s.selectedCount}
              </span>
              <button type="button" data-tip="关闭 (Esc)" className="ii-close" onClick={actions.close}>
                <Icon name="close" strokeWidth={1.4} />
              </button>
            </div>
          </header>

          <div className="relative z-10 flex shrink-0 items-center gap-1.5 border-b border-separator/10 px-3 py-2.5">
            <button type="button" className="ii-tool" data-tip="重新扫描" aria-label="重新扫描"
              onClick={actions.rescan}>
              <Icon name="refresh" size={16} />
            </button>
            <button type="button" className="ii-tool" data-tip="加载更多"
              aria-label="加载更多" onClick={actions.loadMore}>
              <Icon name="more" size={16} />
            </button>
            <span className="flex-1" />
            <button type="button" className={'ii-tool' + (s.allSelected ? ' is-active' : '')}
              data-tip={s.allSelected ? '取消全选' : '全选'} aria-label={s.allSelected ? '取消全选' : '全选'}
              disabled={!s.total} onClick={actions.selectAll}>
              <Icon name="check" size={16} />
            </button>
            <button type="button" className="ii-tool" data-tip="清空列表" aria-label="清空列表"
              disabled={!s.total} onClick={actions.clearAll}>
              <Icon name="trash" size={16} />
            </button>
            <button type="button" className="ii-tool" aria-label="下载选中图片"
              disabled={!s.selectedCount || downloading || packing}
              data-tip="下载选中图片"
              onClick={downloadSelected}>
              {downloading ? <span className="ii-spinner ii-spinner-dark" /> : <Icon name="download" size={16} />}
            </button>
            <button type="button" className="ii-tool ii-tool-primary" aria-label="打包下载所有图片"
              disabled={packing || downloading}
              data-tip="打包下载所有图片"
              onClick={downloadAll}>
              {packing ? <span className="ii-spinner" /> : <Icon name="package" size={16} />}
            </button>
          </div>

          <main className="min-h-0 flex-1 overflow-hidden">
            <Library s={s} actions={actions} onCrop={onCrop} notify={notify} />
          </main>

          <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-separator/10 px-4 py-2.5 text-[11px] text-secondary">
            <span className={'flex min-w-0 flex-1 items-center gap-1.5' + (s.statusKind === 'error' ? ' text-[#b06a62]'
              : s.statusKind === 'success' ? ' text-[#4b8b6a]' : '')} data-tip={s.status}>
              <span className="shrink-0">
                {s.statusKind === 'success' ? <Icon name="check" size={12} strokeWidth={2} />
                  : s.statusKind === 'error' ? <Icon name="close" size={12} />
                    : <Icon name="info" size={12} />}
              </span>
              <span className="truncate">{s.status}</span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <span className="ii-hint inline-flex cursor-help items-center" data-tip="ALT + 左键加入队列，或把图片拖入面板">
                <Icon name="info" size={12} />
              </span>
              <a className="ii-author" href={AUTHOR_URL} target="_blank" rel="noopener noreferrer"
                aria-label="联系作者：吴文龙">
                <img src={AUTHOR_ICON} alt="B站" />
                <span className="ii-author-tip">联系作者：吴文龙</span>
              </a>
              {APP_VERSION ? <span className="shrink-0 text-secondary">v{APP_VERSION}</span> : null}
            </div>
          </footer>
        </div>

        <AnimatePresence>
          {dragging && (
            <motion.div key="drop" className="ii-drop"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}>
              <Icon name="photos" size={26} strokeWidth={1.3} />
              <span>松开即可加入下载队列</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div key={toast} className="ii-toast"
              style={{ x: '-50%' }}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={SHEET_SPRING}>
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
        </motion.div>
      </Rnd>
    </motion.div>
  );
}

// ---------- Shadow DOM 挂载 ----------

// 全局 tooltip：任一元素带 data-tip 即可显示，统一由一个浮层渲染
function createTipStore() {
  let value = { text: '', x: 0, y: 0, below: false };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot() { return value; },
    show(text, rect) {
      if (!text || !rect) return;
      const below = rect.top < 46;
      const half = 60;
      const x = Math.min(Math.max(rect.left + rect.width / 2, half), Math.max(half, window.innerWidth - half));
      const y = below ? rect.bottom + 8 : rect.top - 8;
      if (value.text === text && value.x === x && value.y === y && value.below === below) return;
      value = { text, x, y, below };
      emit();
    },
    hide() {
      if (!value.text) return;
      value = { text: '', x: 0, y: 0, below: false };
      emit();
    }
  };
}
const tip = globalThis.__IMG_INSPECTOR_TIP__ || (globalThis.__IMG_INSPECTOR_TIP__ = createTipStore());

function GlobalTooltip() {
  const t = useSyncExternalStore(tip.subscribe, tip.getSnapshot, tip.getSnapshot);
  if (!t.text) return null;
  return (
    <div className="ii-tip" data-below={t.below ? '1' : '0'} style={{ left: t.x, top: t.y }}>
      {t.text}
    </div>
  );
}

// 面板显隐状态：Root 与 open/close 共用；放全局避免重复注入后状态错乱
function createVisibility() {
  let value = false;
  const listeners = new Set();
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot() { return value; },
    set(next) {
      if (value === next) return;
      value = next;
      listeners.forEach((fn) => fn());
    }
  };
}
const visibility = globalThis.__IMG_INSPECTOR_VISIBILITY__ ||
  (globalThis.__IMG_INSPECTOR_VISIBILITY__ = createVisibility());

// 每次点击图标都会重新注入 ui.js。挂载状态必须放在全局，
// 否则重复注入会创建第二棵 React 树、页面上出现两个面板。
const state = globalThis.__IMG_INSPECTOR_UI_STATE__ || (globalThis.__IMG_INSPECTOR_UI_STATE__ = {
  host: null, shadow: null, reactRoot: null, anchor: null, hideTimer: null
});

function Root() {
  const open = useSyncExternalStore(visibility.subscribe, visibility.getSnapshot, visibility.getSnapshot);
  const [cropTarget, setCropTarget] = useState(null);

  // 面板关闭时一并关闭裁剪窗口
  useEffect(() => { if (!open && cropTarget) setCropTarget(null); }, [open, cropTarget]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || !cropTarget) return;
      setCropTarget(null);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [cropTarget]);

  // 事件委托：任意带 data-tip 的元素悬停/聚焦时，统一由全局浮层显示提示
  useEffect(() => {
    const root = state.shadow;
    if (!root) return undefined;
    const pick = (e) => (e.target && e.target.closest ? e.target.closest('[data-tip]') : null);
    const enter = (e) => {
      const el = pick(e);
      if (el) tip.show(el.getAttribute('data-tip'), el.getBoundingClientRect());
    };
    const leave = (e) => {
      const el = pick(e);
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      tip.hide();
    };
    const hide = () => tip.hide();
    root.addEventListener('mouseover', enter, true);
    root.addEventListener('mouseout', leave, true);
    root.addEventListener('focusin', enter, true);
    root.addEventListener('focusout', leave, true);
    root.addEventListener('scroll', hide, true);
    return () => {
      root.removeEventListener('mouseover', enter, true);
      root.removeEventListener('mouseout', leave, true);
      root.removeEventListener('focusin', enter, true);
      root.removeEventListener('focusout', leave, true);
      root.removeEventListener('scroll', hide, true);
      tip.hide();
    };
  }, []);

  return (
    <>
      <AnimatePresence>
        {open ? <Panel key="panel" onCrop={setCropTarget} cropOpen={!!cropTarget} /> : null}
      </AnimatePresence>
      <AnimatePresence>
        {cropTarget ? (
          <CropDialog key="crop" image={cropTarget} actions={controller().actions}
            onClose={() => setCropTarget(null)} />
        ) : null}
      </AnimatePresence>
      <GlobalTooltip />
    </>
  );
}

function ensureHost() {
  // 清理游离的旧宿主，避免重复注入时页面上出现两个面板
  document.querySelectorAll('#__img_inspector_host__').forEach((node) => {
    if (node !== state.host) node.remove();
  });
  if (state.host) return;
  const host = document.createElement('div');
  host.id = '__img_inspector_host__';
  host.style.cssText = 'all:initial;position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:none;';
  const shadow = host.attachShadow({ mode: 'closed' });

  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(globalThis.__IMG_INSPECTOR_CSS__ || '');
    shadow.adoptedStyleSheets = [sheet];
  } catch (err) {
    const style = document.createElement('style');
    style.textContent = globalThis.__IMG_INSPECTOR_CSS__ || '';
    shadow.appendChild(style);
  }
  // 裁剪库样式必须注入到 shadow root 内部才生效
  const cropStyle = document.createElement('style');
  cropStyle.textContent = cropperCss;
  shadow.appendChild(cropStyle);
  state.host = host;
  state.shadow = shadow;
  state.reactRoot = createRoot(shadow);
  state.reactRoot.render(<Root />);
}

globalThis.__IMG_INSPECTOR_UI__ = {
  open() {
    // 面板已打开时只确保宿主还在页面上，避免重复创建出第二个窗口
    if (visibility.getSnapshot()) {
      ensureHost();
      if (state.host && !state.host.isConnected) {
        (document.body || document.documentElement).appendChild(state.host);
      }
      return;
    }
    ensureHost();
    const host = state.host;
    clearTimeout(state.hideTimer);
    if (!host.isConnected) (document.body || document.documentElement).appendChild(host);
    const c = controller();
    state.anchor = c && typeof c.getPoint === 'function' ? c.getPoint() : null;
    host.style.display = 'block';
    host.style.pointerEvents = 'none';
    visibility.set(true);
    // 打开面板不自动扫描：列表保持为空，等待 Alt + 左键加入或手动扫描
  },
  close() {
    if (!visibility.getSnapshot()) return;
    visibility.set(false);
    const host = state.host;
    if (host) {
      host.style.pointerEvents = 'none';
      clearTimeout(state.hideTimer);
      state.hideTimer = setTimeout(() => {
        if (!visibility.getSnapshot()) host.style.display = 'none';
      }, 320);
    }
    // 关闭面板时清空勾选，下次打开重新选择
    controller().actions.clearSelection();
  },
  isOpen() {
    return visibility.getSnapshot();
  },  dispose() {
    clearTimeout(state.hideTimer);
    visibility.set(false);
    try { if (state.reactRoot) state.reactRoot.unmount(); } catch (err) { /* 忽略 */ }
    if (state.host && state.host.parentNode) state.host.remove();
    state.host = null; state.shadow = null; state.reactRoot = null;
    state.anchor = null; state.hideTimer = null;
  }
};
