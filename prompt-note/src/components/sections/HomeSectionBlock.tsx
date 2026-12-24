import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HomeSection, PromptCard } from '../../types/prompt';
import { useCategories } from '../../context/CategoryContext';
import { isExtensionPage } from '../../utils/runtime';
import { matchesSection, sectionTags, sortTagsByCategoryOrder } from '../../utils/categories';
import { SectionCard } from './SectionCard';

interface HomeSectionBlockProps {
  section: HomeSection;
  discoverPrompts: PromptCard[];
  isFavorite: (id: string) => boolean;
  copiedId: string | null;
  onSelect: (prompt: PromptCard) => void;
  onCopy: (prompt: PromptCard, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
}

export function HomeSectionBlock({
  section,
  discoverPrompts,
  isFavorite,
  copiedId,
  onSelect,
  onCopy,
  onToggleFavorite,
}: HomeSectionBlockProps) {
  const { categories } = useCategories();
  // 按后台「分类标签管理」的排序渲染，而不是栏目配置时的勾选顺序
  const tags = useMemo(
    () => sortTagsByCategoryOrder(sectionTags(section), categories),
    [section, categories]
  );

  const cards = useMemo(() => {
    return discoverPrompts
      .filter((item) => matchesSection(item, section))
      .sort((a, b) => {
        if (a.isRecommended !== b.isRecommended) return a.isRecommended ? -1 : 1;
        return b.createdAt - a.createdAt;
      })
      .slice(0, 6);
  }, [discoverPrompts, section]);

  const gridClass = isExtensionPage()
    ? 'grid grid-cols-3 gap-2'
    : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4';

  return (
    <section className="mb-12 sm:mb-16 last:mb-0" aria-labelledby={`section-title-${section.id}`}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id={`section-title-${section.id}`} className="text-[21px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
            <Link
              to={`/section/${encodeURIComponent(section.id)}`}
              className="hover:opacity-70 transition-opacity"
            >
              {section.name}
            </Link>
          </h2>
          {tags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/section/${encodeURIComponent(section.id)}?category=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-white px-2 py-0.5 text-[13px] font-medium text-[#6E6E73] border border-black/[0.06] hover:text-[#1D1D1F] hover:border-black/[0.12] transition-colors"
                >
                  {tag}
                </Link>
              ))}
            </div>
          )}
        </div>
        <Link
          to={`/section/${encodeURIComponent(section.id)}`}
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[14px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.06)] border border-black/[0.06] transition-colors shrink-0"
        >
          查看全部
          <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={2} />
        </Link>
      </div>

      {cards.length > 0 ? (
        <div className={gridClass}>
          {cards.map((prompt, index) => (
            <SectionCard
              key={prompt.id}
              prompt={prompt}
              isFavorited={isFavorite(prompt.id)}
              isCopied={copiedId === prompt.id}
              onSelect={onSelect}
              onCopy={onCopy}
              onToggleFavorite={onToggleFavorite}
              index={index}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-[20px] bg-white border border-black/[0.05] py-12 px-6 text-center text-[14px] text-[#86868B]">
          「{section.name}」栏目下暂无提示词卡片
        </div>
      )}
    </section>
  );
}
