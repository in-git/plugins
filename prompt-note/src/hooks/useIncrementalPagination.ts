import { useEffect, useRef, useState } from 'react';

/**
 * 触底增量分页：默认只展示第一页，滚动到底部时自动追加下一页。
 * resetKey 变化（筛选/搜索/标签页切换）时回到第一页；
 * 列表本身变化（收藏、编辑、删除等）不会打断当前浏览进度。
 */
export function useIncrementalPagination<T>(items: T[], resetKey: string, pageSize = 20) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  const total = items.length;
  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < total;
  const remaining = total - visibleItems.length;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => prev + pageSize);
        }
      },
      { rootMargin: '240px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, pageSize, visibleCount]);

  return {
    visibleItems,
    hasMore,
    sentinelRef,
    visibleCount: visibleItems.length,
    total,
    remaining,
  };
}
