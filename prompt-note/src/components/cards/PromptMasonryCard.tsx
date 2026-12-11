import React from 'react';
import { motion } from 'motion/react';
import { Check, Copy, Heart } from 'lucide-react';
import { PromptCard } from '../../types/prompt';
import { QuoteCover } from './QuoteCover';

interface PromptMasonryCardProps {
  prompt: PromptCard;
  isFavorited: boolean;
  isCopied: boolean;
  onSelect: (prompt: PromptCard) => void;
  onCopy: (prompt: PromptCard, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  index?: number;
}

export function PromptMasonryCard({
  prompt,
  isFavorited,
  isCopied,
  onSelect,
  onCopy,
  onToggleFavorite,
  index = 0,
}: PromptMasonryCardProps) {
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        duration: 0.35,
        delay: Math.min(index * 0.03, 0.24),
        ease: [0.16, 1, 0.3, 1],
      }}
      onClick={() => onSelect(prompt)}
      className="group cursor-pointer rounded-[22px] bg-white p-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.035)] hover:shadow-[0_12px_28px_rgba(0,0,0,0.08)] transition-shadow duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(prompt);
        }
      }}
    >
      {/* Visual Quote Cover with title rendered inside the colored cover */}
      <div className="relative overflow-hidden rounded-[18px] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.01]">
        <QuoteCover
          quote={prompt.coverQuote}
          title={prompt.title}
          highlightText={prompt.highlightText}
          styleId={prompt.styleId}
          heightPreset={prompt.heightPreset}
          styleConfig={prompt.styleConfig}
          coverImage={prompt.coverImage}
          coverTone={prompt.coverTone}
        />
      </div>

      {/* Card Footer: tags (left) + actions (right) */}
      <div className="px-2 pt-3 pb-2">
        <div className="flex items-center justify-between gap-2">
          {/* Left bottom: category tags */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {prompt.categories.slice(0, 2).map((category) => (
              <span
                key={category}
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                  category === '未分类'
                    ? 'bg-transparent border border-dashed border-[#C7C7CC] text-[#AEAEB2]'
                    : 'bg-[#F5F5F7] text-[#86868B]'
                }`}
              >
                {category}
              </span>
            ))}
            {prompt.categories.length > 2 && (
              <span className="text-[11px] text-[#AEAEB2] shrink-0">
                +{prompt.categories.length - 2}
              </span>
            )}
          </div>

          {/* Right bottom: one-click copy & favorite */}
          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={(e) => onCopy(prompt, e)}
              aria-label="一键复制提示词"
              title="一键复制提示词"
              className="h-8 w-8 rounded-full border border-black/[0.06] bg-white hover:bg-[#F5F5F7] flex items-center justify-center transition-colors duration-150 shadow-xs"
            >
              {isCopied ? (
                <Check className="w-3.5 h-3.5 text-[#34C759]" strokeWidth={2.4} />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#6E6E73]" strokeWidth={2} />
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.84 }}
              animate={isFavorited ? { scale: [1, 1.18, 1] } : { scale: 1 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => onToggleFavorite(prompt.id, e)}
              aria-label={isFavorited ? '取消收藏' : '收藏提示词'}
              title={isFavorited ? '取消收藏' : '收藏提示词'}
              className="h-8 w-8 rounded-full border border-black/[0.06] bg-white hover:bg-[#F5F5F7] flex items-center justify-center transition-colors duration-150 shadow-xs"
            >
              <Heart
                className={`w-3.5 h-3.5 text-[#6E6E73] transition-colors ${
                  isFavorited ? 'fill-[#FF3B30] text-[#FF3B30]' : ''
                }`}
                strokeWidth={2}
              />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
