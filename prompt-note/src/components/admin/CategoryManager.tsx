import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';

export interface CategoryItem {
  id: string;
  name: string;
  sortOrder: number;
  usageCount: number;
}

interface CategoryManagerProps {
  token: string;
  onClose: () => void;
  onChanged?: () => void;
}

export function CategoryManager({ token, onClose, onChanged }: CategoryManagerProps) {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/categories')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CategoryItem[]>;
      })
      .then(setCategories)
      .catch(() => toast.error('加载分类失败'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
      toast.success('分类已添加');
      setNewName('');
      load();
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '添加失败');
    } finally {
      setSaving(false);
    }
  };

  const startRename = (cat: CategoryItem) => {
    setRenamingId(cat.id);
    setRenameValue(cat.name);
  };

  const handleRename = async (cat: CategoryItem) => {
    const name = renameValue.trim();
    if (!name) {
      toast.error('分类名称不能为空');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(cat.id)}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ name }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '重命名失败');
      toast.success('分类已更新，相关卡片标签已同步');
      setRenamingId(null);
      load();
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '重命名失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '删除失败');
      toast.success('分类已删除，相关卡片标签已改为「未分类」');
      setDeleteTarget(null);
      load();
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败');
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
        className="relative z-10 w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-[24px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)] p-6 sm:p-7"
      >
        <div className="flex items-start justify-between mb-5">
          <h2 className="text-[20px] font-bold text-[#1D1D1F]">分类管理</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 新增分类 */}
        <div className="flex items-center gap-2 mb-5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="分类名称"
            maxLength={20}
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#F5F5F7] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            添加
          </button>
        </div>

        {/* 分类列表 */}
        {loading ? (
          <div className="py-10 text-center text-[13px] text-[#86868B]">加载中…</div>
        ) : (
          <div className="space-y-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#F5F5F7]/70 border border-black/[0.03]"
              >
                {renamingId === cat.id ? (
                  <>
                    <input
                      autoFocus
                      value={renameValue}
                      maxLength={20}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleRename(cat)}
                      className="flex-1 h-9 px-3 rounded-lg bg-white text-[13px] border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                    />
                    <button
                      type="button"
                      onClick={() => handleRename(cat)}
                      disabled={saving}
                      className="h-8 w-8 rounded-lg hover:bg-[#E8F3FF] text-[#0071E3] flex items-center justify-center cursor-pointer"
                      title="保存"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingId(null)}
                      className="h-8 w-8 rounded-lg hover:bg-white text-[#86868B] flex items-center justify-center cursor-pointer"
                      title="取消"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-[13px] font-medium text-[#1D1D1F]">{cat.name}</span>
                    <span className="text-[12px] text-[#AEAEB2] tabular-nums">
                      {cat.usageCount} 张卡片
                    </span>
                    <button
                      type="button"
                      onClick={() => startRename(cat)}
                      className="h-8 w-8 rounded-lg hover:bg-white text-[#6E6E73] hover:text-[#0071E3] flex items-center justify-center cursor-pointer"
                      title="重命名"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      className="h-8 w-8 rounded-lg hover:bg-[#FFF0F0] text-[#FF3B30] flex items-center justify-center cursor-pointer"
                      title="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

      </motion.div>

      {/* 删除确认 */}
      {deleteTarget && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/25" onClick={() => setDeleteTarget(null)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-sm rounded-[20px] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.2)] p-6"
          >
            <h3 className="text-[17px] font-bold text-[#1D1D1F]">确认删除分类？</h3>
            <p className="mt-2 text-[13px] text-[#6E6E73] leading-[1.6]">
              即将删除「{deleteTarget.name}」。
              {deleteTarget.usageCount > 0
                ? `当前有 ${deleteTarget.usageCount} 张卡片使用该分类，删除后这些卡片的标签会显示为「未分类」。`
                : '当前没有卡片使用该分类。'}
            </p>
            <div className="flex justify-end gap-3 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-[13px] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="px-5 py-2.5 rounded-full bg-[#FF3B30] text-white text-[13px] font-medium disabled:opacity-60 cursor-pointer"
              >
                {saving ? '删除中…' : '确认删除'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
