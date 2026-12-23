import { useEffect, useState } from 'react';
import {
  getHistory, getHistoryTree, HISTORY_TREE_KEY,
  removeHistory, saveHistoryTree
} from '../lib/chrome';
import { downloadItems } from '../lib/download';
import FileTree from '../panel/FileTree';
import { appendFolder, buildFolderTree, findFolder, getFolderAncestors } from '../panel/folderTree';
import { CheckIcon, CloseIcon, DownloadIcon, ImagePlaceholderIcon, PlusIcon, TrashIcon } from '../shared/icons';

export default function History() {
  const [items, setItems] = useState([]);
  const [tree, setTree] = useState(() => buildFolderTree([]));
  const [selectedId, setSelectedId] = useState('root');
  const [expanded, setExpanded] = useState(() => new Set(['root']));
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [notice, setNotice] = useState('');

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

  useEffect(() => {
    setSelected((prev) => {
      const urls = new Set(items.map((it) => it.url));
      const next = new Set([...prev].filter((url) => urls.has(url)));
      return next.size === prev.size ? prev : next;
    });
  }, [items]);

  const toggleSelect = (url) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(items.map((it) => it.url)));
  };

  const invertSelection = () => {
    setSelected((prev) => new Set(items.filter((it) => !prev.has(it.url)).map((it) => it.url)));
  };

  const downloadSelected = async () => {
    const chosen = items.filter((it) => selected.has(it.url));
    if (!chosen.length) return;
    const { failed } = await downloadItems(chosen);
    if (failed) {
      setNotice(`${failed} 张图片下载失败`);
      setTimeout(() => setNotice(''), 2500);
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
      <aside className="flex w-[240px] shrink-0 flex-col border-r border-separator/[0.08] bg-surface">
        <FileTree
          nodes={tree}
          selectedId={selectedId}
          expanded={expanded}
          onExpandedChange={setExpanded}
          onSelect={selectFolder}
          headerExtra={(
            <button
              type="button"
              aria-label="新建目录"
              title="新建目录"
              onClick={startCreate}
              className="flex h-[20px] w-[20px] items-center justify-center rounded text-secondary transition-colors hover:bg-grouped hover:text-label"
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
        <header className="sticky top-0 z-10 flex h-[52px] items-center justify-between border-b border-separator/[0.08] bg-surface px-[20px]">
          <div className="flex items-center gap-[10px]">
            <h1 className="text-[15px] font-semibold">已存图片</h1>
            <span className="rounded-full bg-grouped px-[8px] py-[2px] text-[12px] tabular-nums text-secondary">
              {selected.size}
            </span>
          </div>
          {items.length > 0 && (
            <div className="flex items-center gap-[6px]">
              <button
                type="button"
                onClick={selectAll}
                className="flex h-[30px] items-center rounded-[8px] px-[10px] text-[12px] text-secondary transition-colors hover:bg-grouped hover:text-label"
              >
                全选
              </button>
              <button
                type="button"
                onClick={invertSelection}
                className="flex h-[30px] items-center rounded-[8px] px-[10px] text-[12px] text-secondary transition-colors hover:bg-grouped hover:text-label"
              >
                反选
              </button>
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

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-secondary/40">
            <ImagePlaceholderIcon className="h-[72px] w-[72px]" />
          </div>
        ) : (
          <div className="columns-2 gap-[10px] p-[16px] sm:columns-3 md:columns-4 lg:columns-5">
            {items.map((item) => {
              const checked = selected.has(item.url);
              return (
                <div
                  key={item.url}
                  className={`group relative mb-[10px] break-inside-avoid overflow-hidden rounded-[10px] border bg-surface ${
                    checked ? 'border-blue ring-2 ring-blue/40' : 'border-separator/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.url)}
                    className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue/70"
                  >
                    <img src={item.url} alt="" className="block h-auto w-full" />
                  </button>
                  <button
                    type="button"
                    aria-label={checked ? '取消选择' : '选择'}
                    onClick={() => toggleSelect(item.url)}
                    className={`absolute left-[6px] top-[6px] flex h-[22px] w-[22px] items-center justify-center rounded-full border transition-colors ${
                      checked ? 'border-blue bg-blue text-white' : 'border-white/80 bg-black/35 text-transparent'
                    }`}
                  >
                    <CheckIcon className="h-[13px] w-[13px]" />
                  </button>
                  <button
                    type="button"
                    aria-label="删除"
                    onClick={() => remove(item.url)}
                    className="absolute right-[6px] top-[6px] flex h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity hover:bg-black/75 group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <CloseIcon className="h-[12px] w-[12px]" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {notice && (
        <div className="fixed bottom-[20px] left-1/2 z-30 -translate-x-1/2 rounded-[8px] bg-[#b06a62]/95 px-[14px] py-[7px] text-[12px] text-white shadow-lg">
          {notice}
        </div>
      )}

    </div>
  );
}
