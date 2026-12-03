import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { PromptCard } from '../../types/prompt';
import { PromptMasonryCard } from '../cards/PromptMasonryCard';
import { getCardHeightWeight } from '../../constants/cardStyles';
import { isExtensionPage } from '../../utils/runtime';

interface MasonryGridProps {
  items: PromptCard[];
  isFavorite: (id: string) => boolean;
  copiedId: string | null;
  onSelect: (prompt: PromptCard) => void;
  onCopy: (prompt: PromptCard, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  /** 1-5 列；传入时优先于按屏幕宽度自动计算的列数 */
  columnsOverride?: number;
}

/** 网页默认 5 列；浏览器扩展（含 Edge）默认 2 列 */
export function getDefaultColumnCount(): number {
  return isExtensionPage() ? 2 : 5;
}

export function getColumnCount(width: number): number {
  if (isExtensionPage()) return 2;
  if (width >= 1280) return 5;
  if (width >= 960) return 3;
  if (width >= 600) return 2;
  return 1;
}

export function MasonryGrid({
  items,
  isFavorite,
  copiedId,
  onSelect,
  onCopy,
  onToggleFavorite,
  columnsOverride,
}: MasonryGridProps) {
  const [autoColumnCount, setAutoColumnCount] = useState<number>(() =>
    typeof window !== 'undefined' ? getColumnCount(window.innerWidth) : getDefaultColumnCount()
  );

  useEffect(() => {
    const handleResize = () => {
      setAutoColumnCount(getColumnCount(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const finalColumnCount =
    columnsOverride && columnsOverride >= 1 && columnsOverride <= 5
      ? columnsOverride
      : autoColumnCount;

  const columns = useMemo(() => {
    const cols: PromptCard[][] = Array.from({ length: finalColumnCount }, () => []);
    const colHeights = new Array<number>(finalColumnCount).fill(0);

    items.forEach((item) => {
      let shortestIndex = 0;
      for (let i = 1; i < finalColumnCount; i++) {
        if (colHeights[i] < colHeights[shortestIndex]) {
          shortestIndex = i;
        }
      }
      cols[shortestIndex].push(item);
      const estimatedTextHeight = 84 + Math.min(item.description.length, 80) * 0.4;
      colHeights[shortestIndex] += getCardHeightWeight(item.heightPreset) + estimatedTextHeight;
    });

    return cols;
  }, [items, finalColumnCount]);

  return (
    <div className="flex items-start gap-4 sm:gap-5">
      {columns.map((colItems, colIdx) => (
        <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-4 sm:gap-5">
          <AnimatePresence mode="popLayout">
            {colItems.map((prompt, itemIdx) => (
              <PromptMasonryCard
                key={prompt.id}
                prompt={prompt}
                isFavorited={isFavorite(prompt.id)}
                isCopied={copiedId === prompt.id}
                onSelect={onSelect}
                onCopy={onCopy}
                onToggleFavorite={onToggleFavorite}
                index={colIdx + itemIdx * finalColumnCount}
              />
            ))}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}
