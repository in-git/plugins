import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Heart, LayoutGrid, Plus, Sparkles, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CategoryFilterBar } from '../components/filters/CategoryFilterBar';
import { getDefaultColumnCount, MasonryGrid } from '../components/masonry/MasonryGrid';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { CreatePromptPage } from './CreatePromptPage';
import { useCategories } from '../context/CategoryContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { CreatePromptPayload, PromptCard, PromptCategory } from '../types/prompt';
import { collectFilterCategories, countCategories } from '../utils/categories';
import { LocalBackupImportMode, LocalCardsBackup, parseLocalBackup } from '../utils/localBackup';

type TabKey = 'all' | 'favorites' | 'created';

const TAB_META: { key: TabKey; label: string; path: string; icon: React.ReactNode }[] = [
  { key: 'all', label: '全部', path: '/myprompts', icon: <LayoutGrid className="w-4 h-4" strokeWidth={2} /> },
  { key: 'favorites', label: '我的收藏', path: '/myprompts/favorites', icon: <Heart className="w-4 h-4" strokeWidth={2} /> },
  { key: 'created', label: '我的创建', path: '/myprompts/created', icon: <Sparkles className="w-4 h-4" strokeWidth={2} /> },
];

export function MyPromptsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    prompts,
    isFavorite,
    toggleFavorite,
    deleteCustomPrompt,
    isLocalCard,
    updateLocalPrompt,
    buildLocalBackup,
    applyLocalBackup,
  } = usePromptStore();
  const { categories } = useCategories();
  const { copiedId, copyText } = useCopyToClipboard();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<{
    backup: LocalCardsBackup;
    fileName: string;
  } | null>(null);
  const [importMode, setImportMode] = useState<LocalBackupImportMode>('merge');

  const activeTab: TabKey = location.pathname.startsWith('/myprompts/favorites')
    ? 'favorites'
    : location.pathname.startsWith('/myprompts/created')
      ? 'created'
      : 'all';

  const handleExportLocal = () => {
    const backup = buildLocalBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    anchor.href = url;
    anchor.download = `promptnote-local-cards-${stamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${backup.cards.length} 张本地卡片`);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = parseLocalBackup(text);
      setImportPreview({ backup, fileName: file.name });
      setImportMode('merge');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导入失败');
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    if (
      importMode === 'replace' &&
      !window.confirm('覆盖导入会清空当前所有本地卡片，此操作不可撤销。是否继续？')
    ) {
      return;
    }
    const result = applyLocalBackup(importPreview.backup, importMode);
    setImportPreview(null);
    toast.success(
      `导入完成：新增 ${result.imported} 张，跳过 ${result.skipped} 张，冲突保留 ${result.conflicts} 张`
    );
  };

  const createdPrompts = useMemo(
    () => prompts.filter((p) => isLocalCard(p.id)),
    [prompts, isLocalCard]
  );

  const myPrompts = useMemo(
    () => prompts.filter((p) => isLocalCard(p.id) || isFavorite(p.id)),
    [prompts, isFavorite, isLocalCard]
  );

  const counts = useMemo(
    () => ({
      all: myPrompts.length,
      favorites: prompts.filter((p) => isFavorite(p.id)).length,
      created: createdPrompts.length,
    }),
    [prompts, isFavorite, myPrompts, createdPrompts]
  );

  const [selectedCategory, setSelectedCategory] = useState<PromptCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);
  const [editingLocal, setEditingLocal] = useState<PromptCard | null>(null);
  const [columnCount, setColumnCount] = useState<number>(getDefaultColumnCount);

  const sourcePrompts = useMemo(() => {
    if (activeTab === 'favorites') return prompts.filter((p) => isFavorite(p.id));
    if (activeTab === 'created') return createdPrompts;
    return myPrompts;
  }, [prompts, isFavorite, activeTab, myPrompts, createdPrompts]);

  const allFilterCategories = useMemo(
    () => collectFilterCategories(categories, sourcePrompts),
    [categories, sourcePrompts]
  );
  const categoryCounts = useMemo(() => countCategories(sourcePrompts), [sourcePrompts]);

  // 有数据时只展示当前标签页实际用到的标签；无数据时回退到完整分类表，保证标签始终可见
  const filterCategories = useMemo(() => {
    const categoriesWithData = allFilterCategories.filter((c) => (categoryCounts[c] ?? 0) > 0);
    return categoriesWithData.length > 0 ? categoriesWithData : allFilterCategories;
  }, [allFilterCategories, categoryCounts]);

  useEffect(() => {
    setSelectedCategory((prev) => (prev && filterCategories.includes(prev) ? prev : null));
  }, [filterCategories]);

  const filteredPrompts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return sourcePrompts.filter((item) => {
      const matchesCategory = !selectedCategory || item.categories.includes(selectedCategory);
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.coverQuote.toLowerCase().includes(query) ||
        item.promptContent.toLowerCase().includes(query)
      );
    });
  }, [sourcePrompts, selectedCategory, searchQuery]);

  const handleQuickCopy = (prompt: PromptCard, e: React.MouseEvent) => {
    e.stopPropagation();
    copyText(prompt.promptContent, prompt.id);
  };

  const handleQuickFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  // 本地卡片编辑保存后同步弹窗内的卡片，使详情态立即显示最新内容
  const handleUpdateLocal = (id: string, patch: Partial<CreatePromptPayload>) => {
    const updated = updateLocalPrompt(id, patch);
    if (updated) setActivePrompt(updated);
  };

  const resetFilters = () => {
    setSelectedCategory(null);
    setSearchQuery('');
  };

  const activeMeta = TAB_META.find((t) => t.key === activeTab)!;

  if (editingLocal) {
    return (
      <CreatePromptPage
        initialCard={editingLocal}
        onCancel={() => setEditingLocal(null)}
        onSave={async (payload) => {
          const updated = updateLocalPrompt(editingLocal.id, {
            ...payload,
            coverQuote: payload.title.trim(),
          });
          if (!updated) throw new Error('保存失败');
          return updated;
        }}
        onCreated={() => {
          setEditingLocal(null);
          setActivePrompt(null);
          navigate('/myprompts');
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
      <div className="mb-6 sm:mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
            我的提示词
          </h1>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="导入本地卡片"
            title="导入本地卡片"
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] cursor-pointer"
          >
            <Download className="w-4 h-4" strokeWidth={2} />
            <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1D1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              导入本地卡片
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportLocal}
            aria-label="导出本地卡片"
            title="导出本地卡片"
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] cursor-pointer"
          >
            <Upload className="w-4 h-4" strokeWidth={2} />
            <span className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#1D1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              导出本地卡片
            </span>
          </button>
          <Link
            to="/create"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            新建卡片
          </Link>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* 三个分类标签 */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {TAB_META.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              to={tab.path}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium border transition-colors ${
                active
                  ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                  : 'bg-white text-[#6E6E73] border-black/[0.06] hover:text-[#1D1D1F] hover:border-black/[0.15]'
              }`}
            >
              {tab.icon}
              {tab.label}
              <span
                className={`tabular-nums text-[12px] ${
                  active ? 'text-white/70' : 'text-[#AEAEB2]'
                }`}
              >
                {counts[tab.key]}
              </span>
            </Link>
          );
        })}
      </div>

      <CategoryFilterBar
        categories={filterCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCount={filteredPrompts.length}
        columnCount={columnCount}
        onColumnCountChange={setColumnCount}
      />

      {sourcePrompts.length === 0 ? (
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-24 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#86868B]">
            {activeMeta.icon}
          </div>
          <p className="text-[17px] font-semibold text-[#1D1D1F]">
            {activeTab === 'favorites' ? '收藏夹还是空的' : '还没有创建过卡片'}
          </p>
          <Link
            to={activeTab === 'favorites' ? '/' : '/create'}
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium transition-colors"
          >
            {activeTab === 'favorites' ? '前往发现广场' : '新建卡片'}
          </Link>
        </div>
      ) : filteredPrompts.length > 0 ? (
        <MasonryGrid
          items={filteredPrompts}
          columnsOverride={columnCount}
          isFavorite={isFavorite}
          copiedId={copiedId}
          onSelect={setActivePrompt}
          onCopy={handleQuickCopy}
          onToggleFavorite={handleQuickFavorite}
        />
      ) : (
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-16 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <p className="text-[15px] font-semibold text-[#1D1D1F]">当前筛选下暂无卡片</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium cursor-pointer"
          >
            清除筛选条件
          </button>
        </div>
      )}

      <PromptDetailModal
        prompt={activePrompt}
        isFavorited={activePrompt ? isFavorite(activePrompt.id) : false}
        isCopied={activePrompt ? copiedId === activePrompt.id : false}
        onClose={() => setActivePrompt(null)}
        onCopyText={(text, id) => copyText(text, id)}
        onToggleFavorite={toggleFavorite}
        onDeleteCustom={deleteCustomPrompt}
        onUpdateLocal={handleUpdateLocal}
        onEditLocal={setEditingLocal}
        isLocal={isLocalCard}
      />

      {importPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/35"
            onClick={() => setImportPreview(null)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-md rounded-[22px] bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.22)]"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-[18px] font-bold text-[#1D1D1F]">导入本地卡片</h2>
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
              {importPreview.backup.favoriteIds.length} 个收藏关系
            </p>

            <div className="mt-5 space-y-2">
              <label className="flex gap-3 p-3 rounded-xl border border-black/[0.08] cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-1 accent-[#0071E3]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1D1D1F]">
                    合并导入（推荐）
                  </span>
                  <span className="block mt-0.5 text-[11px] text-[#86868B] leading-[1.5]">
                    保留现有卡片；同 ID 冲突时保留两份，不丢数据。
                  </span>
                </span>
              </label>
              <label className="flex gap-3 p-3 rounded-xl border border-black/[0.08] cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-1 accent-[#FF3B30]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1D1D1F]">覆盖导入</span>
                  <span className="block mt-0.5 text-[11px] text-[#86868B] leading-[1.5]">
                    清空当前本地卡片，仅保留备份文件中的内容。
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
                className="px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium cursor-pointer"
              >
                确认导入
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.main>
  );
}
