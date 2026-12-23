import { useEffect, useRef, useState } from 'react';
import {
  getHistory, getHistoryTree, HISTORY_TREE_KEY,
  removeHistory, saveHistoryTree
} from '../lib/chrome';
import { downloadItems, formatBytes, getItemInfo, saveAsItem } from '../lib/download';
import { qrDataUrl } from '../lib/qr';
import FileTree from '../panel/FileTree';
import { appendFolder, buildFolderTree, findFolder, getFolderAncestors } from '../panel/folderTree';
import {
  CheckIcon, CloseIcon, DownloadIcon, ImagePlaceholderIcon, PlusIcon,
  QrCodeIcon, SaveAsIcon, TrashIcon
} from '../shared/icons';

function ImageCard({ item, checked, onToggle, onRemove, onDownload, onSaveAs, onQr }) {
  const [hover, setHover] = useState(false);
  const [info, setInfo] = useState(null);

  useEffect(() => {
    if (!info) {
      getItemInfo(item).then((data) => setInfo(data));
    }
  }, [item, info]);

  const sizeLine = info ? [
    info.width && info.height ? `${info.width}×${info.height}` : '',
    info.size != null ? formatBytes(info.size) : ''
  ].filter(Boolean).join(' · ') : '';
  const hostLine = info?.hostname || '';
  const tooltip = info ? [
    info.name,
    info.origin,
    info.mime,
    info.width && info.height ? `${info.width}×${info.height}` : '',
    info.size != null ? formatBytes(info.size) : '',
    info.hostname,
    info.addedAt ? new Date(info.addedAt).toLocaleString('zh-CN', { hour12: false }) : '',
    info.dataUrl ? `data URL（${info.url.length} 字符）` : info.url
  ].filter(Boolean).join('\n') : '';

  return (
    <div
      className={`group relative mb-[14px] break-inside-avoid overflow-hidden rounded-[12px] bg-surface transition-[transform,box-shadow] duration-150 ${
        checked
          ? 'shadow-[0_0_0_2px_rgb(var(--ii-blue))]'
          : 'shadow-[0_1px_3px_rgba(0,0,0,0.06)]'
      } ${hover ? '-translate-y-px shadow-[0_6px_20px_rgba(0,0,0,0.10)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)]' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        title={tooltip}
        onClick={() => onToggle(item.url)}
        className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue/70"
      >
        <img src={item.url} alt="" className="block h-auto w-full" />
      </button>
      <button
        type="button"
        aria-label={checked ? '取消选择' : '选择'}
        onClick={() => onToggle(item.url)}
        className={`absolute left-[6px] top-[6px] z-20 flex h-[24px] w-[24px] items-center justify-center rounded-full border transition-colors ${
          checked ? 'border-transparent bg-blue text-white' : 'border-white/85 bg-black/35 text-transparent backdrop-blur-sm'
        }`}
      >
        <CheckIcon className="h-[13px] w-[13px]" />
      </button>
      <button
        type="button"
        aria-label="删除"
        title="删除"
        onClick={() => onRemove(item.url)}
        className={`absolute right-[6px] top-[6px] z-20 flex h-[24px] w-[24px] items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70 ${
          hover ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <CloseIcon className="h-[12px] w-[12px]" />
      </button>
      {hover && (
        <div className="absolute bottom-0 left-0 right-0 z-10 flex h-[52px] items-end justify-center gap-[8px] bg-gradient-to-t from-black/55 to-transparent pb-[8px]">
          <button
            type="button"
            title="下载"
            aria-label="下载"
            onClick={(e) => { e.stopPropagation(); onDownload(item); }}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            <DownloadIcon className="h-[12px] w-[12px]" />
          </button>
          <button
            type="button"
            title="另存为"
            aria-label="另存为"
            onClick={(e) => { e.stopPropagation(); onSaveAs(item); }}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            <SaveAsIcon className="h-[12px] w-[12px]" />
          </button>
          <button
            type="button"
            title="二维码"
            aria-label="二维码"
            onClick={(e) => { e.stopPropagation(); onQr(item, e.currentTarget); }}
            className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            <QrCodeIcon className="h-[12px] w-[12px]" />
          </button>
        </div>
      )}
      {(sizeLine || hostLine) && (
        <div className="border-t border-separator/[0.06] px-[10px] pb-[10px] pt-[8px]" title={tooltip}>
          {sizeLine && (
            <div className="text-[11px] leading-[16px] tabular-nums text-secondary">{sizeLine}</div>
          )}
          {hostLine && (
            <div className="truncate text-[11px] leading-[16px] text-secondary/60">{hostLine}</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function History() {
  const [items, setItems] = useState([]);
  const [tree, setTree] = useState(() => buildFolderTree([]));
  const [selectedId, setSelectedId] = useState('root');
  const [expanded, setExpanded] = useState(() => new Set(['root']));
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState('');
  const [qr, setQr] = useState(null);
  const toggleAllRef = useRef(null);

  useEffect(() => {
    console.log('[image-ie][history] mount, loading list');
    getHistory().then((list) => {
      console.log('[image-ie][history] loaded list:', list);
      setItems(list);
    });
    getHistoryTree().then((data) => setTree(buildFolderTree(data)));
    const onChange = (changes, area) => {
      if (area !== 'local') return;
      if (changes.browserImageHistory) {
        const list = Array.isArray(changes.browserImageHistory.newValue) ? changes.browserImageHistory.newValue : [];
        console.log('[image-ie][history] storage changed list:', list);
        setItems(list);
      }
      if (changes[HISTORY_TREE_KEY]) {
        const data = Array.isArray(changes[HISTORY_TREE_KEY].newValue) ? changes[HISTORY_TREE_KEY].newValue : [];
        const root = buildFolderTree(data);
        setTree(root);
        setSelectedId((current) => (findFolder(root, current) ? current : 'root'));
      }
    };
    chrome?.storage?.onChanged?.addListener(onChange);
    return () => chrome?.storage?.onChanged?.removeListener(onChange);
  }, []);

  const selectFolder = (id) => {
    setSelectedId(id);
    setDraft(null);
  };

  const startCreate = () => {
    setExpanded((prev) => new Set([...prev, ...getFolderAncestors(tree, selectedId)]));
    setDraft({ value: '', error: '' });
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    const name = (draft?.value || '').trim();
    if (!name || saving) return;
    setSaving(true);
    const node = {
      id: crypto.randomUUID?.() || `f-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      children: []
    };
    const nextRoot = appendFolder(tree, selectedId, node);
    await saveHistoryTree(nextRoot.children);
    setTree(nextRoot);
    setSelectedId(node.id);
    setExpanded(new Set(getFolderAncestors(nextRoot, node.id)));
    setDraft(null);
    setSaving(false);
  };

  const visibleItems = selectedId === 'root'
    ? items
    : items.filter((item) => item.folderId === selectedId);

  useEffect(() => {
    setSelected((prev) => {
      const urls = new Set(visibleItems.map((it) => it.url));
      const next = new Set([...prev].filter((url) => urls.has(url)));
      return next.size === prev.size ? prev : next;
    });
  }, [visibleItems]);

  const toggleSelect = (url) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const allChecked = visibleItems.length > 0 && selected.size === visibleItems.length;
  const partialChecked = selected.size > 0 && !allChecked;

  useEffect(() => {
    if (toggleAllRef.current) toggleAllRef.current.indeterminate = partialChecked;
  }, [partialChecked]);

  const invertSelection = () => {
    setSelected((prev) => new Set(visibleItems.filter((it) => !prev.has(it.url)).map((it) => it.url)));
  };

  const showNotice = (message) => {
    setNotice(message);
    setTimeout(() => setNotice((current) => (current === message ? '' : current)), 2500);
  };

  const downloadSelected = async () => {
    const chosen = items.filter((it) => selected.has(it.url));
    if (!chosen.length) return;
    const { failed } = await downloadItems(chosen);
    if (failed) showNotice(`${failed} 张图片下载失败`);
  };

  const downloadOne = async (item) => {
    const { failed } = await downloadItems([item]);
    if (failed) showNotice('下载失败');
  };

  const saveAsOne = async (item) => {
    try {
      await saveAsItem(item);
    } catch (err) {
      showNotice('另存为失败');
    }
  };

  const showQr = (item, button) => {
    try {
      const src = qrDataUrl(item.url);
      const rect = button.getBoundingClientRect();
      setQr({
        src,
        x: Math.max(12, Math.min(rect.left, window.innerWidth - 216)),
        y: Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 240))
      });
    } catch (err) {
      showNotice(err?.message || '二维码生成失败');
    }
  };

  const remove = async (url) => {
    setItems(await removeHistory(url));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(url);
      return next;
    });
  };

  return (
    <div className="ii-root flex min-h-screen bg-grouped font-sans text-label">
      <aside className="flex w-[200px] shrink-0 flex-col border-r border-separator/[0.08] bg-sidebar">
        <FileTree
          nodes={tree}
          selectedId={selectedId}
          expanded={expanded}
          onExpandedChange={setExpanded}
          onSelect={selectFolder}
          large
          headerExtra={(
            <button
              type="button"
              aria-label="新建目录"
              title="新建目录"
              onClick={startCreate}
              className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-secondary transition-colors hover:bg-sidebar-accent/[0.06] hover:text-label"
            >
              <PlusIcon className="h-[14px] w-[14px]" />
            </button>
          )}
          draft={draft ? {
            parentId: selectedId,
            value: draft.value,
            error: draft.error,
            onChange: (value) => setDraft((current) => (current ? { ...current, value, error: '' } : null)),
            onSubmit: submitCreate,
            onCancel: () => setDraft(null)
          } : null}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-[52px] items-center justify-between border-b border-separator/[0.08] bg-surface/95 px-[20px] backdrop-blur-md">
          <div className="flex items-center gap-[10px]">
            <h1 className="text-[16px] font-semibold tracking-tight">已存图片</h1>
            {selected.size > 0 && (
              <span className="rounded-full bg-blue/10 px-[8px] py-[2px] text-[12px] font-medium tabular-nums text-blue">
                {selected.size}
              </span>
            )}
          </div>
          {items.length > 0 && (
            <div className="flex items-center gap-[6px]">
              <label className="flex cursor-pointer items-center gap-[6px] text-[12px] text-secondary">
                <input
                  ref={toggleAllRef}
                  type="checkbox"
                  checked={allChecked}
                  onChange={invertSelection}
                  className="h-[16px] w-[16px] cursor-pointer accent-blue"
                />
                <span>全选|反选</span>
              </label>
              <button
                type="button"
                disabled={!selected.size}
                onClick={downloadSelected}
                className="flex h-[30px] items-center gap-[6px] rounded-[8px] bg-blue px-[11px] text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <DownloadIcon className="h-[15px] w-[15px]" />
                下载
              </button>
            </div>
          )}
        </header>

        {visibleItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-[14px] text-secondary/60">
            <div className="flex size-[72px] items-center justify-center rounded-[18px] border border-separator/10 bg-grouped">
              <ImagePlaceholderIcon className="h-[36px] w-[36px]" />
            </div>
            <span className="text-[14px] text-secondary">暂无图片</span>
          </div>
        ) : (
          <div className="columns-2 gap-[14px] p-[20px] sm:columns-3 md:columns-4 lg:columns-5">
            {visibleItems.map((item) => (
              <ImageCard
                key={item.url}
                item={item}
                checked={selected.has(item.url)}
                onToggle={toggleSelect}
                onRemove={remove}
                onDownload={downloadOne}
                onSaveAs={saveAsOne}
                onQr={showQr}
              />
            ))}
          </div>
        )}
      </div>

      {notice && (
        <div className="fixed bottom-[20px] left-1/2 z-30 -translate-x-1/2 rounded-[8px] bg-[#b06a62]/95 px-[14px] py-[7px] text-[12px] text-white shadow-lg">
          {notice}
        </div>
      )}

      {qr && (
        <>
          <div className="fixed inset-0 z-30 bg-black/10 backdrop-blur-[2px]" onClick={() => setQr(null)} />
          <div
            className="fixed z-40 flex flex-col items-center gap-[10px] rounded-[14px] bg-surface/95 p-[14px] shadow-[0_24px_80px_rgba(0,0,0,0.18)] ring-1 ring-separator/10 backdrop-blur-xl"
            style={{ left: qr.x, top: qr.y }}
          >
            <img src={qr.src} alt="二维码" className="h-[180px] w-[180px] rounded-[8px] border border-separator/10" />
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setQr(null)}
              className="absolute -right-[10px] -top-[10px] flex h-[24px] w-[24px] items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/40"
            >
              <CloseIcon className="h-[12px] w-[12px]" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
