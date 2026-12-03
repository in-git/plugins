import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CARD_STYLE_LIST, HEIGHT_PRESET_LABELS } from '../constants/cardStyles';
import { countTitleChars, TITLE_MAX_LENGTH, truncateTitle } from '../constants/limits';
import { CategoryManager, CategoryItem } from '../components/admin/CategoryManager';
import { CategoryTagBar } from '../components/admin/CategoryTagBar';
import { BulkEditBar } from '../components/admin/BulkEditBar';
import { PromptContentPopover } from '../components/admin/PromptContentPopover';
import { useCategories } from '../context/CategoryContext';
import { CreatePromptPage } from './CreatePromptPage';
import {
  CardHeightPreset,
  CardStyleConfig,
  CardStyleId,
  CreatePromptPayload,
  PromptCard,
  PromptCategory,
} from '../types/prompt';
import {
  CloudBackupApplyResult,
  CloudBackupImportMode,
  CloudCardsBackup,
  parseCloudBackup,
} from '../utils/cloudBackup';

interface AdminPageProps {
  token: string;
}

const PAGE_SIZE_OPTIONS = [12, 20, 50];

const EMPTY_FORM: CreatePromptPayload = {
  title: '',
  description: '',
  coverQuote: '',
  highlightText: '',
  promptContent: '',
  categories: [],
  styleId: 'lemon-note',
  heightPreset: 'standard',
};

