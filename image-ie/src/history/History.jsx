import { useEffect, useRef, useState } from 'react';
import {
  getHistory, getHistoryTree, HISTORY_TREE_KEY,
  removeHistory, saveHistory, saveHistoryTree, setHistoryFolder
} from '../lib/chrome';
import { downloadItems, formatBytes, getItemInfo, saveAsItem } from '../lib/download';
import { qrDataUrl } from '../lib/qr';
import FileTree from '../panel/FileTree';
import {
  appendFolder, buildFolderTree, findFolder, getFolderAncestors,
  getFolderIds, removeFolder, renameFolder
} from '../panel/folderTree';
import {
  CheckIcon, CloseIcon, DownloadIcon, ImagePlaceholderIcon, PlusIcon,
  QrCodeIcon, SaveAsIcon, TrashIcon
} from '../shared/icons';

function ImageCard({ item, checked, onToggle, onRemove, onDownload, onSaveAs, onQr, draggable, onDragStart, onDragEnd }) {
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

  const actionButton = 'flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-secondary hover:bg-grouped hover:text-label';

  return (
    <div
      className={`relative mb-[14px] break-inside-avoid overflow-hidden rounded-[12px] bg-surface ${
        checked
          ? 'shadow-[0_0_0_2px_rgb(var(--ii-blue))]'
          : 'shadow-[0_1px_3px_rgba(0,0,0,0.06)]'
      }`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <button
        type="button"
        title={tooltip}
        onClick={() => onToggle(item.url)}
        className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue/70"
      >
        <img src={item.url} alt="" draggable={false} className="block h-auto w-full" />
      </button>
      <button
        type="button"
        aria-label={checked ? '取消选择' : '选择'}
        onClick={() => onToggle(item.url)}
        className={`absolute left-[8px] top-[8px] z-20 flex h-[28px] w-[28px] items-center justify-center rounded-full border ${
          checked ? 'border-transparent bg-blue text-white' : 'border-white/85 bg-black/35 text-transparent backdrop-blur-sm'
        }`}
      >
        <CheckIcon className="h-[15px] w-[15px]" />
      </button>
      <div className="flex items-center justify-between gap-[8px] border-t border-separator/[0.06] px-[10px] py-[8px]">
        <div className="min-w-0 flex-1" title={tooltip}>
          {info?.name && (
            <div className="truncate text-[12px] font-medium text-label">{info.name}</div>
          )}
          {sizeLine && (
            <div className="truncate text-[11px] leading-[16px] tabular-nums text-secondary">{sizeLine}</div>
          )}
          {hostLine && (
            <div className="truncate text-[11px] leading-[16px] text-secondary/60">{hostLine}</div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-[2px]">
          <button type="button" title="下载" aria-label="下载" onClick={() => onDownload(item)} className={actionButton}>
            <DownloadIcon className="h-[14px] w-[14px]" />
          </button>
          <button type="button" title="另存为" aria-label="另存为" onClick={() => onSaveAs(item)} className={actionButton}>
            <SaveAsIcon className="h-[14px] w-[14px]" />
          </button>
          <button type="button" title="二维码" aria-label="二维码" onClick={() => onQr(item)} className={actionButton}>
            <QrCodeIcon className="h-[14px] w-[14px]" />
          </button>
          <button type="button" title="删除" aria-label="删除" onClick={() => onRemove(item.url)} className={`${actionButton} hover:bg-red-500/10 hover:text-red-500`}>
            <TrashIcon className="h-[14px] w-[14px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function History() {
  const [items, setItems] = useState([]);
  const [tree, setTree] = useState(() => buildFolderTree([]));
  const [selectedId, setSelectedId] = useState('root');
  const [expanded, setExpanded] = useState(() => new Set(['root']));
  const [createParentId, setCreateParentId] = useState(null);
  const [folderName, setFolderName] = useState('');
  const [folderError, setFolderError] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState('');
  const [qr, setQr] = useState(null);
  const [dragUrls, setDragUrls] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const dragUrlsRef = useRef(null);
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
  };

  const startCreate = (parentId = selectedId) => {
    setCreateParentId(parentId);
    setFolderName('');
    setFolderError('');
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    const name = folderName.trim();
    if (!name || saving || createParentId == null) return;
    setSaving(true);
    const node = {
      id: crypto.randomUUID?.() || `f-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      children: []
    };
    const nextRoot = appendFolder(tree, createParentId, node);
    try {
      await saveHistoryTree(nextRoot.children);
      setTree(nextRoot);
      setSelectedId(node.id);
      setExpanded(new Set(getFolderAncestors(nextRoot, node.id)));
      setCreateParentId(null);
    } catch (err) {
      setFolderError('创建失败');
    } finally {
      setSaving(false);
    }
  };

  const startRename = (id) => {
    const folder = findFolder(tree, id);
    setRenameTarget(id);
    setRenameValue(folder?.name || '');
    setRenameError('');
  };

  const submitRename = async (e) => {
    e.preventDefault();
    const name = renameValue.trim();
    if (!name || saving || renameTarget == null) return;
    setSaving(true);
    const nextRoot = renameFolder(tree, renameTarget, name);
    try {
      await saveHistoryTree(nextRoot.children);
      setTree(nextRoot);
      setRenameTarget(null);
    } catch (err) {
      setRenameError('重命名失败');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (saving || deleteTarget == null) return;
    setSaving(true);
    const ids = new Set(getFolderIds(tree, deleteTarget));
    const nextRoot = removeFolder(tree, deleteTarget);
    const nextItems = items.map((item) => (ids.has(item.folderId) ? { ...item, folderId: null } : item));
    try {
      await saveHistoryTree(nextRoot.children);
      if (items.some((item) => ids.has(item.folderId))) await saveHistory(nextItems);
      setTree(nextRoot);
      setItems(nextItems);
      setSelectedId((current) => (ids.has(current) ? 'root' : current));
      setExpanded((prev) => new Set([...prev].filter((id) => !ids.has(id))));
      setDeleteTarget(null);
    } catch (err) {
      showNotice('删除失败');
    } finally {
      setSaving(false);
    }
  };

  const visibleItems = selectedId === 'root'
    ? items.filter((item) => !item.folderId)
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

  const startDrag = (item) => (e) => {
    const urls = selected.has(item.url) ? [...selected] : [item.url];
    dragUrlsRef.current = urls;
    setDragUrls(urls);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-image-ie-urls', JSON.stringify(urls));
    e.dataTransfer.setData('text/plain', urls.join('\n'));
  };

  const endDrag = () => {
    dragUrlsRef.current = null;
    setDragUrls(null);
  };

  const moveToFolder = async (folderId) => {
    const urls = dragUrlsRef.current;
    if (!urls?.length) return;
    dragUrlsRef.current = null;
    setDragUrls(null);
    try {
      const next = await setHistoryFolder(urls, folderId === 'root' ? null : folderId);
      setItems(next);
      setSelected((prev) => {
        const moved = new Set(urls);
        return new Set([...prev].filter((url) => !moved.has(url)));
      });
    } catch (err) {
      showNotice('移动失败');
    }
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

  const showQr = (item) => {
    try {
      const src = qrDataUrl(item.url);
      setQr({ src });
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

  const startResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (ev) => {
      const max = Math.max(160, Math.min(640, window.innerWidth - 320));
      setSidebarWidth(Math.max(160, Math.min(max, startWidth + ev.clientX - startX)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className="ii-root flex min-h-screen bg-grouped font-sans text-label">
      <aside style={{ width: sidebarWidth }} className="relative flex shrink-0 flex-col border-r border-separator/[0.08] bg-sidebar">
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
              onClick={() => startCreate()}
              className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-secondary transition-colors hover:bg-sidebar-accent/[0.06] hover:text-label"
            >
              <PlusIcon className="h-[14px] w-[14px]" />
            </button>
          )}
          onCreateChild={startCreate}
          onRename={startRename}
          onDelete={setDeleteTarget}
          dragActive={!!dragUrls}
          onDropImages={moveToFolder}
        />
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="调整侧边栏宽度"
          onMouseDown={startResize}
          className="absolute bottom-0 right-[-2px] top-0 z-10 w-[5px] cursor-col-resize hover:bg-blue/30"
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
                draggable
                onDragStart={startDrag(item)}
                onDragEnd={endDrag}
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

      {createParentId != null && (
        <>
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/15 backdrop-blur-[3px]" onClick={() => setCreateParentId(null)} />
          <form
            onSubmit={submitCreate}
            onKeyDown={(e) => { if (e.key === 'Escape') setCreateParentId(null); }}
            className="fixed left-1/2 top-1/2 z-40 flex w-[300px] -translate-x-1/2 -translate-y-1/2 flex-col gap-[12px] rounded-[16px] bg-surface/95 p-[20px] shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-separator/10 backdrop-blur-xl"
          >
            <div className="text-[14px] font-semibold text-label">新建目录</div>
            <input
              autoFocus
              required
              maxLength={80}
              value={folderName}
              onChange={(e) => { setFolderName(e.target.value); setFolderError(''); }}
              placeholder="目录名称"
              aria-label="目录名称"
              className="h-[32px] w-full rounded-[7px] border border-blue/70 bg-surface px-[8px] text-[13px] text-label outline-none"
            />
            {folderError && <span className="break-all text-[11px] text-red-500">{folderError}</span>}
            <div className="flex justify-end gap-[8px]">
              <button
                type="button"
                onClick={() => setCreateParentId(null)}
                className="h-[30px] rounded-[8px] px-[12px] text-[12px] text-secondary transition-colors hover:bg-grouped"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving || !folderName.trim()}
                className="h-[30px] rounded-[8px] bg-blue px-[12px] text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                确定
              </button>
            </div>
          </form>
        </>
      )}

      {renameTarget != null && (
        <>
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/15 backdrop-blur-[3px]" onClick={() => setRenameTarget(null)} />
          <form
            onSubmit={submitRename}
            onKeyDown={(e) => { if (e.key === 'Escape') setRenameTarget(null); }}
            className="fixed left-1/2 top-1/2 z-40 flex w-[300px] -translate-x-1/2 -translate-y-1/2 flex-col gap-[12px] rounded-[16px] bg-surface/95 p-[20px] shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-separator/10 backdrop-blur-xl"
          >
            <div className="text-[14px] font-semibold text-label">重命名目录</div>
            <input
              autoFocus
              required
              maxLength={80}
              value={renameValue}
              onChange={(e) => { setRenameValue(e.target.value); setRenameError(''); }}
              placeholder="目录名称"
              aria-label="目录名称"
              className="h-[32px] w-full rounded-[7px] border border-blue/70 bg-surface px-[8px] text-[13px] text-label outline-none"
            />
            {renameError && <span className="break-all text-[11px] text-red-500">{renameError}</span>}
            <div className="flex justify-end gap-[8px]">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="h-[30px] rounded-[8px] px-[12px] text-[12px] text-secondary hover:bg-grouped"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving || !renameValue.trim()}
                className="h-[30px] rounded-[8px] bg-blue px-[12px] text-[12px] font-medium text-white hover:opacity-90 disabled:opacity-40"
              >
                确定
              </button>
            </div>
          </form>
        </>
      )}

      {deleteTarget != null && (
        <>
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/15 backdrop-blur-[3px]" onClick={() => setDeleteTarget(null)} />
          <div className="fixed left-1/2 top-1/2 z-40 flex w-[300px] -translate-x-1/2 -translate-y-1/2 flex-col gap-[16px] rounded-[16px] bg-surface/95 p-[20px] shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-separator/10 backdrop-blur-xl">
            <div className="truncate text-[14px] font-semibold text-label">删除目录「{findFolder(tree, deleteTarget)?.name || ''}」</div>
            <div className="flex justify-end gap-[8px]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-[30px] rounded-[8px] px-[12px] text-[12px] text-secondary hover:bg-grouped"
              >
                取消
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDelete}
                className="h-[30px] rounded-[8px] bg-[#b06a62] px-[12px] text-[12px] font-medium text-white hover:opacity-90 disabled:opacity-40"
              >
                删除
              </button>
            </div>
          </div>
        </>
      )}

      {qr && (
        <>
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/15 backdrop-blur-[3px]" onClick={() => setQr(null)} />
          <div className="fixed left-1/2 top-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[12px] rounded-[16px] bg-surface/95 p-[20px] shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-separator/10 backdrop-blur-xl">
            <img src={qr.src} alt="二维码" className="h-[200px] w-[200px] rounded-[10px] border border-separator/10" />
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setQr(null)}
              className="absolute -right-[12px] -top-[12px] flex h-[28px] w-[28px] items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-colors hover:bg-black/50"
            >
              <CloseIcon className="h-[14px] w-[14px]" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
