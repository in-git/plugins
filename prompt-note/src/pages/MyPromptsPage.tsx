import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Heart, LayoutGrid, Plus, Sparkles, Tags } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CategoryFilterBar } from '../components/filters/CategoryFilterBar';
import { getDefaultColumnCount, MasonryGrid } from '../components/masonry/MasonryGrid';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { CreatePromptPage } from './CreatePromptPage';
import { MyCategoriesPage } from './MyCategoriesPage';
import { useAuth } from '../context/AuthContext';
import { useCategories } from '../context/CategoryContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { CreatePromptPayload, PromptCard, PromptCategory } from '../types/prompt';
import { useIncrementalPagination } from '../hooks/useIncrementalPagination';
import { collectFilterCategories, countCategories } from '../utils/categories';

type TabKey = 'all' | 'favorites' | 'created';

const TAB_META: { key: TabKey; label: string; path: string; icon: React.ReactNode }[] = [
  { key: 'all', label: '全部', path: '/myprompts', icon: <LayoutGrid className="w-4 h-4" strokeWidth={2} /> },
  { key: 'favorites', label: '我的收藏', path: '/myprompts/favorites', icon: <Heart className="w-4 h-4" strokeWidth={2} /> },
  { key: 'created', label: '我的创建', path: '/myprompts/created', icon: <Sparkles className="w-4 h-4" strokeWidth={2} /> },
];

export function MyPromptsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { requireAuth } = useAuth();
  const {
    prompts,
    myPrompts: createdCards,
    isFavorite,
    toggleFavorite,
    deleteCustomPrompt,
    isLocalCard,
    updateLocalPrompt,
  } = usePromptStore();
  const { categories, userCategories } = useCategories();
  const { copiedId, copyText } = useCopyToClipboard();

  const activeTab: TabKey = location.pathname.startsWith('/myprompts/favorites')
    ? 'favorites'
    : location.pathname.startsWith('/myprompts/created')
      ? 'created'
      : 'all';

  const handleCreate = () => {
    if (!requireAuth('/myprompts')) return;
    navigate('/create');
  };

  const myPrompts = useMemo(
    () => prompts.filter((p) => isLocalCard(p.id) || isFavorite(p.id)),
    [prompts, isFavorite, isLocalCard]
  );

  const counts = useMemo(
    () => ({
      all: myPrompts.length,
      favorites: prompts.filter((p) => isFavorite(p.id)).length,
      created: createdCards.length,
    }),
    [prompts, isFavorite, myPrompts, createdCards]
  );

  const [selectedCategory, setSelectedCategory] = useState<PromptCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);
  const [editingLocal, setEditingLocal] = useState<PromptCard | null>(null);
  const [columnCount, setColumnCount] = useState<number>(getDefaultColumnCount);
  const [showMyCategories, setShowMyCategories] = useState(false);

  // 浏览器前进/后退导致标签变化时收起分类面板；点击标签时已在 onClick 中同步收起
  useEffect(() => {
    setShowMyCategories(false);
  }, [activeTab]);

  const sourcePrompts = useMemo(() => {
    if (activeTab === 'favorites') return prompts.filter((p) => isFavorite(p.id));
    if (activeTab === 'created') return createdCards;
    return myPrompts;
  }, [prompts, isFavorite, activeTab, myPrompts, createdCards]);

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

  const { visibleItems, hasMore, sentinelRef, visibleCount, total } = useIncrementalPagination(
    filteredPrompts,
    `${activeTab}|${selectedCategory ?? ''}|${searchQuery}`
  );

  const handleQuickCopy = (prompt: PromptCard, e: React.MouseEvent) => {
    e.stopPropagation();
    copyText(prompt.promptContent, prompt.id);
  };

  const handleQuickFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  const handleUpdateLocal = async (id: string, patch: Partial<CreatePromptPayload>) => {
    try {
      const updated = await updateLocalPrompt(id, patch);
      if (updated) setActivePrompt(updated);
    } catch {
      // 错误提示由 context 统一处理
    }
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
          const updated = await updateLocalPrompt(editingLocal.id, {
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
            onClick={handleCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            新建卡片
          </button>
        </div>
      </div>

      {/* 三个分类标签 */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {TAB_META.map((tab) => {
          const active = !showMyCategories && tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              to={tab.path}
              onClick={() => setShowMyCategories(false)}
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
        <button
          type="button"
          onClick={() => setShowMyCategories((prev) => !prev)}
          aria-expanded={showMyCategories}
          aria-controls="my-categories-panel"
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium border transition-colors cursor-pointer ${
            showMyCategories
              ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
              : 'bg-white text-[#6E6E73] border-black/[0.06] hover:text-[#1D1D1F] hover:border-black/[0.15]'
          }`}
        >
          <Tags className="w-4 h-4" strokeWidth={2} />
          我的分类
          <span
            className={`tabular-nums text-[12px] ${
              showMyCategories ? 'text-white/70' : 'text-[#AEAEB2]'
            }`}
          >
            {userCategories.length}
          </span>
        </button>
      </div>

      {showMyCategories && (
        <div id="my-categories-panel" className="mb-5">
          <MyCategoriesPage inline />
        </div>
      )}

      {!showMyCategories && (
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
      )}

      {showMyCategories ? null : sourcePrompts.length === 0 ? (
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-24 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#86868B]">
            {activeMeta.icon}
          </div>
          <p className="text-[17px] font-semibold text-[#1D1D1F]">
            {activeTab === 'favorites' ? '收藏夹还是空的' : '还没有创建过卡片'}
          </p>
          {activeTab === 'favorites' ? (
            <Link
              to="/"
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium transition-colors"
            >
              前往发现广场
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleCreate}
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              新建卡片
            </button>
          )}
        </div>
      ) : filteredPrompts.length > 0 ? (
        <>
          <MasonryGrid
            items={visibleItems}
            columnsOverride={columnCount}
            isFavorite={isFavorite}
            copiedId={copiedId}
            onSelect={setActivePrompt}
            onCopy={handleQuickCopy}
            onToggleFavorite={handleQuickFavorite}
          />
          <div ref={sentinelRef} className="mt-8 flex flex-col items-center gap-2 py-4">
            <span className="text-[12px] text-[#86868B] tabular-nums">
              已显示 {visibleCount} / {total} 张卡片
            </span>
            {hasMore && <span className="text-[12px] text-[#AEAEB2]">继续向下滚动加载更多</span>}
          </div>
        </>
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
        onDeleteCustom={(id) => {
          void deleteCustomPrompt(id);
        }}
        onUpdateLocal={(id, patch) => {
          void handleUpdateLocal(id, patch);
        }}
        onEditLocal={setEditingLocal}
        isLocal={isLocalCard}
      />
    </motion.main>
  );
}