export function AdminPage({ token }: AdminPageProps) {
  const { notifyCategoriesChanged } = useCategories();
  const [view, setView] = useState<'list' | 'create'>('list');
  const [prompts, setPrompts] = useState<(PromptCard & { isFavorite: boolean })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [form, setForm] = useState<CreatePromptPayload>(EMPTY_FORM);
  const [extendedStyleConfig, setExtendedStyleConfig] = useState<CardStyleConfig | undefined>();
  const [useExtendedStyle, setUseExtendedStyle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PromptCard | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const [categoryItems, setCategoryItems] = useState<CategoryItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [popover, setPopover] = useState<{
    title: string;
    content: string;
    anchor: HTMLElement;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<{
    backup: CloudCardsBackup;
    fileName: string;
  } | null>(null);
  const [importMode, setImportMode] = useState<CloudBackupImportMode>('merge');
  const [backupBusy, setBackupBusy] = useState(false);

  const dynamicCategories = useMemo(
    () => categoryItems.map((c) => c.name),
    [categoryItems]
  );

  const loadPrompts = useCallback(() => {
    setLoading(true);
    fetch('/api/prompts')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<(PromptCard & { isFavorite: boolean })[]>;
      })
      .then((data) => setPrompts(data))
      .catch(() => toast.error('加载卡片失败'))
      .finally(() => setLoading(false));
  }, []);

  const loadCategories = useCallback(() => {
    fetch('/api/categories')
      .then((res) => (res.ok ? (res.json() as Promise<CategoryItem[]>) : Promise.reject()))
      .then(setCategoryItems)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadPrompts();
    loadCategories();
  }, [loadPrompts, loadCategories]);

  const handleExportCloud = async () => {
    setBackupBusy(true);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const backup = (await res.json()) as CloudCardsBackup;
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      anchor.href = url;
      anchor.download = `promptnote-cloud-cards-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(`已导出 ${backup.cards.length} 张云端卡片`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出失败');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseCloudBackup(text);
      setImportPreview({ backup, fileName: file.name });
      setImportMode('merge');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败');
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    if (
      importMode === 'replace' &&
      !window.confirm('覆盖导入会清空当前所有云端卡片、分类和收藏，此操作不可撤销。是否继续？')
    ) {
      return;
    }
    setBackupBusy(true);
    try {
      const res = await fetch('/api/admin/backup/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ backup: importPreview.backup, mode: importMode }),
      });
      const data = (await res.json()) as CloudBackupApplyResult & { error?: string };
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setImportPreview(null);
      toast.success(
        `导入完成：新增 ${data.added} 张，跳过 ${data.skipped} 张，冲突保留 ${data.conflicted} 张，新增分类 ${data.categoriesAdded} 个，收藏 ${data.favoritesAdded} 个`
      );
      loadPrompts();
      loadCategories();
      void notifyCategoriesChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败');
    } finally {
      setBackupBusy(false);
    }
  };

  const uncategorizedCount = useMemo(
    () => prompts.filter((p) => p.categories.length === 0 || p.categories.includes('未分类')).length,
    [prompts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = prompts.filter((p) => {
      const matchesSearch =
        !q ||
        [p.title, p.description, p.coverQuote, p.promptContent].some((v) =>
          v.toLowerCase().includes(q)
        );
      if (!matchesSearch) return false;
      if (activeCategory === null) return true;
      if (activeCategory === '未分类') {
        return p.categories.length === 0 || p.categories.includes('未分类');
      }
      return p.categories.includes(activeCategory);
    });
    return result;
  }, [prompts, search, activeCategory]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedItems = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );
  const pageNumbers = useMemo(() => {
    const size = Math.min(5, pageCount);
    const start = Math.max(1, Math.min(safePage - 2, pageCount - size + 1));
    return Array.from({ length: size }, (_, i) => start + i);
  }, [safePage, pageCount]);

  useEffect(() => {
    setPage(1);
  }, [search, activeCategory, pageSize]);

  useEffect(() => {
    setPage((prev) => Math.min(prev, pageCount));
  }, [pageCount]);

  const formatUpdatedAt = (value: number) =>
    new Date(value).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

  const runBulk = async (action: string, value: string[] | boolean) => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const res = await fetch('/api/prompts/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids: selectedIds, action, value }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || '批量操作失败');
      toast.success('批量操作已完成');
      setSelectedIds([]);
      loadPrompts();
      loadCategories();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '批量操作失败');
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleVisibility = async (p: PromptCard & { isFavorite: boolean }) => {
    try {
      const res = await fetch(`/api/prompts/${encodeURIComponent(p.id)}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ visible: !p.isVisible }),
      });
      if (!res.ok) throw new Error('操作失败');
      setPrompts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, isVisible: !p.isVisible, updatedAt: Date.now() } : item
        )
      );
      toast.success(p.isVisible ? '卡片已隐藏，前台不再显示' : '卡片已显示');
    } catch {
      toast.error('操作失败，请稍后重试');
    }
  };

  const allVisibleSelected =
    pagedItems.length > 0 && pagedItems.every((p) => selectedIds.includes(p.id));
  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pagedItems.some((p) => p.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pagedItems.map((p) => p.id)])));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openEdit = (p: PromptCard) => {
    setEditingId(p.id);
    setExtendedStyleConfig(p.styleConfig);
    setUseExtendedStyle(Boolean(p.styleConfig));
    setForm({
      title: p.title,
      description: p.description,
      coverQuote: p.title,
      highlightText: p.highlightText ?? '',
      promptContent: p.promptContent,
      categories: [...p.categories],
      styleId: p.styleId,
      heightPreset: p.heightPreset,
      styleConfig: p.styleConfig,
      variableDefaults: p.variableDefaults,
    });
    setShowEdit(true);
  };

  const toggleCategory = (cat: PromptCategory) => {
    setForm((prev) => {
      if (prev.categories.includes(cat)) {
        return { ...prev, categories: prev.categories.filter((c) => c !== cat) };
      }
      return { ...prev, categories: [...prev.categories, cat] };
    });
  };

  const handleSaveEdit = async () => {
    if (!form.title.trim() || !form.promptContent.trim()) {
      toast.error('标题、提示词内容均为必填');
      return;
    }
    if (countTitleChars(form.title.trim()) > TITLE_MAX_LENGTH) {
      toast.error(`标题不能超过 ${TITLE_MAX_LENGTH} 个字`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/prompts/${encodeURIComponent(editingId!)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...form, coverQuote: form.title.trim() }),
      });
      if (!res.ok) {
        const detail = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(detail?.error || '保存失败');
      }
      toast.success('卡片已更新');
      setShowEdit(false);
      loadPrompts();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/prompts/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('删除失败');
      toast.success('卡片已删除');
      setDeleteTarget(null);
      loadPrompts();
    } catch {
      toast.error('删除失败，请稍后重试');
    }
  };

  // 新建卡片：复用前台创作页（后台内嵌模式）
  if (view === 'create') {
    return (
      <CreatePromptPage
        embedded
        authToken={token}
        onCancel={() => setView('list')}
        onCreated={() => {
          setView('list');
          loadPrompts();
        }}
      />
    );
  }

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="page-container w-full py-6 sm:py-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
            管理后台
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={backupBusy}
            aria-label="导入云端卡片"
            title="导入云端卡片"
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" strokeWidth={2} />
            <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1D1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              导入云端卡片
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportCloud}
            disabled={backupBusy}
            aria-label="导出云端卡片"
            title="导出云端卡片"
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" strokeWidth={2} />
            <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1D1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              导出云端卡片
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowCategories(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-black/[0.1] text-[#1D1D1F] text-[13px] font-medium hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          >
            分类标签管理
          </button>
          <button
            type="button"
            onClick={() => setView('create')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium shadow-[0_2px_8px_rgba(0,0,0,0.2)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            新建卡片
          </button>
        </div>
      </div>

      {/* 分类标签栏：展示、新建、筛选、重命名与删除 */}
      <CategoryTagBar
        token={token}
        categories={categoryItems}
        totalCount={prompts.length}
        uncategorizedCount={uncategorizedCount}
        activeCategory={activeCategory}
        onSelect={setActiveCategory}
        onChanged={() => {
          loadPrompts();
          loadCategories();
          void notifyCategoriesChanged();
        }}
      />

      {/* 搜索 + 批量编辑操作区（集中在搜索框右侧） */}
      <div className="rounded-[20px] bg-white border border-black/[0.05] p-4 mb-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#AEAEB2]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索标题、金句或提示词内容…"
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F5F5F7] text-[13px] text-[#1D1D1F] placeholder:text-[#AEAEB2] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
            />
          </div>
          <BulkEditBar
            count={selectedIds.length}
            categories={dynamicCategories}
            saving={bulkSaving}
            bulkMode={bulkMode}
            onToggleMode={() => {
              setBulkMode((v) => !v);
              setSelectedIds([]);
            }}
            onAddCategories={(names) => runBulk('addCategories', names)}
            onRemoveCategories={(names) => runBulk('removeCategories', names)}
            onSetVisible={(visible) => runBulk('setVisible', visible)}
            onDelete={() => runBulk('delete', [])}
          />
        </div>
      </div>

      {/* 表格 */}
      <div className="rounded-[20px] bg-white border border-black/[0.05] overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        {loading ? (
          <div className="py-20 text-center text-[14px] text-[#86868B]">加载中…</div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center text-[14px] text-[#86868B]">没有匹配的卡片</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="bg-[#F5F5F7] text-[12px] text-[#86868B]">
                  {bulkMode && (
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 accent-[#1D1D1F] cursor-pointer"
                        aria-label="全选本页卡片"
                      />
                    </th>
                  )}
                  <th className="px-3 py-3 font-medium">标题</th>
                  <th className="px-3 py-3 font-medium">提示词</th>
                  <th className="px-4 py-3 font-medium">分类</th>
                  <th className="px-4 py-3 font-medium">编辑时间</th>
                  <th className="px-4 py-3 font-medium">显示</th>
                  <th className="px-5 py-3 font-medium text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((p) => (
                  <tr
                    key={p.id}
                    className={`border-t border-black/[0.05] hover:bg-[#FAFAFC] ${p.isVisible ? '' : 'opacity-50'}`}
                  >
                    {bulkMode && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() => toggleSelect(p.id)}
                          className="h-4 w-4 accent-[#1D1D1F] cursor-pointer"
                          aria-label={`选择 ${p.title}`}
                        />
                      </td>
                    )}
                    <td className="px-3 py-3 max-w-[260px]">
                      <div className="font-medium text-[#1D1D1F] truncate">{p.title}</div>
                      <div className="mt-0.5 text-[12px] text-[#AEAEB2] truncate">
                        {CARD_STYLE_LIST.find((s) => s.id === p.styleId)?.name ?? p.styleId}
                        <span className="mx-1 text-[#C7C7CC]">/</span>
                        {HEIGHT_PRESET_LABELS[p.heightPreset]?.label ?? p.heightPreset}
                        <span className="mx-1 text-[#C7C7CC]">·</span>
                        {p.id.startsWith('custom-') ? '云端发布' : '内置'}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={(e) =>
                          setPopover({
                            title: p.title,
                            content: p.promptContent,
                            anchor: e.currentTarget,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[12px] text-[#6E6E73] hover:bg-[#EAEAEF] hover:text-[#1D1D1F] cursor-pointer"
                        title="查看完整提示词内容"
                      >
                        查看提示词
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#6E6E73]">{p.categories.join('、') || '—'}</td>
                    <td className="px-4 py-3 text-[12px] text-[#6E6E73] whitespace-nowrap">
                      {formatUpdatedAt(p.updatedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleVisibility(p)}
                        title={p.isVisible ? '隐藏' : '显示'}
                        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors cursor-pointer ${
                          p.isVisible ? 'bg-[#1D1D1F]' : 'bg-[#C7C7CC]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                            p.isVisible ? 'left-[18px]' : 'left-0.5'
                          }`}
                        />
                        {p.isVisible ? (
                          <Eye className="absolute -right-5 top-0.5 w-4 h-4 text-[#C7C7CC]" />
                        ) : (
                          <EyeOff className="absolute -right-5 top-0.5 w-4 h-4 text-[#C7C7CC]" />
                        )}
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="编辑"
                          className="h-8 w-8 rounded-lg hover:bg-[#F5F5F7] text-[#6E6E73] hover:text-[#0071E3] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="删除"
                          className="h-8 w-8 rounded-lg hover:bg-[#FFF0F0] text-[#FF3B30] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1 text-[12px] text-[#86868B]">
          <div className="flex items-center gap-2">
            <span className="tabular-nums">
              共 {filtered.length} 张卡片 · 第 {safePage} / {pageCount} 页
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span>每页</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                aria-label="每页条数"
                className="h-8 rounded-lg border border-black/[0.08] bg-white px-2 text-[12px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#1D1D1F]/10 cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>{n} 条</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="h-8 px-3 rounded-full border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              上一页
            </button>
            {pageNumbers.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                aria-current={n === safePage ? 'page' : undefined}
                className={`h-8 min-w-8 px-2 rounded-full border text-[12px] font-medium tabular-nums transition-colors cursor-pointer ${
                  n === safePage
                    ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                    : 'bg-white text-[#6E6E73] border-black/[0.08] hover:bg-[#F5F5F7]'
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount, safePage + 1))}
              disabled={safePage >= pageCount}
              className="h-8 px-3 rounded-full border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              下一页
            </button>
          </div>
        </div>
      )}

      {popover && (
        <PromptContentPopover
          title={popover.title}
          content={popover.content}
          anchor={popover.anchor}
          onClose={() => setPopover(null)}
        />
      )}

      {/* 编辑弹窗 */}
      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div className="absolute inset-0 bg-black/35 backdrop-blur-md" onClick={() => setShowEdit(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)] p-6 sm:p-8"
          >
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-[20px] font-bold text-[#1D1D1F]">编辑卡片</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                className="h-8 w-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <label className="block text-[13px] font-semibold text-[#1D1D1F]">
                    标题 *（最多 {TITLE_MAX_LENGTH} 字）
                  </label>
                  <span
                    className={`text-[11px] tabular-nums ${
                      countTitleChars(form.title) >= TITLE_MAX_LENGTH ? 'text-[#FF3B30]' : 'text-[#AEAEB2]'
                    }`}
                  >
                    {countTitleChars(form.title)} / {TITLE_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: truncateTitle(e.target.value) })}
                  placeholder="请输入标题（支持换行）"
                  className="w-full min-h-[56px] px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-[13px] leading-[1.6] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 resize-y"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mb-2">
                  完整提示词 *
                </label>
                <textarea
                  rows={6}
                  value={form.promptContent}
                  onChange={(e) => setForm({ ...form, promptContent: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-[13px] leading-[1.6] resize-none focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mb-2">高亮关键词</label>
                <input
                  value={form.highlightText ?? ''}
                  onChange={(e) => setForm({ ...form, highlightText: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                />
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mt-4 mb-2">卡片高度</label>
                <select
                  value={form.heightPreset}
                  onChange={(e) => setForm({ ...form, heightPreset: e.target.value as CardHeightPreset })}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F7] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                >
                  {(Object.keys(HEIGHT_PRESET_LABELS) as CardHeightPreset[]).map((k) => (
                    <option key={k} value={k}>{HEIGHT_PRESET_LABELS[k].label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mb-2">视觉风格</label>
                <div className="flex flex-wrap gap-2">
                  {CARD_STYLE_LIST.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setUseExtendedStyle(false);
                        setForm({ ...form, styleId: s.id as CardStyleId, styleConfig: undefined });
                      }}
                      className={`px-3 py-1.5 rounded-full text-[12px] border cursor-pointer transition-colors ${
                        !useExtendedStyle && form.styleId === s.id
                          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                          : 'bg-white text-[#6E6E73] border-black/[0.08] hover:border-black/[0.2]'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                  {extendedStyleConfig && (
                    <button
                      type="button"
                      onClick={() => {
                        setUseExtendedStyle(true);
                        setForm({ ...form, styleConfig: extendedStyleConfig });
                      }}
                      className={`px-3 py-1.5 rounded-full text-[12px] border cursor-pointer transition-colors ${
                        useExtendedStyle
                          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                          : 'bg-white text-[#6E6E73] border-black/[0.08] hover:border-black/[0.2]'
                      }`}
                    >
                      扩展配色
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mb-2">分类</label>
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...dynamicCategories, ...form.categories])).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-3 py-1.5 rounded-full text-[12px] border cursor-pointer transition-colors ${
                        form.categories.includes(cat)
                          ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                          : 'bg-white text-[#6E6E73] border-black/[0.08]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#1D1D1F] mb-2">描述</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] text-[13px] resize-none focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-7">
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-[13px] text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4" strokeWidth={2.3} />
                {saving ? '保存中…' : '保存到数据库'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* 分类标签管理 */}
      {showCategories && (
        <CategoryManager
          token={token}
          onClose={() => setShowCategories(false)}
          onChanged={() => {
            loadPrompts();
            loadCategories();
            void notifyCategoriesChanged();
          }}
        />
      )}

      {/* 删除确认 */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/35 backdrop-blur-md" onClick={() => setDeleteTarget(null)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-sm rounded-[24px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)] p-7"
          >
            <h2 className="text-[18px] font-bold text-[#1D1D1F]">确认删除？</h2>
            <p className="mt-2 text-[13px] text-[#6E6E73] leading-[1.6]">
              将从数据库中删除「{deleteTarget.title}」，此操作不可恢复，相关收藏记录也会一并清除。
            </p>
            <div className="flex justify-end gap-3 mt-6">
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
                className="px-5 py-2.5 rounded-full bg-[#FF3B30] text-white text-[13px] font-medium cursor-pointer"
              >
                确认删除
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {importPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/35" onClick={() => setImportPreview(null)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-md rounded-[22px] bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.22)]"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-[18px] font-bold text-[#1D1D1F]">导入云端卡片</h2>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="h-8 w-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] flex items-center justify-center cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-[12px] text-[#86868B] leading-[1.6] break-all">
              {importPreview.fileName} · {importPreview.backup.cards.length} 张卡片 ·{' '}
              {importPreview.backup.categories.length} 个分类 ·{' '}
              {importPreview.backup.favoriteIds.length} 个收藏关系
            </p>

            <div className="mt-5 space-y-2">
              <label className="flex gap-3 p-3 rounded-xl border border-black/[0.08] cursor-pointer">
                <input
                  type="radio"
                  name="cloud-import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-1 accent-[#0071E3]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1D1D1F]">
                    合并导入（推荐）
                  </span>
                  <span className="block mt-0.5 text-[11px] text-[#86868B] leading-[1.5]">
                    保留现有卡片；同 ID 冲突时保留两份，并合并分类与收藏。
                  </span>
                </span>
              </label>
              <label className="flex gap-3 p-3 rounded-xl border border-black/[0.08] cursor-pointer">
                <input
                  type="radio"
                  name="cloud-import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-1 accent-[#FF3B30]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1D1D1F]">覆盖导入</span>
                  <span className="block mt-0.5 text-[11px] text-[#86868B] leading-[1.5]">
                    清空当前所有云端卡片、分类和收藏，仅保留备份文件中的内容。
                  </span>
                </span>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-[13px] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={backupBusy}
                className="px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
              >
                {backupBusy ? '导入中…' : '确认导入'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.main>
  );
}
