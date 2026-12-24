import { Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { PromptCategory } from '../../types/prompt';
import { isExtensionPage } from '../../utils/runtime';

interface CategoryFilterBarProps {
  /** 由调用方传入当前页面可用的标签，统一来自分类接口与卡片数据 */
  categories: PromptCategory[];
  /** 当前选中的单个标签；null 表示全部 */
  selectedCategory: PromptCategory | null;
  /** 点击已选中标签时传 null，表示取消选择 */
  onSelectCategory: (category: PromptCategory | null) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  totalCount: number;
  /** 传入时在状态行右侧显示列数分段控件（首页不传则不显示） */
  columnCount?: number;
  onColumnCountChange?: (count: number) => void;
  /** 作为「栏目内的二级标签行」时隐藏「全部灵感」，由栏目行承担 */
  hideAllOption?: boolean;
  /** 「全部」选项文案，专题页传入更贴合语境的措辞 */
  allOptionLabel?: string;
  /** 二级标签行所属栏目名，用于状态行展示「已筛选：栏目 / 标签」 */
  scopeLabel?: string;
  /** 每个标签的卡片数量，用于在标签后展示计数 */
  counts?: Record<string, number>;
}

const COLUMN_OPTIONS = isExtensionPage() ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];

/** 列数分段控件：白底胶囊 + 黑色圆形高亮（专题页与我的提示词共用） */
function ColumnSegmentedControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (count: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="text-[12px] text-[#86868B] whitespace-nowrap">列数</span>
      <div
        className="inline-flex items-center gap-0.5 rounded-full bg-white border border-black/[0.08] p-0.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
        role="group"
        aria-label="卡片列数"
      >
        {COLUMN_OPTIONS.map((n) => {
          const active = value === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              aria-pressed={active}
              title={`${n} 列`}
              className={`relative h-6 w-6 rounded-full text-[12px] font-semibold tabular-nums transition-colors duration-200 cursor-pointer ${
                active ? 'text-white' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="column-active-bg"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-[#1D1D1F] -z-0"
                />
              )}
              <span className="relative z-10">{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryFilterBar({
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  totalCount,
  columnCount,
  onColumnCountChange,
  hideAllOption = false,
  allOptionLabel = '全部灵感',
  scopeLabel,
  counts,
}: CategoryFilterBarProps) {
  const isAllActive = selectedCategory === null;

  return (
    <section aria-label="分类筛选与搜索" className="mb-6 sm:mb-8 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Single-category Interactive Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {!hideAllOption && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              aria-pressed={isAllActive}
              className={`relative px-3 py-1.5 rounded-full text-[12px] sm:px-4 sm:py-2 sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
                isAllActive
                  ? 'text-white'
                  : 'bg-white text-[#6E6E73] hover:text-[#1D1D1F] border border-black/[0.06]'
              }`}
            >
              {isAllActive && (
                <motion.span
                  layoutId="category-all-bg"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-[#1D1D1F] -z-0"
                />
              )}
              <span className="relative z-10">{allOptionLabel}</span>
            </button>
          )}

          {categories.map((category) => {
            const isActive = selectedCategory === category;
            const count = counts?.[category];
            return (
              <motion.button
                key={category}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelectCategory(isActive ? null : category)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 rounded-full text-[12px] sm:px-4 sm:py-2 sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border ${
                  isActive
                    ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-[0_2px_8px_rgba(0,0,0,0.12)]'
                    : 'bg-white text-[#6E6E73] hover:text-[#1D1D1F] border-black/[0.06] hover:border-black/[0.12]'
                }`}
              >
                {category}
                {typeof count === 'number' && (
                  <span className={isActive ? 'text-white/70 ml-1' : 'text-[#AEAEB2] ml-1'}>
                    {count}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Apple Spotlight-style Search Input */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={2}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="搜索标题、金句或提示词..."
              className="w-full h-10 pl-10 pr-9 rounded-full bg-white border border-black/[0.07] text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3] focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Status line + optional column segmented control */}
      <div className="flex items-center justify-between gap-3 text-[12px] text-[#86868B] px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="tabular-nums">共 {totalCount} 张提示词卡片</span>
          {scopeLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>栏目：{scopeLabel}</span>
            </>
          )}
          {selectedCategory && (
            <>
              <span aria-hidden="true">·</span>
              <span>已筛选：{scopeLabel ? `${scopeLabel} / ` : ''}{selectedCategory}</span>
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className="text-[#0071E3] hover:underline ml-1 cursor-pointer"
              >
                重置
              </button>
            </>
          )}
        </div>

        {columnCount !== undefined && onColumnCountChange && (
          <ColumnSegmentedControl value={columnCount} onChange={onColumnCountChange} />
        )}
      </div>
    </section>
  );
}
