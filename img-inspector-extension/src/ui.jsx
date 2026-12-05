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
  package: <><path d="M10 2.8l6 3.2v8l-6 3.2-6-3.2v-8l6-3.2z" /><path d="M4 6l6 3.2 6-3.2" /><path d="M10 9.2v8" /></>,
  trash: <><path d="M3.5 5.5h13" /><path d="M7.8 5.5V4.2a1.2 1.2 0 0 1 1.2-1.2h2a1.2 1.2 0 0 1 1.2 1.2v1.3" /><path d="M5.2 5.5l.7 9.8a1.2 1.2 0 0 0 1.2 1.1h5.8a1.2 1.2 0 0 0 1.2-1.1l.7-9.8" /><path d="M8.4 8.6v4.8M11.6 8.6v4.8" /></>,
  info: <><circle cx="10" cy="10" r="7.3" /><path d="M10 9.2v4.6" /><path d="M10 6.4v.01" /></>,
  folder: <><path d="M2.8 6a1.8 1.8 0 0 1 1.8-1.8h3.1l1.7 1.8h6a1.8 1.8 0 0 1 1.8 1.8v6.4a1.8 1.8 0 0 1-1.8 1.8H4.6a1.8 1.8 0 0 1-1.8-1.8V6z" /></>,
  home: <><path d="M3.4 9.6L10 3.4l6.6 6.2" /><path d="M5.2 8.7v7a1.2 1.2 0 0 0 1.2 1.2h7.2a1.2 1.2 0 0 0 1.2-1.2v-7" /></>,
  chevronRight: <><path d="M7.6 5.4L12.2 10l-4.6 4.6" /></>,
  chevronDown: <><path d="M5.4 7.6L10 12.2l4.6-4.6" /></>,
  send: <><path d="M17.6 2.4L2.9 8.8l5.9 2.3 2.3 5.9 6.5-14.6z" /><path d="M8.8 11.1l3.7-3.7" /></>,
  selectAll: <><rect x="3" y="3" width="14" height="14" rx="2.2" /><path d="M6.6 10.1l2.2 2.3 4.6-5" /></>,
  loadMore: <><path d="M5.4 5.6L10 10.2l4.6-4.6" /><path d="M5.4 11L10 15.6l4.6-4.6" /></>,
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

