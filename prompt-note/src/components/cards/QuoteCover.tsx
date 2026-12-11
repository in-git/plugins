import React, { useMemo } from 'react';
import { CARD_STYLES, getCardMinHeightClass } from '../../constants/cardStyles';
import { CardHeightPreset, CardStyleConfig, CardStyleId } from '../../types/prompt';
import { mergeCardText } from '../../utils/cardText';
import { type CoverTone } from '../../utils/coverTone';
import { isExtensionPage } from '../../utils/runtime';

interface QuoteCoverProps {
  quote: string;
  title?: string;
  highlightText?: string;
  styleId: CardStyleId;
  heightPreset?: CardHeightPreset;
  size?: 'feed' | 'modal' | 'preview' | 'mini';
  children?: React.ReactNode;
  /** 自定义/随机配色，有值时优先于 styleId */
  styleConfig?: CardStyleConfig;
  /** 填充父容器高度（详情弹窗左右等高时使用） */
  fillHeight?: boolean;
  /** 封面底图（WebP data URL）；标题置底，叠加底部小面积黑色渐变 */
  coverImage?: string;
  /** 保留兼容字段，当前样式不再按明暗变色 */
  coverTone?: CoverTone;
}

export function QuoteCover({
  quote,
  title,
  highlightText,
  styleId,
  heightPreset = 'standard',
  size = 'feed',
  children,
  styleConfig,
  fillHeight = false,
  coverImage,
}: QuoteCoverProps) {
  const style: CardStyleConfig =
    styleConfig ?? CARD_STYLES[styleId] ?? CARD_STYLES['lemon-note'];

  const minHeightClass =
    size === 'modal'
      ? 'min-h-[340px] sm:min-h-[400px]'
      : getCardMinHeightClass(heightPreset);

  const quoteSizeClass =
    size === 'mini'
      ? 'text-[15px]'
      : size === 'modal'
      ? 'text-[22px] sm:text-[24px]'
      : isExtensionPage()
      ? 'text-[21px] sm:text-[24px]'
      : 'text-[18px] sm:text-[32px]';

  const mergedQuote = useMemo(() => mergeCardText(title, quote), [title, quote]);

  const renderedQuote = useMemo(() => {
    const trimmedHighlight = highlightText?.trim();
    if (!trimmedHighlight) return mergedQuote;

    const index = mergedQuote.indexOf(trimmedHighlight);
    if (index === -1) return mergedQuote;

    const before = mergedQuote.slice(0, index);
    const match = mergedQuote.slice(index, index + trimmedHighlight.length);
    const after = mergedQuote.slice(index + trimmedHighlight.length);

    return (
      <>
        {before}
        <span className="relative inline-block z-0 px-[1px]">
          <span className="relative z-10">{match}</span>
          <span
            aria-hidden="true"
            className="absolute left-[-2px] right-[-2px] bottom-[2px] h-[38%] -z-0 rounded-[2px] transition-colors duration-200"
            style={{ backgroundColor: style.highlightColor }}
          />
        </span>
        {after}
      </>
    );
  }, [mergedQuote, highlightText, style.highlightColor]);

  return (
    <div
      className={`relative w-full ${fillHeight ? 'h-full min-h-0' : minHeightClass} rounded-[18px] border flex flex-col justify-between ${size === 'mini' ? 'p-3' : 'p-6'} select-none transition-colors duration-300`}
      style={{
        backgroundColor: style.bgColor,
        borderColor: style.borderColor,
      }}
    >
      {coverImage && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-[17px] bg-cover bg-center"
            style={{ backgroundImage: `url("${coverImage}")` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[46%] rounded-[17px]"
            style={{
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              maskImage: 'linear-gradient(to top, #000 0%, #000 40%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to top, #000 0%, #000 40%, transparent 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[46%] rounded-[17px]"
            style={{
              backgroundImage: 'linear-gradient(to top, rgba(0, 0, 0, 0.85), rgba(0, 0, 0, 0))',
            }}
          />
        </>
      )}

      {/* Top row: Signature opening quotation mark + optional overlay controls */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <svg
          width={size === 'mini' ? 20 : 32}
          height={size === 'mini' ? 15 : 24}
          viewBox="0 0 36 28"
          fill="none"
          aria-hidden="true"
          className="shrink-0 mt-0.5 transition-colors duration-300"
          style={
            coverImage ? { filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.4))' } : undefined
          }
        >
          <path
            d="M14.4 2.8C8.6 5.6 5.2 10.2 4.8 15.6C6.2 15.1 7.6 14.9 9.1 15C12.7 15.2 15.3 17.9 15.3 21.4C15.3 25 12.4 27.8 8.7 27.8C4.4 27.8 1.2 24.3 1.2 19.2C1.2 11.4 5.8 4.4 13.1 0.8L14.4 2.8ZM33.2 2.8C27.4 5.6 24 10.2 23.6 15.6C25 15.1 26.4 14.9 27.9 15C31.5 15.2 34.1 17.9 34.1 21.4C34.1 25 31.2 27.8 27.5 27.8C23.2 27.8 20 24.3 20 19.2C20 11.4 24.6 4.4 31.9 0.8L33.2 2.8Z"
            fill={coverImage ? '#FFFFFF' : style.accentColor}
          />
        </svg>

        {children}
      </div>

      {/* 标题置于底部：与图片底部渐层叠在一起 */}
      <div
        className={`relative z-10 ${coverImage ? 'mt-auto' : 'my-auto'} ${
          size === 'mini' ? 'py-2' : 'py-5'
        }`}
      >
        <p
          className={`${quoteSizeClass} font-medium leading-[1.65] tracking-[-0.01em] whitespace-pre-line break-words transition-colors duration-300`}
          style={
            coverImage
              ? {
                  color: '#FFFFFF',
                  textShadow: '0 2px 12px rgba(0, 0, 0, 0.86), 0 1px 2px rgba(0, 0, 0, 0.7)',
                }
              : { color: style.textColor }
          }
        >
          {renderedQuote}
        </p>
      </div>

      {/* Bottom-right signature horizontal dash */}
      <div className="relative z-10 flex justify-end">
        <span
          aria-hidden="true"
          className={`inline-block ${size === 'mini' ? 'w-3 h-[3px]' : 'w-5 h-[4px]'} rounded-[1px] transition-colors duration-300`}
          style={{
            backgroundColor: coverImage ? '#FFFFFF' : style.accentColor,
            ...(coverImage ? { filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.4))' } : {}),
          }}
        />
      </div>
    </div>
  );
}
