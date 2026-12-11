import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useCategories } from '../context/CategoryContext';

export function MyCategoriesPage({ inline = false }: { inline?: boolean }) {
  const {
    categories,
    userCategoryItems,
    selectableCategories,
    addUserCategory,
    renameUserCategory,
    deleteUserCategory,
    reorderUserCategories,
    refreshUserCategories,
  } = useCategories();

  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredUserCategories = useMemo(
    () => userCategoryItems.filter((item) => item.name.toLowerCase().includes(normalizedQuery)),
    [userCategoryItems, normalizedQuery]
  );
  const matchedSystemCategories = useMemo(
    () =>
      isSearching
        ? categories.filter((name) => name.toLowerCase().includes(normalizedQuery))
        : [],
    [categories, isSearching, normalizedQuery]
  );

  useEffect(() => {
    void refreshUserCategories();
  }, [refreshUserCategories]);

  const closeAddModal = () => {
    setShowAddModal(false);
    setNewName('');
  };

  const handleAdd = async () => {
    const value = newName.trim();
    if (!value) {
      toast.error('请输入分类名称');
      return;
    }
    if (selectableCategories.includes(value)) {
      toast.error('该分类已存在');
      return;
    }
    setSaving(true);
    try {
      await addUserCategory(value);
      closeAddModal();
      toast.success(`分类「${value}」已创建`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '创建分类失败');
    } finally {
      setSaving(false);
    }
  };

  const handleRename = async (id: string) => {
    const value = editingName.trim();
    if (!value) {
      toast.error('请输入分类名称');
      return;
    }
    setBusy(true);
    try {
      await renameUserCategory(id, value);
      setEditingId(null);
      setEditingName('');
      toast.success('分类已重命名');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '重命名失败');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string, categoryName: string) => {
    if (!window.confirm(`删除分类「${categoryName}」？该标签会从你的卡片上移除，此操作不可撤销。`)) {
      return;
    }
    setBusy(true);
    try {
      await deleteUserCategory(id);
      toast.success('分类已删除');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: number) => {
    const target = index + delta;
    if (busy || target < 0 || target >= userCategoryItems.length) return;
    const next = [...userCategoryItems];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    try {
      await reorderUserCategories(next.map((item) => item.id));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '排序失败');
    } finally {
      setBusy(false);
    }
  };

  const handleReorder = async (sourceId: string, targetId: string) => {
    if (isSearching || busy || sourceId === targetId) return;
    const from = userCategoryItems.findIndex((item) => item.id === sourceId);
    const to = userCategoryItems.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...userCategoryItems];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setBusy(true);
    try {
      await reorderUserCategories(next.map((item) => item.id));
      toast.success('分类顺序已更新');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '排序失败');
    } finally {
      setBusy(false);
      setDraggingId(null);
      setDragOverId(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={inline ? 'w-full' : 'page-container w-full py-6 sm:py-8'}
    >
      <div
        className={
          inline
            ? 'mb-4 flex flex-wrap items-end justify-between gap-3'
            : 'mb-6 flex flex-wrap items-end justify-between gap-4'
        }
      >
        {!inline && (
          <div>
            <Link
              to="/myprompts"
              className="inline-flex items-center gap-1 text-[12px] text-[#86868B] hover:text-[#1D1D1F] transition-colors mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回我的提示词
            </Link>
            <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
              我的分类
            </h1>
            <p className="mt-2 text-[13px] text-[#86868B]">
              自定义分类只有你自己能看到，可用于新建和编辑自己的提示词卡片。
            </p>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#AEAEB2]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索分类（含系统分类）"
              className="w-60 rounded-full border border-black/[0.1] bg-white py-2 pl-9 pr-4 text-[13px] outline-none focus:border-[#1D1D1F] transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 py-2 text-[13px] font-medium text-white hover:bg-black transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
            新建分类
          </button>
        </div>
      </div>

      <div className="rounded-[24px] border border-black/[0.05] bg-white p-4 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        {!isSearching && userCategoryItems.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F5F7] text-[#86868B]">
              <Plus className="w-5 h-5" />
            </div>
            <p className="text-[16px] font-semibold text-[#1D1D1F]">还没有自定义分类</p>
            <p className="mt-2 text-[12px] text-[#86868B]">
              点击右上角「新建分类」，或在新建卡片时直接使用「新建分类」
            </p>
          </div>
        ) : filteredUserCategories.length === 0 && matchedSystemCategories.length === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F5F7] text-[#86868B]">
              <Search className="w-5 h-5" />
            </div>
            <p className="text-[16px] font-semibold text-[#1D1D1F]">没有匹配的分类</p>
            <p className="mt-2 text-[12px] text-[#86868B]">
              试试其他关键词，或点击「新建分类」添加自己的分类
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.05]">
            {filteredUserCategories.map((item) => {
              const originalIndex = userCategoryItems.findIndex((c) => c.id === item.id);
              const draggable = !isSearching && !busy && editingId !== item.id;
              return (
                <li
                  key={item.id}
                  onDragOver={(event) => {
                    if (!draggable || !draggingId || draggingId === item.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDragOverId(item.id);
                  }}
                  onDragLeave={() => setDragOverId((prev) => (prev === item.id ? null : prev))}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!draggable) return;
                    const sourceId = event.dataTransfer.getData('text/plain') || draggingId;
                    if (sourceId) void handleReorder(sourceId, item.id);
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={`flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0 transition-colors ${
                    draggingId === item.id ? 'opacity-40' : ''
                  } ${dragOverId === item.id ? 'bg-[#F5F5F7]' : ''}`}
                >
                  <span
                    draggable={draggable}
                    onDragStart={(event) => {
                      if (!draggable) return;
                      event.dataTransfer.setData('text/plain', item.id);
                      event.dataTransfer.effectAllowed = 'move';
                      setDraggingId(item.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverId(null);
                    }}
                    title={isSearching ? '清空搜索后可拖拽排序' : '拖动排序'}
                    className={`h-7 w-5 shrink-0 flex items-center justify-center ${
                      draggable
                        ? 'text-[#AEAEB2] hover:text-[#6E6E73] cursor-grab active:cursor-grabbing'
                        : 'text-[#D1D1D6] cursor-not-allowed'
                    }`}
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                  {editingId === item.id ? (
                    <>
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleRename(item.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                            setEditingName('');
                          }
                        }}
                        maxLength={20}
                        className="w-48 rounded-full border border-black/[0.12] bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#1D1D1F]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRename(item.id)}
                        disabled={busy}
                        className="rounded-full p-1.5 text-[#1D1D1F] hover:bg-black/[0.05] disabled:opacity-50 cursor-pointer"
                        aria-label="保存重命名"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditingName('');
                        }}
                        className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] cursor-pointer"
                        aria-label="取消重命名"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-[14px] font-medium text-[#1D1D1F]">{item.name}</span>
                      <span className="text-[11px] text-[#AEAEB2]">{item.usageCount} 张卡片</span>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleMove(originalIndex, -1)}
                          disabled={busy || originalIndex === 0}
                          className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F] disabled:opacity-30 cursor-pointer"
                          aria-label="上移"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMove(originalIndex, 1)}
                          disabled={busy || originalIndex === userCategoryItems.length - 1}
                          className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F] disabled:opacity-30 cursor-pointer"
                          aria-label="下移"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingName(item.name);
                          }}
                          disabled={busy}
                          className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F] disabled:opacity-30 cursor-pointer"
                          aria-label="重命名"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id, item.name)}
                          disabled={busy}
                          className="rounded-full p-1.5 text-[#86868B] hover:bg-[#FF3B30]/10 hover:text-[#FF3B30] disabled:opacity-30 cursor-pointer"
                          aria-label="删除"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}

            {matchedSystemCategories.map((name) => (
              <li key={`system-${name}`} className="flex flex-wrap items-center gap-3 py-3.5">
                <span className="h-7 w-5 shrink-0" />
                <span className="text-[14px] font-medium text-[#6E6E73]">{name}</span>
                <span className="rounded-full bg-[#F5F5F7] px-2 py-0.5 text-[11px] text-[#86868B]">
                  系统
                </span>
                <span className="ml-auto text-[11px] text-[#AEAEB2]">后台统一维护，不可编辑</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-4 text-[11px] text-[#AEAEB2]">
        系统分类由后台统一维护，所有用户共用；删除或重命名自定义分类会同步更新你自己的卡片。
      </p>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/35 backdrop-blur-md" onClick={closeAddModal} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative z-10 w-full max-w-sm rounded-[20px] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.2)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#1D1D1F]">新建分类</h2>
              <button
                type="button"
                onClick={closeAddModal}
                className="rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mb-4 text-[12px] text-[#86868B]">
              自定义分类仅自己可见，不能与系统分类或已有分类同名。
            </p>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAdd();
                } else if (e.key === 'Escape') {
                  closeAddModal();
                }
              }}
              maxLength={20}
              placeholder="分类名称（最多 20 字）"
              className="w-full rounded-xl border border-black/[0.1] bg-white px-3.5 py-2.5 text-[13px] outline-none focus:border-[#1D1D1F] transition-colors"
            />
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAddModal}
                className="rounded-full px-4 py-2 text-[13px] text-[#6E6E73] hover:bg-black/[0.05] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleAdd()}
                disabled={saving}
                className="rounded-full bg-[#1D1D1F] px-4 py-2 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? '创建中' : '创建分类'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
