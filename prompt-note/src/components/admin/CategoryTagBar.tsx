import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { CategoryItem } from './CategoryManager';

interface CategoryTagBarProps {
  token: string;
  categories: CategoryItem[];
  totalCount: number;
  uncategorizedCount: number;
  activeCategory: string | null;
  onSelect: (name: string | null) => void;
  onChanged: () => void;
}

type Tag = {
  key: string;
  name: string;
  count: number;
  managed: boolean;
  category?: CategoryItem;
};

const CHIP_GAP = 8;

export function CategoryTagBar({
  token,
  categories,
  totalCount,
  uncategorizedCount,
  activeCategory,
  onSelect,
  onChanged,
}: CategoryTagBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(99);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  const tags = useMemo<Tag[]>(
    () => [
      { key: '__all__', name: '全部', count: totalCount, managed: false },
      ...categories
        .filter((c) => c.name !== '未分类')
        .map((c) => ({ key: c.id, name: c.name, count: c.usageCount, managed: true, category: c })),
      { key: '__uncat__', name: '未分类', count: uncategorizedCount, managed: false },
    ],
    [categories, totalCount, uncategorizedCount]
  );

  const recompute = useCallback(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    const controls = controlsRef.current;
    if (!container || !measure || !controls) return;
    const chips = Array.from(measure.children) as HTMLElement[];
    const available = container.clientWidth - controls.offsetWidth - CHIP_GAP;
    let used = 0;
    let count = 0;
    for (const chip of chips) {
      const width = chip.getBoundingClientRect().width;
      if (count > 0 && used + CHIP_GAP + width > available) break;
      used += (count > 0 ? CHIP_GAP : 0) + width;
      count += 1;
    }
    setVisibleCount(Math.max(1, count));
  }, []);

  useLayoutEffect(() => {
    recompute();
  }, [recompute, tags.length, expanded, adding]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => recompute());
    observer.observe(container);
    return () => observer.disconnect();
  }, [recompute]);

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const handleAdd = async () => {
    const name = newName.trim();
    if (!name) {
      toast.error('请输入分类名称');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '添加失败');
      toast.success('标签已添加');
      setNewName('');
      setAdding(false);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '添加失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: CategoryItem) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(cat.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '删除失败');
      toast.success('标签已删除，相关卡片分类已更新');
      if (activeCategory === cat.name) onSelect(null);
      setConfirmId(null);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败');
    } finally {
      setSaving(false);
    }
  };

  const hiddenCount = Math.max(0, tags.length - visibleCount);
  const shown = expanded ? tags : tags.slice(0, visibleCount);
  const toggleVisible = expanded || hiddenCount > 0;

  const isActive = (tag: Tag) =>
    tag.key === '__all__'
      ? activeCategory === null
      : tag.key === '__uncat__'
        ? activeCategory === '未分类'
        : activeCategory === tag.name;

  const chipClass = (tag: Tag, forMeasure = false) =>
    [
      'inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] whitespace-nowrap shrink-0 select-none',
      forMeasure ? '' : 'cursor-pointer transition-colors',
      isActive(tag)
        ? 'bg-[#1D1D1F] text-white'
        : 'bg-[#F5F5F7] text-[#6E6E73] hover:bg-[#EAEAEF] hover:text-[#1D1D1F]',
    ].join(' ');

  const chipLabel = (tag: Tag) => (
    <>
      <span>{tag.name}</span>
      <span className={isActive(tag) ? 'text-white/60 tabular-nums' : 'text-[#AEAEB2] tabular-nums'}>
        {tag.count}
      </span>
    </>
  );

  return (
    <div
      ref={containerRef}
      className="rounded-[20px] bg-white border border-black/[0.05] p-4 mb-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
    >
      <div className="flex items-center gap-2">
        <div className={`flex min-w-0 flex-1 gap-2 ${expanded ? 'flex-wrap' : 'flex-nowrap'}`}>
          {shown.map((tag) => (
            <div key={tag.key} className="group relative shrink-0">
              <button
                type="button"
                onClick={() => onSelect(tag.key === '__all__' ? null : tag.name)}
                className={chipClass(tag)}
              >
                {chipLabel(tag)}
              </button>

              {tag.managed && tag.category && confirmId !== tag.key && (
                <button
                  type="button"
                  onClick={() => setConfirmId(tag.key)}
                  className="absolute -right-1 -top-1 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF3B30] text-white opacity-0 ring-2 ring-white shadow-sm transition-all hover:scale-110 hover:bg-[#E5342A] cursor-pointer group-hover:opacity-100 group-focus-within:opacity-100"
                  title="删除标签"
                >
                  <X className="w-2.5 h-2.5" strokeWidth={3} />
                </button>
              )}

              {confirmId === tag.key && tag.category && (
                <div className="absolute left-1/2 top-full z-30 mt-2 w-[280px] -translate-x-1/2 rounded-xl border border-black/[0.08] bg-white p-3 shadow-[0_6px_24px_rgba(0,0,0,0.16)]">
                  <p className="text-[12px] leading-[1.6] text-[#1D1D1F]">
                    删除后，仅使用该标签且没有其他分类的卡片会变为「未分类」，其余卡片只移除该标签。是否确认删除？
                  </p>
                  <div className="mt-2.5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="h-7 px-3 rounded-full bg-black/[0.05] text-[#6E6E73] text-[12px] font-medium hover:bg-black/[0.08] cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelete(tag.category!)}
                      className="h-7 px-3 rounded-full bg-[#FF3B30] text-white text-[12px] font-medium disabled:opacity-60 hover:bg-[#E5342A] cursor-pointer"
                    >
                      删除
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          <div ref={measureRef} aria-hidden className="pointer-events-none absolute -z-50 flex gap-2 opacity-0">
            {tags.map((tag) => (
              <span key={tag.key} className={chipClass(tag, true)}>
                {chipLabel(tag)}
              </span>
            ))}
          </div>
        </div>

        <div ref={controlsRef} className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            style={{ visibility: toggleVisible ? 'visible' : 'hidden' }}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-black/10 text-[#1D1D1F] text-[12px] whitespace-nowrap hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          >
            {expanded ? '收起' : `展开${hiddenCount > 0 ? ` ${hiddenCount}` : ''}`}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {adding ? (
            <div className="inline-flex items-center gap-1 h-8 px-2 rounded-full border border-black/10 bg-white">
              <input
                autoFocus
                value={newName}
                maxLength={20}
                placeholder="标签名称"
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAdd();
                  if (e.key === 'Escape') {
                    setAdding(false);
                    setNewName('');
                  }
                }}
                className="w-24 text-[12px] text-[#1D1D1F] placeholder:text-[#AEAEB2] bg-transparent focus:outline-none"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleAdd}
                className="h-6 w-6 rounded-full hover:bg-[#E8F3FF] text-[#0071E3] flex items-center justify-center cursor-pointer"
                title="确认添加"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdding(false);
                  setNewName('');
                }}
                className="h-6 w-6 rounded-full hover:bg-black/[0.05] text-[#86868B] flex items-center justify-center cursor-pointer"
                title="取消"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-dashed border-black/15 text-[#6E6E73] text-[12px] whitespace-nowrap hover:bg-[#F5F5F7] hover:text-[#1D1D1F] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新建标签
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
