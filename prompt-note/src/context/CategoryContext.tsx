import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PROMPT_CATEGORIES } from '../constants/cardStyles';
import { PromptCategory } from '../types/prompt';

const CATEGORY_CHANNEL = 'promptnote:categories';
const CATEGORY_VERSION_KEY = 'promptnote:categories_version';

interface CategoryContextValue {
  /** 来自 GET /api/categories 的分类；请求失败时保留上一次成功结果或内置回退 */
  categories: PromptCategory[];
  /** 重新拉取分类，不触发跨标签页通知 */
  refreshCategories: () => Promise<void>;
  /** 后台分类变更后调用：刷新自身并通知其他标签页/窗口 */
  notifyCategoriesChanged: () => Promise<void>;
}

const CategoryContext = createContext<CategoryContextValue | null>(null);

function normalizeCategories(input: unknown): PromptCategory[] {
  if (!Array.isArray(input)) return [];
  const names = input
    .map((item) =>
      typeof item === 'string' ? item : ((item as { name?: unknown } | null)?.name ?? '')
    )
    .filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
    .map((name) => name.trim());
  return Array.from(new Set(names));
}

function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

export function CategoryProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<PromptCategory[]>(PROMPT_CATEGORIES);
  const requestId = useRef(0);
  const clientId = useRef(createClientId());

  const refreshCategories = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const names = normalizeCategories(await res.json());
      // 只应用最新一次请求的结果，避免并发刷新时旧响应覆盖新分类
      if (currentRequest !== requestId.current) return;
      if (names.length) setCategories(names);
    } catch {
      // 保留上一次成功结果或内置回退，网络抖动不影响页面可用性
    }
  }, []);

  const notifyCategoriesChanged = useCallback(async () => {
    await refreshCategories();

    try {
      const channel = new BroadcastChannel(CATEGORY_CHANNEL);
      channel.postMessage({ type: 'categories-changed', source: clientId.current });
      channel.close();
    } catch {
      // 不支持 BroadcastChannel 时依赖下方 localStorage 事件兜底
    }

    try {
      localStorage.setItem(CATEGORY_VERSION_KEY, String(Date.now()));
    } catch {
      // 隐私模式下写入失败可忽略，当前标签页已通过 refreshCategories 更新
    }
  }, [refreshCategories]);

  useEffect(() => {
    void refreshCategories();

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CATEGORY_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { type?: string; source?: string } | null;
        if (data?.type === 'categories-changed' && data.source !== clientId.current) {
          void refreshCategories();
        }
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === CATEGORY_VERSION_KEY) void refreshCategories();
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void refreshCategories();
    };

    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisible);
    window.addEventListener('focus', handleVisible);

    return () => {
      channel?.close();
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisible);
      window.removeEventListener('focus', handleVisible);
    };
  }, [refreshCategories]);

  const value = useMemo(
    () => ({ categories, refreshCategories, notifyCategoriesChanged }),
    [categories, refreshCategories, notifyCategoriesChanged]
  );

  return <CategoryContext.Provider value={value}>{children}</CategoryContext.Provider>;
}

export function useCategories(): CategoryContextValue {
  const context = useContext(CategoryContext);
  if (!context) {
    throw new Error('useCategories must be used within a CategoryProvider');
  }
  return context;
}
