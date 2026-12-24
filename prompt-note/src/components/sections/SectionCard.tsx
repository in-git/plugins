import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, Heart } from 'lucide-react';
import { CARD_STYLES } from '../../constants/cardStyles';
import { PromptCard } from '../../types/prompt';
import { mergeCardText } from '../../utils/cardText';

interface SectionCardProps {
  prompt: PromptCard;
  isFavorited: boolean;
  isCopied: boolean;
  onSelect: (prompt: PromptCard) => void;
  onCopy: (prompt: PromptCard, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  index?: number;
}

export function SectionCard({
  prompt,
  isFavorited,
  isCopied,
  onSelect,
  onCopy,
  onToggleFavorite,
  index = 0,
}: SectionCardProps) {
  const style = prompt.styleConfig ?? CARD_STYLES[prompt.styleId] ?? CARD_STYLES['lemon-note'];
  const mergedQuote = useMemo(
    () => mergeCardText(prompt.title, prompt.coverQuote),
    [prompt.title, prompt.coverQuote]
  );

  const renderedQuote = useMemo(() => {
    const trimmedHighlight = prompt.highlightText?.trim();
    if (!trimmedHighlight) return mergedQuote;
    const at = mergedQuote.indexOf(trimmedHighlight);
    if (at === -1) return mergedQuote;
    return (
      <>
        {mergedQuote.slice(0, at)}
        <span className="relative inline-block z-0 px-[1px]">
          <span className="relative z-10">{mergedQuote.slice(at, at + trimmedHighlight.length)}</span>
          <span
            aria-hidden="true"
            className="absolute left-[-2px] right-[-2px] bottom-[2px] h-[38%] -z-0 rounded-[2px]"
            style={{ backgroundColor: style.highlightColor }}
          />
        </span>
        {mergedQuote.slice(at + trimmedHighlight.length)}
      </>
    );
  }, [mergedQuote, prompt.highlightText, style.highlightColor]);

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{
        duration: 0.3,
        delay: Math.min(index * 0.025, 0.2),
        ease: [0.16, 1, 0.3, 1],
      }}
      onClick={() => onSelect(prompt)}
      className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:rounded-[10px]"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(prompt);
        }
      }}
    >
      {/* Landscape thumbnail */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[10px] border border-black/[0.06] bg-[#F5F5F7] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.015]">
        {prompt.coverImage ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url("${prompt.coverImage}")` }}
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center px-3 py-2"
            style={{ backgroundColor: style.bgColor, borderColor: style.borderColor }}
          >
            <p
              className="text-center font-medium leading-[1.1] tracking-[-0.01em] line-clamp-2 text-[24px] sm:text-[28px] lg:text-[32px] break-words"
              style={{ color: style.textColor }}
            >
              {renderedQuote}
            </p>
          </div>
        )}

        {/* Hover overlay: copy & favorite actions */}
        <div
          className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-end gap-1.5 p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={(e) => onCopy(prompt, e)}
            aria-label="一键复制提示词"
            title="一键复制提示词"
            className="h-8 w-8 rounded-full border border-black/[0.06] bg-white/95 hover:bg-white flex items-center justify-center transition-colors duration-150 shadow-sm backdrop-blur-sm"
          >
            {isCopied ? (
              <Check className="w-4 h-4 text-[#34C759]" strokeWidth={2.4} />
            ) : (
              <Copy className="w-4 h-4 text-[#1D1D1F]" strokeWidth={2} />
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
            className="h-8 w-8 rounded-full border border-black/[0.06] bg-white/95 hover:bg-white flex items-center justify-center transition-colors duration-150 shadow-sm backdrop-blur-sm"
          >
            <Heart
              className={`w-4 h-4 text-[#1D1D1F] transition-colors ${
                isFavorited ? 'fill-[#FF3B30] text-[#FF3B30]' : ''
              }`}
              strokeWidth={2}
            />
          </motion.button>
        </div>
      </div>

      {/* Single-line title, matching reference */}
      <h3
        className="mt-2 font-medium text-[#1D1D1F] truncate text-[14px] sm:text-[16px] lg:text-[18px]"
        title={prompt.title}
      >
        {prompt.title}
      </h3>
    </motion.article>
  );
}