// 工具按钮：统一图标按钮的交互（点按回弹 + 原生 tooltip 数据源）
function ToolButton({ tip, disabled, active, accent, onClick, children }) {
  return (
    <motion.button type="button" whileTap={disabled ? undefined : { scale: 0.9 }}
      className={'ii-tool' + (accent ? ' ii-tool-accent' : '') + (active ? ' is-active' : '')}
      data-tip={tip} aria-label={tip} disabled={disabled} onClick={onClick}>
      {children}
    </motion.button>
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

// 跨页拖入 / 防盗链图片：直连缩略图失败时，用后台抓取到的字节兜底显示
const thumbFallback = new Map();

function Thumb({ url, height, actions, children }) {
  const [broken, setBroken] = useState(false);
  const [src, setSrc] = useState(url);
  const retried = useRef(false);

  useEffect(() => {
    setSrc(url);
    setBroken(false);
    retried.current = false;
  }, [url]);

  const handleError = async () => {
    if (retried.current) { setBroken(true); return; }
    retried.current = true;
    const cached = thumbFallback.get(url);
    if (cached) { setSrc(cached); return; }
    try {
      const res = actions && actions.fetchImage ? await actions.fetchImage(url) : null;
      if (res && res.dataUrl) {
        thumbFallback.set(url, res.dataUrl);
        setSrc(res.dataUrl);
        return;
      }
    } catch (err) { /* 忽略，走 broken */ }
    setBroken(true);
  };

  return (
    <div className={'ii-media' + (broken ? ' is-broken' : '')} style={{ height }}>
      {!broken && (
        <img className="ii-img" src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
          onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
          onError={handleError} />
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
      <Thumb url={img.url} height={item.imgH} actions={actions}>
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
        <span>Alt + 右键打开面板，Alt + 左键加入图片，或把图片拖入面板</span>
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

// ---------- 本地相册：文件夹选择器 ----------

const ROOT_FOLDER = { id: 'root', name: '根目录' };

function buildFolderTree(folders) {
  const nodes = new Map();
  folders.forEach((f) => {
    if (f && f.id) nodes.set(f.id, { id: f.id, name: f.name, parentId: f.parentId || null, children: [] });
  });
  const roots = [];
  nodes.forEach((node) => {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), 'zh-Hans-CN');
  const sortTree = (list) => {
    list.sort(byName);
    list.forEach((node) => sortTree(node.children));
    return list;
  };
  return sortTree(roots);
}

function folderChain(folders, id) {
  if (!id || id === 'root') return [ROOT_FOLDER];
  const map = new Map(folders.map((f) => [f.id, f]));
  const chain = [];
  let node = map.get(id);
  while (node) {
    chain.unshift(node);
    node = node.parentId ? map.get(node.parentId) : null;
  }
  return chain.length ? chain : [ROOT_FOLDER];
}

function FolderPickerDialog({ actions, onClose }) {
  const c = controller();
  const s = useSyncExternalStore(c.subscribe, c.getSnapshot, c.getSnapshot);
  const [folders, setFolders] = useState([]);
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const [target, setTarget] = useState(() => {
    const last = s.localTarget;
    return last && last.id ? { id: last.id, name: last.name || '根目录' } : ROOT_FOLDER;
  });
  const [scope, setScope] = useState(s.selectedCount ? 'selected' : 'all');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const count = scope === 'selected' ? s.selectedCount : s.total;

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await actions.fetchFolders();
      console.log('[图片探查器] 获取到后端文件夹信息', res);
      if (!res || !res.ok) throw new Error((res && res.error) || '读取目录失败');
      const list = Array.isArray(res.folders) ? res.folders : [];
      setFolders(list);
      setTree(buildFolderTree(list));
      setTarget((prev) => {
        if (prev.id === 'root') return prev;
        const found = list.find((f) => f.id === prev.id);
        return found ? { id: found.id, name: found.name } : ROOT_FOLDER;
      });
    } catch (err) {
      setFolders([]);
      setTree([]);
      setLoadError((err && err.message) || '读取目录失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const send = async () => {
    if (sending || !count) return;
    setError('');
    setSending(true);
    try {
      const res = await actions.sendToLocal({ parentId: target.id, parentName: target.name, scope });
      if (res && res.ok) {
        toast.show('已上传 ' + res.ok + ' 张到「' + target.name + '」'
          + (res.fail ? '，' + res.fail + ' 张失败' : ''));
        onClose();
        return;
      }
      setError((res && res.error) || '上传失败，请重试');
    } catch (err) {
      setError('上传失败：' + (err.message || err));
    } finally {
      setSending(false);
    }
  };

  const chain = folderChain(folders, target.id);
  const chainText = chain.map((item) => item.name).join(' / ');

  const renderNode = (node, depth) => {
    const open = expanded.has(node.id);
    const active = target.id === node.id;
    return (
      <div key={node.id}>
        <div className={'ii-folder-row' + (active ? ' is-on' : '')} style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => setTarget({ id: node.id, name: node.name })}>
          {node.children.length ? (
            <button type="button" className="ii-folder-caret" data-tip={open ? '收起子目录' : '展开子目录'}
              aria-label={(open ? '收起 ' : '展开 ') + node.name}
              onClick={(e) => { e.stopPropagation(); toggle(node.id); }}>
              <Icon name={open ? 'chevronDown' : 'chevronRight'} size={12} />
            </button>
          ) : <span className="ii-folder-caret" />}
          <button type="button" className="ii-folder-name" onClick={() => setTarget({ id: node.id, name: node.name })}>
            <Icon name="folder" size={14} />
            <span className="truncate">{node.name}</span>
          </button>
        </div>
        {open ? node.children.map((child) => renderNode(child, depth + 1)) : null}
      </div>
    );
  };

  return (
    <motion.div className="ii-crop-mask flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div className="ii-folder"
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={SHEET_SPRING}
        onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-label">选择保存位置</div>
          </div>
          <button type="button" className="ii-close" data-tip="关闭" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <div className="mt-3 flex shrink-0 items-center gap-2">
          <span className="ii-label w-8 shrink-0">范围</span>
          <button type="button" className={'ii-btn h-7 px-3' + (scope === 'selected' ? ' is-active' : '')}
            disabled={!s.selectedCount} onClick={() => setScope('selected')}>
            已选 {s.selectedCount}
          </button>
          <button type="button" className={'ii-btn h-7 px-3' + (scope === 'all' ? ' is-active' : '')}
            onClick={() => setScope('all')}>
            全部 {s.total}
          </button>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto rounded-xl border border-separator/10">
          {loading ? (
            <div className="flex h-full min-h-[180px] items-center justify-center gap-2 text-[12px] text-secondary">
              <span className="ii-spinner ii-spinner-dark" />
              正在读取目录…
            </div>
          ) : loadError ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="text-[12px] leading-relaxed text-[#b06a62]">{loadError}</div>
              <button type="button" className="ii-btn h-7 px-3" data-tip="重新读取目录" onClick={load}>
                重试
              </button>
            </div>
          ) : (
            <>
              <div className={'ii-folder-row' + (target.id === 'root' ? ' is-on' : '')} style={{ paddingLeft: 8 }}
                onClick={() => setTarget(ROOT_FOLDER)}>
                <span className="ii-folder-caret" />
                <button type="button" className="ii-folder-name" onClick={() => setTarget(ROOT_FOLDER)}>
                  <Icon name="home" size={14} />
                  <span>根目录</span>
                </button>
              </div>
              {tree.map((node) => renderNode(node, 0))}
              {!tree.length ? (
                <div className="px-3 py-3 text-[11px] leading-relaxed text-secondary">
                  还没有目录，可直接上传到根目录。
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-3 flex shrink-0 items-center gap-2 text-[12px]">
          <span className="ii-label shrink-0">保存到</span>
          <span className="min-w-0 flex-1 truncate text-label" data-tip={chainText}>{chainText}</span>
        </div>

        {error ? <div className="mt-2 shrink-0 text-[11px] leading-relaxed text-[#b06a62]">{error}</div> : null}

        <div className="mt-3 flex shrink-0 items-center justify-between gap-2">
          <span className="min-w-0 flex-1 truncate text-[11px] text-secondary" data-tip={sending ? s.status : ''}>
            {sending ? s.status : '共 ' + count + ' 张图片'}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" className="ii-btn h-8 px-4" disabled={sending} onClick={onClose}>取消</button>
            <button type="button" className="ii-btn-primary h-8 px-4" disabled={sending || !count} onClick={send}>
              {sending ? '上传中…' : '发送'}
            </button>
          </div>
        </div>
      </motion.div>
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

function Panel({ onCrop, cropOpen, onSend, dialogOpen }) {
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
    // 从其他页面拖来的图片：优先 HTML 里的 <img>（图片被链接包裹时 uri-list 往往是网页地址）
    let urls = [];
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
        let srcset = '';
        const setRaw = attr('srcset', source);
        if (setRaw) {
          const parts = setRaw.split(',').map((v) => v.trim()).filter(Boolean);
          if (parts.length) srcset = parts[parts.length - 1].split(/\s+/)[0];
        }
        // 优先懒加载真实地址；跳过 svg/gif 占位图，再看 srcset 最大图
        let chosen = '';
        if (lazy) chosen = lazy;
        else if (src && !/^data:image\/(?:gif|svg\+xml)/i.test(src)) chosen = src;
        else if (srcset) chosen = srcset;
        else chosen = src;
        if (chosen) urls.push(chosen);
      }
    } catch (err) { /* 忽略 */ }
    if (!urls.length) {
      try {
        const uri = dt.getData('text/uri-list') || '';
        urls = uri.split(/\r?\n/).map((v) => v.trim()).filter((v) => v && v.charAt(0) !== '#');
      } catch (err) { /* 忽略 */ }
    }
    if (!urls.length) {
      const plain = (dt.getData('text/plain') || '').trim();
      if (/^(https?:|data:|blob:)/i.test(plain)
        || /\.(png|jpe?g|gif|webp|svg|avif|bmp)(\?|#|$)/i.test(plain)) {
        urls = [plain];
      }
    }
    if (!urls.length) { notify('请拖入图片文件'); return; }
    const res = await actions.addUrls(urls);
    const count = (res && res.added) || 0;
    notify(count ? '已加入 ' + count + ' 张图片' : '未识别到图片链接');
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !cropOpen && !dialogOpen) actions.close();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [cropOpen, dialogOpen]);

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
            <ToolButton tip="重新扫描当前页面" onClick={actions.rescan}>
              <Icon name="refresh" size={16} />
            </ToolButton>
            <ToolButton tip="向下滚动加载更多图片" onClick={actions.loadMore}>
              <Icon name="loadMore" size={16} />
            </ToolButton>
            <span className="flex-1" />
            <ToolButton tip={s.allSelected ? '取消全选' : '全选所有图片'} active={s.allSelected}
              disabled={!s.total} onClick={actions.selectAll}>
              <Icon name="selectAll" size={16} />
            </ToolButton>
            <ToolButton tip="清空当前列表" disabled={!s.total} onClick={actions.clearAll}>
              <Icon name="trash" size={16} />
            </ToolButton>
            <ToolButton tip={downloading ? '正在下载…' : '下载选中的图片'}
              disabled={!s.selectedCount || downloading || packing}
              onClick={downloadSelected}>
              {downloading ? <span className="ii-spinner ii-spinner-dark" /> : <Icon name="download" size={16} />}
            </ToolButton>
            <ToolButton tip="打包下载全部图片（ZIP）" disabled={packing || downloading}
              onClick={downloadAll}>
              {packing ? <span className="ii-spinner ii-spinner-dark" /> : <Icon name="package" size={16} />}
            </ToolButton>
            <ToolButton tip="上传到本地相册" accent disabled={!s.total} onClick={onSend}>
              <Icon name="send" size={16} />
            </ToolButton>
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
              <span className="ii-hint inline-flex cursor-help items-center" data-tip="ALT + 右键打开面板，ALT + 左键加入队列，或把图片拖入面板">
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

// 全局 toast：上传完成等跨面板/弹窗的提示
function createToastStore() {
  let value = null;
  let timer = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot() { return value; },
    show(text, duration) {
      if (!text) return;
      value = { text, id: Date.now() + Math.random() };
      emit();
      clearTimeout(timer);
      timer = setTimeout(() => { value = null; emit(); }, duration || 2600);
    }
  };
}
const toast = globalThis.__IMG_INSPECTOR_TOAST__ || (globalThis.__IMG_INSPECTOR_TOAST__ = createToastStore());

function GlobalToast() {
  const t = useSyncExternalStore(toast.subscribe, toast.getSnapshot, toast.getSnapshot);
  return (
    <AnimatePresence>
      {t ? (
        <motion.div key={t.id} className="ii-toast ii-toast-global" style={{ x: '-50%' }}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={SHEET_SPRING}>
          {t.text}
        </motion.div>
      ) : null}
    </AnimatePresence>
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
  const [folderOpen, setFolderOpen] = useState(false);

  // 面板关闭时一并关闭裁剪窗口与文件夹选择器
  useEffect(() => {
    if (open) return;
    if (cropTarget) setCropTarget(null);
    if (folderOpen) setFolderOpen(false);
  }, [open, cropTarget, folderOpen]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (folderOpen) { setFolderOpen(false); return; }
      if (cropTarget) setCropTarget(null);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [cropTarget, folderOpen]);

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
        {open ? (
          <Panel key="panel" onCrop={setCropTarget} cropOpen={!!cropTarget}
            onSend={() => setFolderOpen(true)} dialogOpen={folderOpen} />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {cropTarget ? (
          <CropDialog key="crop" image={cropTarget} actions={controller().actions}
            onClose={() => setCropTarget(null)} />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {folderOpen ? (
          <FolderPickerDialog key="folder" actions={controller().actions}
            onClose={() => setFolderOpen(false)} />
        ) : null}
      </AnimatePresence>
      <GlobalTooltip />
      <GlobalToast />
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
