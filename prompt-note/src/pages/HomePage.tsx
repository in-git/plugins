import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CategoryFilterBar } from '../components/filters/CategoryFilterBar';
import { getDefaultColumnCount, MasonryGrid } from '../components/masonry/MasonryGrid';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { useCategories } from '../context/CategoryContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { PromptCard, PromptCategory } from '../types/prompt';
import { useIncrementalPagination } from '../hooks/useIncrementalPagination';
import { collectFilterCategories } from '../utils/categories';

export function HomePage() {
  const { discoverPrompts, isFavorite, toggleFavorite, deleteCustomPrompt } = usePromptStore();
  const { categories } = useCategories();
  const { copiedId, copyText } = useCopyToClipboard();

  const filterCategories = useMemo(
    () => collectFilterCategories(categories, discoverPrompts),
    [categories, discoverPrompts]
  );

  const [selectedCategory, setSelectedCategory] = useState<PromptCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);
  const [columnCount, setColumnCount] = useState<number>(getDefaultColumnCount);

  // 后台删除/改名分类后，清理已失效的选中项，避免筛选结果为空却仍显示旧标签
  useEffect(() => {
    setSelectedCategory((prev) => (prev && filterCategories.includes(prev) ? prev : null));
  }, [filterCategories]);

  const filteredPrompts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return discoverPrompts.filter((item) => {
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
  }, [discoverPrompts, selectedCategory, searchQuery]);

  const { visibleItems, hasMore, loadMore, visibleCount, total, remaining } =
    useIncrementalPagination(filteredPrompts, `${selectedCategory ?? ''}|${searchQuery}`);

  const handleQuickCopy = (prompt: PromptCard, e: React.MouseEvent) => {
    e.stopPropagation();
    copyText(prompt.promptContent, prompt.id);
  };

  const handleQuickFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="page-container w-full py-6 sm:py-8"
    >
      {/* Editorial Header */}
      <div className="mb-6 sm:mb-7">
        <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
          精选提示词灵感库
        </h1>
      </div>

      {/* Single-category Filter & Search */}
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

      {/* Xiaohongshu-style Masonry Waterfall Feed */}
      {filteredPrompts.length > 0 ? (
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
          <div className="mt-8 flex flex-col items-center gap-2.5">
            <span className="text-[12px] text-[#86868B] tabular-nums">
              已显示 {visibleCount} / {total} 张卡片
            </span>
            {hasMore && (
              <button
                type="button"
                onClick={loadMore}
                className="px-6 py-2.5 rounded-full border border-black/10 bg-white text-[13px] font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
              >
                加载更多（还有 {remaining} 张）
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-20 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <p className="text-[16px] font-semibold text-[#1D1D1F]">没有找到匹配的提示词卡片</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory(null);
              setSearchQuery('');
            }}
            className="mt-5 px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium hover:bg-black/85 transition-colors cursor-pointer"
          >
            重置全部筛选
          </button>
        </div>
      )}

      {/* Detail Modal */}
      <PromptDetailModal
        prompt={activePrompt}
        isFavorited={activePrompt ? isFavorite(activePrompt.id) : false}
        isCopied={activePrompt ? copiedId === activePrompt.id : false}
        onClose={() => setActivePrompt(null)}
        onCopyText={(text, id) => copyText(text, id)}
        onToggleFavorite={toggleFavorite}
        onDeleteCustom={deleteCustomPrompt}
      />
    </motion.main>
  );
}
