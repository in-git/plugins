import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useHomeSections } from '../../context/HomeSectionContext';
import { HomeSection } from '../../types/prompt';

interface HomeSectionManagerProps {
  token: string;
  categories: string[];
  onClose: () => void;
  onChanged?: () => void;
}

/** 「未分类」卡片可绑定到任意栏目 */
const UNCATEGORIZED_LABEL = '未分类';

/** 首页栏目配置：每个栏目可绑定多个标签，一个标签只能归属一个栏目 */
export function HomeSectionManager({
  token,
  categories,
  onClose,
  onChanged,
}: HomeSectionManagerProps) {
  const { sections, notifySectionsChanged } = useHomeSections();
  const [draft, setDraft] = useState<HomeSection[]>(sections);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(sections);
  }, [sections]);

  const selectableCategories = useMemo(
    // 「未分类」不是后台分类表里的分类，但它可以绑定到栏目，用来收纳无归属卡片
    () => [...categories.filter((c) => Boolean(c) && c !== UNCATEGORIZED_LABEL), UNCATEGORIZED_LABEL],
    [categories]
  );

  const updateItem = useCallback((index: number, patch: Partial<HomeSection>) => {
    setDraft((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }, []);

  const moveItem = useCallback((index: number, delta: number) => {
    setDraft((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const addItem = () => {
    const id = `section-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraft((prev) => [
      ...prev,
      { id, name: '', category: '', categories: [], sortOrder: prev.length },
    ]);
  };

  const removeItem = (index: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== index));
  };

  /** 勾选标签：先从其他栏目移除（一个标签只属一个栏目），再加入当前栏目 */
  const toggleTag = (index: number, tag: string) => {
    setDraft((prev) =>
      prev.map((item, i) => {
        const own = item.categories ?? [];
        if (i === index) {
          const next = own.includes(tag)
            ? own.filter((name) => name !== tag)
            : [...own, tag];
          return { ...item, categories: next, category: next[0] ?? '' };
        }
        if (!own.includes(tag)) return item;
        const next = own.filter((name) => name !== tag);
        return { ...item, categories: next, category: next[0] ?? '' };
      })
    );
  };

  /** 各标签当前归属的栏目名，用于提示「该标签将从其它栏目移入」 */
  const tagOwner = useMemo(() => {
    const owners = new Map<string, string>();
    draft.forEach((section) => {
      (section.categories ?? []).forEach((tag) => {
        if (!owners.has(tag)) owners.set(tag, section.name || '未命名栏目');
      });
    });
    return owners;
  }, [draft]);

  const unassignedTags = useMemo(
    () => selectableCategories.filter((tag) => !tagOwner.has(tag)),
    [selectableCategories, tagOwner]
  );

  const handleSave = async () => {
    for (let i = 0; i < draft.length; i++) {
      if (!draft[i].name.trim()) {
        toast.error(`第 ${i + 1} 个栏目名称不能为空`);
        return;
      }
      if (!(draft[i].categories ?? []).length) {
        toast.error(`第 ${i + 1} 个栏目需至少绑定一个标签`);
        return;
      }
    }
    setSaving(true);
    try {
      const res = await fetch('/api/home-sections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          sections: draft.map((s, i) => ({
            id: s.id,
            name: s.name.trim(),
            categories: s.categories ?? [],
            sortOrder: i,
            ...(s.createdAt ? { createdAt: s.createdAt } : {}),
          })),
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '保存失败');
      await notifySectionsChanged();
      toast.success('首页栏目配置已保存');
      onChanged?.();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-md" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative z-10 w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-[24px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)] p-6 sm:p-7"
      >
        <div className="flex items-start justify-between mb-5">
          <h2 className="text-[20px] font-bold text-[#1D1D1F]">首页栏目配置</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mb-5 text-[12px] text-[#86868B] leading-[1.6]">
          每个栏目（专题）可绑定多个标签，前台首页按栏目顺序展示这些标签下的代表卡片（推荐优先，最多 6 张）。
          一个标签只能归属一个栏目，把标签勾到别的栏目会自动从原栏目移出。
        </p>

        <div className="space-y-3">
          {draft.map((section, index) => {
            const ownTags = section.categories ?? [];
            const availableTags = selectableCategories.filter((tag) => !ownTags.includes(tag));
            return (
              <div
                key={section.id}
                className="rounded-2xl border border-black/[0.07] bg-[#FAFAFC] p-3"
              >
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveItem(index, -1)}
                      disabled={index === 0}
                      aria-label="上移栏目"
                      className="h-5 w-6 rounded hover:bg-black/[0.06] text-[#86868B] disabled:opacity-30 cursor-pointer flex items-center justify-center"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 1)}
                      disabled={index === draft.length - 1}
                      aria-label="下移栏目"
                      className="h-5 w-6 rounded hover:bg-black/[0.06] text-[#86868B] disabled:opacity-30 cursor-pointer flex items-center justify-center"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={section.name}
                    onChange={(e) => updateItem(index, { name: e.target.value })}
                    placeholder="栏目名称"
                    maxLength={20}
                    className="flex-1 min-w-[120px] h-10 rounded-xl bg-white border border-black/[0.08] px-3 text-[13px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) toggleTag(index, e.target.value);
                    }}
                    aria-label={`${section.name || '栏目'} 添加标签`}
                    className="h-10 rounded-xl bg-white border border-black/[0.08] px-3 text-[13px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                  >
                    <option value="">＋ 添加标签</option>
                    {availableTags.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                        {tagOwner.has(tag) ? `（现属「${tagOwner.get(tag)}」）` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    aria-label="删除栏目"
                    title="删除栏目"
                    className="h-9 w-9 rounded-xl hover:bg-[#FFF0F0] text-[#FF3B30] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {ownTags.length === 0 ? (
                    <span className="text-[12px] text-[#AEAEB2]">尚未绑定标签</span>
                  ) : (
                    ownTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(index, tag)}
                        title="点击移出该栏目"
                        className="inline-flex items-center gap-1 rounded-full bg-[#1D1D1F] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-black cursor-pointer"
                      >
                        {tag}
                        <X className="w-3 h-3" />
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={addItem}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] px-4 py-2 text-[13px] font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          新增栏目
        </button>

        {unassignedTags.length > 0 && (
          <p className="mt-4 text-[12px] text-[#86868B] leading-[1.6]">
            未归类标签：{unassignedTags.join('、')}（可在任意栏目中勾选）
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-black/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full text-[13px] font-medium text-[#6E6E73] hover:bg-[#F5F5F7] cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
          >
            {saving ? '保存中…' : '保存配置'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
