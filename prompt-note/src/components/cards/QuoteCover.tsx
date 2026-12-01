import React, { useMemo } from 'react';
import { CARD_STYLES, HEIGHT_PRESET_LABELS } from '../../constants/cardStyles';
import { CardHeightPreset, CardStyleConfig, CardStyleId } from '../../types/prompt';

interface QuoteCoverProps {
  quote: string;
  title?: string;
  highlightText?: string;
  styleId: CardStyleId;
  heightPreset?: CardHeightPreset;
  size?: 'feed' | 'modal' | 'preview';
  children?: React.ReactNode;
  /** 自定义/随机配色，有值时优先于 styleId */
  styleConfig?: CardStyleConfig;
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
}: QuoteCoverProps) {
  const style: CardStyleConfig =
    styleConfig ?? CARD_STYLES[styleId] ?? CARD_STYLES['lemon-note'];

  const minHeightClass =
    size === 'modal'
      ? 'min-h-[340px] sm:min-h-[400px]'
      : size === 'preview'
      ? HEIGHT_PRESET_LABELS[heightPreset].minHeightClass
      : HEIGHT_PRESET_LABELS[heightPreset].minHeightClass;

  const renderedQuote = useMemo(() => {
    const trimmedHighlight = highlightText?.trim();
    if (!trimmedHighlight) return quote;

    const index = quote.indexOf(trimmedHighlight);
    if (index === -1) return quote;

    const before = quote.slice(0, index);
    const match = quote.slice(index, index + trimmedHighlight.length);
    const after = quote.slice(index + trimmedHighlight.length);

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
  }, [quote, highlightText, style.highlightColor]);

  return (
    <div
      className={`relative w-full ${minHeightClass} rounded-[18px] border flex flex-col justify-between p-6 select-none transition-colors duration-300`}
      style={{
        backgroundColor: style.bgColor,
        borderColor: style.borderColor,
      }}
    >
      {/* Top row: Signature opening quotation mark + optional overlay controls */}
      <div className="flex items-start justify-between gap-2">
        <svg
          width="32"
          height="24"
          viewBox="0 0 36 28"
          fill="none"
          aria-hidden="true"
          className="shrink-0 mt-0.5 transition-colors duration-300"
        >
          <path
            d="M14.4 2.8C8.6 5.6 5.2 10.2 4.8 15.6C6.2 15.1 7.6 14.9 9.1 15C12.7 15.2 15.3 17.9 15.3 21.4C15.3 25 12.4 27.8 8.7 27.8C4.4 27.8 1.2 24.3 1.2 19.2C1.2 11.4 5.8 4.4 13.1 0.8L14.4 2.8ZM33.2 2.8C27.4 5.6 24 10.2 23.6 15.6C25 15.1 26.4 14.9 27.9 15C31.5 15.2 34.1 17.9 34.1 21.4C34.1 25 31.2 27.8 27.5 27.8C23.2 27.8 20 24.3 20 19.2C20 11.4 24.6 4.4 31.9 0.8L33.2 2.8Z"
            fill={style.accentColor}
          />
        </svg>

        {children}
      </div>

      {/* Center: title above, quote below */}
      <div className="my-auto py-5">
        {/* Title as an eyebrow above the big quote text */}
        {title && (
          <h3
            className={`mb-4 pb-3 border-b border-current/[0.12] font-semibold leading-[1.45] tracking-tight line-clamp-2 transition-colors duration-300 ${
              size === 'modal' ? 'text-[16px]' : 'text-[14px]'
            }`}
            style={{ color: style.textColor }}
          >
            {title}
          </h3>
        )}

        <p
          className={`${
            size === 'modal' ? 'text-[22px] sm:text-[24px]' : 'text-[18px] sm:text-[19px]'
          } font-medium leading-[1.65] tracking-[-0.01em] break-words transition-colors duration-300`}
          style={{ color: style.textColor }}
        >
          {renderedQuote}
        </p>
      </div>

      {/* Bottom-right signature horizontal dash */}
      <div className="flex justify-end">
        <span
          aria-hidden="true"
          className="inline-block w-5 h-[4px] rounded-[1px] transition-colors duration-300"
          style={{ backgroundColor: style.accentColor }}
        />
      </div>
    </div>
  );
}
