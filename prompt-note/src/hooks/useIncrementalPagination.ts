import { useEffect, useState } from 'react';

/**
 * 增量分页：默认只展示第一页，调用 loadMore 逐页追加。
 * resetKey 变化（筛选/搜索/标签页切换）时回到第一页；
 * 列表本身变化（收藏、编辑、删除等）不会打断当前浏览进度。
 */
export function useIncrementalPagination<T>(items: T[], resetKey: string, pageSize = 20) {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  const total = items.length;
  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < total;
  const remaining = total - visibleItems.length;

  const loadMore = () => setVisibleCount((prev) => prev + pageSize);

  return { visibleItems, hasMore, loadMore, visibleCount: visibleItems.length, total, remaining };
}
