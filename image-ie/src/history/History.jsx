import { useEffect, useState } from 'react';
import { clearHistory, getHistory, removeHistory } from '../lib/chrome';
import { CloseIcon, ImagePlaceholderIcon, TrashIcon } from '../shared/icons';

export default function History() {
  const [items, setItems] = useState([]);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    console.log('[image-ie][history] mount, loading list');
    getHistory().then((list) => {
      console.log('[image-ie][history] loaded list:', list);
      setItems(list);
    });
    const onChange = (changes, area) => {
      if (area !== 'local' || !changes.browserImageHistory) return;
      const list = Array.isArray(changes.browserImageHistory.newValue) ? changes.browserImageHistory.newValue : [];
      console.log('[image-ie][history] storage changed list:', list);
      setItems(list);
    };
    chrome?.storage?.onChanged?.addListener(onChange);
    return () => chrome?.storage?.onChanged?.removeListener(onChange);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setPreview(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const remove = async (url) => {
    setItems(await removeHistory(url));
    setPreview((current) => (current?.url === url ? null : current));
  };

  const clear = async () => {
    setItems(await clearHistory());
    setPreview(null);
  };

  return (
    <div className="ii-root min-h-screen bg-grouped font-sans text-label">
      <header className="sticky top-0 z-10 flex h-[52px] items-center justify-between border-b border-separator/[0.08] bg-surface px-[20px]">
        <div className="flex items-center gap-[10px]">
          <h1 className="text-[15px] font-semibold">已存图片</h1>
          <span className="rounded-full bg-grouped px-[8px] py-[2px] text-[12px] tabular-nums text-secondary">{items.length}</span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="flex h-[30px] items-center gap-[6px] rounded-[8px] px-[10px] text-[12px] text-secondary transition-colors hover:bg-grouped hover:text-label"
          >
            <TrashIcon className="h-[15px] w-[15px]" />
            清空
          </button>
        )}
      </header>

      {items.length === 0 ? (
        <div className="flex h-[calc(100vh-52px)] items-center justify-center text-secondary/40">
          <ImagePlaceholderIcon className="h-[72px] w-[72px]" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-[10px] p-[16px] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <div key={item.url} className="group relative aspect-square overflow-hidden rounded-[10px] border border-separator/[0.08] bg-surface">
              <button
                type="button"
                onClick={() => setPreview(item)}
                className="block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue/70"
              >
                <img src={item.url} alt="" className="block h-full w-full object-cover" />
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
          ))}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/80 p-[32px]"
          onClick={() => setPreview(null)}
        >
          <div className="absolute right-[20px] top-[20px] flex gap-[8px]">
            <button
              type="button"
              aria-label="删除"
              onClick={(e) => {
                e.stopPropagation();
                remove(preview.url);
              }}
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <TrashIcon className="h-[17px] w-[17px]" />
            </button>
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setPreview(null)}
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <CloseIcon className="h-[17px] w-[17px]" />
            </button>
          </div>
          <img
            src={preview.url}
            alt=""
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full rounded-[8px] object-contain"
          />
        </div>
      )}
    </div>
  );
}
