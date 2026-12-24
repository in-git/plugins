import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CategoryFilterBar } from '../components/filters/CategoryFilterBar';
import { getDefaultColumnCount, MasonryGrid } from '../components/masonry/MasonryGrid';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { useCategories } from '../context/CategoryContext';
import { useHomeSections } from '../context/HomeSectionContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { useIncrementalPagination } from '../hooks/useIncrementalPagination';
import { PromptCard } from '../types/prompt';
import { countCategories, matchesSection, sectionTags } from '../utils/categories';
import { buildTopicSections } from '../utils/sections';

/**
 * 专题页：从首页的专题进入，顶部是专题名，下面是该专题下的分类，
 * 再往下是命中该专题的提示词卡片瀑布流。
 */
export function SectionPage() {
  const { sectionId } = useParams<{ sectionId: string }>();
  const { sections } = useHomeSections();
  const { categories } = useCategories();
  const { discoverPrompts, isFavorite, toggleFavorite, deleteCustomPrompt } = usePromptStore();
  const { copiedId, copyText } = useCopyToClipboard();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);
  const [columnCount, setColumnCount] = useState<number>(getDefaultColumnCount);

  const allSections = useMemo(
    () => buildTopicSections(sections, categories, discoverPrompts),
    [sections, categories, discoverPrompts]
  );

  const activeSection = useMemo(
    () => allSections.find((section) => section.id === sectionId) ?? null,
    [allSections, sectionId]
  );

  // 专题下的分类（即该专题绑定的标签）
  const topicCategories = useMemo(
    () => (activeSection ? sectionTags(activeSection) : []),
    [activeSection]
  );

  // 分类选中状态直接来自 URL 参数，非法参数（不属于当前专题）自动忽略
  const categoryParam = searchParams.get('category');
  const selectedCategory =
    categoryParam && topicCategories.includes(categoryParam) ? categoryParam : null;

  const handleSelectCategory = (category: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (category) next.set('category', category);
    else next.delete('category');
    setSearchParams(next, { replace: true });
  };

  // 专题范围内的卡片
  const scopedPrompts = useMemo(() => {
    if (!activeSection) return [];
    return discoverPrompts.filter((item) => matchesSection(item, activeSection));
  }, [discoverPrompts, activeSection]);

  // 每个分类在当前专题内的卡片数量（没有卡片的分类显示 0）
  const tagCounts = useMemo(() => {
    const counts = countCategories(scopedPrompts);
    topicCategories.forEach((tag) => {
      if (typeof counts[tag] !== 'number') counts[tag] = 0;
    });
    return counts;
  }, [scopedPrompts, topicCategories]);

  const filteredPrompts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return scopedPrompts.filter((item) => {
      if (selectedCategory && !item.categories.includes(selectedCategory)) return false;
      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.coverQuote.toLowerCase().includes(query) ||
        item.promptContent.toLowerCase().includes(query)
      );
    });
  }, [scopedPrompts, selectedCategory, searchQuery]);

  const { visibleItems, hasMore, sentinelRef, visibleCount, total } = useIncrementalPagination(
    filteredPrompts,
    `${sectionId ?? ''}|${selectedCategory ?? ''}|${searchQuery}`
  );

  const handleQuickCopy = (prompt: PromptCard, e: React.MouseEvent) => {
    e.stopPropagation();
    copyText(prompt.promptContent, prompt.id);
  };

  const handleQuickFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  if (!activeSection) {
    return (
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="page-container w-full py-6 sm:py-8"
      >
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-24 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <p className="text-[17px] font-semibold text-[#1D1D1F]">该专题不存在或已被移除</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-medium transition-colors"
          >
            返回首页
          </Link>
        </div>
      </motion.main>
    );
  }

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="page-container w-full py-6 sm:py-8"
    >
      {/* 面包屑 + 专题名 */}
      <div className="mb-6 sm:mb-7">
        <Link
          to="/"
          className="inline-flex items-center gap-1 mb-4 text-[13px] font-medium text-[#86868B] hover:text-[#1D1D1F] transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} />
          返回首页
        </Link>
        <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
          {activeSection.name}
        </h1>
      </div>

      {/* 专题下的分类 + 搜索 */}
      <CategoryFilterBar
        categories={topicCategories}
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCount={filteredPrompts.length}
        columnCount={columnCount}
        onColumnCountChange={setColumnCount}
        allOptionLabel="全部"
        counts={tagCounts}
      />

      {/* 瀑布流卡片 */}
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
          <div ref={sentinelRef} className="mt-8 flex flex-col items-center gap-2 py-4">
            <span className="text-[12px] text-[#86868B] tabular-nums">
              已显示 {visibleCount} / {total} 张卡片
            </span>
            {hasMore && <span className="text-[12px] text-[#AEAEB2]">继续向下滚动加载更多</span>}
          </div>
        </>
      ) : (
        <div className="rounded-[24px] bg-white border border-black/[0.05] py-20 px-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          <p className="text-[16px] font-semibold text-[#1D1D1F]">没有找到匹配的提示词卡片</p>
          <button
            type="button"
            onClick={() => {
              handleSelectCategory(null);
              setSearchQuery('');
            }}
            className="mt-5 px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-[13px] font-medium hover:bg-black/85 transition-colors cursor-pointer"
          >
            重置筛选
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
      />
    </motion.main>
  );
}
