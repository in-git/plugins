import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PROMPT_CATEGORIES } from '../constants/cardStyles';
import { useAuth } from './AuthContext';
import { PromptCategory, UserCategoryItem } from '../types/prompt';

const CATEGORY_CHANNEL = 'promptnote:categories';
const CATEGORY_VERSION_KEY = 'promptnote:categories_version';

interface CategoryContextValue {
  /** 来自 GET /api/categories 的全局分类；请求失败时保留上一次成功结果或内置回退 */
  categories: PromptCategory[];
  /** 当前登录用户的自定义分类名称，仅自己可见 */
  userCategories: PromptCategory[];
  /** 本人分类的完整信息（含 id 与使用数量），供「我的分类」管理页使用 */
  userCategoryItems: UserCategoryItem[];
  /** 全局 + 本人分类，供新建/编辑卡片时选择 */
  selectableCategories: PromptCategory[];
  /** 重新拉取分类，不触发跨标签页通知 */
  refreshCategories: () => Promise<void>;
  /** 后台分类变更后调用：刷新自身并通知其他标签页/窗口 */
  notifyCategoriesChanged: () => Promise<void>;
  /** 重新拉取当前用户分类，不触发跨标签页通知 */
  refreshUserCategories: () => Promise<void>;
  /** 用户分类变更后调用：刷新自身并通知其他标签页/窗口 */
  notifyUserCategoriesChanged: () => Promise<void>;
  /** 新增本人分类，成功后自动刷新并通知其他标签页 */
  addUserCategory: (name: string) => Promise<void>;
  /** 重命名本人分类，卡片上的标签会同步更新 */
  renameUserCategory: (id: string, name: string) => Promise<void>;
  /** 删除本人分类，卡片上的该标签会同步移除 */
  deleteUserCategory: (id: string) => Promise<void>;
  /** 按传入的 id 顺序保存本人分类排序 */
  reorderUserCategories: (ids: string[]) => Promise<void>;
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

function normalizeUserCategoryItems(input: unknown): UserCategoryItem[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      const row = item as Partial<UserCategoryItem> | null;
      const name = typeof row?.name === 'string' ? row.name.trim() : '';
      if (!name || typeof row?.id !== 'string') return null;
      return {
        id: row.id,
        name,
        sortOrder: typeof row.sortOrder === 'number' ? row.sortOrder : 0,
        usageCount: typeof row.usageCount === 'number' ? row.usageCount : 0,
      };
    })
    .filter((item): item is UserCategoryItem => item !== null);
}

async function requestUserCategory(path: string, init: RequestInit): Promise<void> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error || '操作失败，请稍后重试');
  }
}

function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

export function CategoryProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const userId = user?.id;
  const [categories, setCategories] = useState<PromptCategory[]>(PROMPT_CATEGORIES);
  const [userCategoryItems, setUserCategoryItems] = useState<UserCategoryItem[]>([]);
  const requestId = useRef(0);
  const userRequestId = useRef(0);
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

  const refreshUserCategories = useCallback(async () => {
    if (!authReady) return;
    if (!userId) {
      userRequestId.current += 1;
      setUserCategoryItems([]);
      return;
    }
    const currentRequest = ++userRequestId.current;
    try {
      const res = await fetch('/api/user/categories', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = normalizeUserCategoryItems(await res.json());
      if (currentRequest !== userRequestId.current) return;
      setUserCategoryItems(items);
    } catch {
      // 保留上一次成功结果，网络抖动不影响页面可用性
    }
  }, [authReady, userId]);

  const broadcastCategoriesChanged = useCallback(
    (type: 'categories-changed' | 'user-categories-changed') => {
      try {
        const channel = new BroadcastChannel(CATEGORY_CHANNEL);
        channel.postMessage({ type, source: clientId.current });
        channel.close();
      } catch {
        // 不支持 BroadcastChannel 时依赖下方 localStorage 事件兜底
      }

      try {
        localStorage.setItem(CATEGORY_VERSION_KEY, String(Date.now()));
      } catch {
        // 隐私模式下写入失败可忽略，当前标签页已通过本地刷新更新
      }
    },
    []
  );

  const notifyCategoriesChanged = useCallback(async () => {
    await refreshCategories();
    broadcastCategoriesChanged('categories-changed');
  }, [refreshCategories, broadcastCategoriesChanged]);

  const notifyUserCategoriesChanged = useCallback(async () => {
    await refreshUserCategories();
    broadcastCategoriesChanged('user-categories-changed');
  }, [refreshUserCategories, broadcastCategoriesChanged]);

  const userCategories = useMemo(
    () => userCategoryItems.map((item) => item.name),
    [userCategoryItems]
  );

  const addUserCategory = useCallback(
    async (name: string) => {
      await requestUserCategory('/api/user/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      await notifyUserCategoriesChanged();
    },
    [notifyUserCategoriesChanged]
  );

  const renameUserCategory = useCallback(
    async (id: string, name: string) => {
      await requestUserCategory(`/api/user/categories/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ name }),
      });
      await notifyUserCategoriesChanged();
    },
    [notifyUserCategoriesChanged]
  );

  const deleteUserCategory = useCallback(
    async (id: string) => {
      await requestUserCategory(`/api/user/categories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await notifyUserCategoriesChanged();
    },
    [notifyUserCategoriesChanged]
  );

  const reorderUserCategories = useCallback(
    async (ids: string[]) => {
      await requestUserCategory('/api/user/categories/reorder', {
        method: 'PUT',
        body: JSON.stringify({ ids }),
      });
      await notifyUserCategoriesChanged();
    },
    [notifyUserCategoriesChanged]
  );

  const selectableCategories = useMemo(
    () => Array.from(new Set([...categories, ...userCategories])),
    [categories, userCategories]
  );

  const refreshAllCategories = useCallback(async () => {
    await Promise.all([refreshCategories(), refreshUserCategories()]);
  }, [refreshCategories, refreshUserCategories]);

  useEffect(() => {
    void refreshAllCategories();

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CATEGORY_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { type?: string; source?: string } | null;
        if (
          (data?.type === 'categories-changed' || data?.type === 'user-categories-changed') &&
          data.source !== clientId.current
        ) {
          void refreshAllCategories();
        }
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === CATEGORY_VERSION_KEY) void refreshAllCategories();
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void refreshAllCategories();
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
  }, [refreshAllCategories]);

  const value = useMemo(
    () => ({
      categories,
      userCategories,
      userCategoryItems,
      selectableCategories,
      refreshCategories,
      notifyCategoriesChanged,
      refreshUserCategories,
      notifyUserCategoriesChanged,
      addUserCategory,
      renameUserCategory,
      deleteUserCategory,
      reorderUserCategories,
    }),
    [
      categories,
      userCategories,
      userCategoryItems,
      selectableCategories,
      refreshCategories,
      notifyCategoriesChanged,
      refreshUserCategories,
      notifyUserCategoriesChanged,
      addUserCategory,
      renameUserCategory,
      deleteUserCategory,
      reorderUserCategories,
    ]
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
