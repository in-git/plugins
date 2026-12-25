import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import { CategoryProvider } from './CategoryContext';
import { SplashTransition } from '../components/layout/SplashTransition';
import { CreatePromptPayload, PromptCard } from '../types/prompt';

interface PromptContextValue {
  /** 我的创建 + 我收藏的卡片 */
  prompts: PromptCard[];
  /** 前台展示的卡片：管理员创建且公开可见 */
  discoverPrompts: PromptCard[];
  /** 当前用户创建的卡片 */
  myPrompts: PromptCard[];
  favoriteIds: string[];
  favoritePrompts: PromptCard[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** 前台创建：写入后端并绑定到当前用户 */
  addPrompt: (payload: CreatePromptPayload) => Promise<PromptCard>;
  /** 后台发布：写入后端并在前台展示，必须携带管理员 token */
  publishPrompt: (payload: CreatePromptPayload, token: string) => Promise<PromptCard>;
  /** 删除当前用户创建的卡片 */
  deleteCustomPrompt: (id: string) => Promise<void>;
  /** 判断是否为当前用户创建的卡片（仅此类卡片支持前台编辑） */
  isLocalCard: (id: string) => boolean;
  /** 更新当前用户创建的卡片 */
  updateLocalPrompt: (id: string, patch: Partial<CreatePromptPayload>) => Promise<PromptCard | undefined>;
  /** 从服务端重新加载卡片与收藏（导入等操作后刷新） */
  reload: () => void;
}

const PromptContext = createContext<PromptContextValue | null>(null);

type CardWithFavorite = PromptCard & { isFavorite: boolean };

function readError(data: unknown, fallback: string): string {
  return (data as { error?: string } | null)?.error || fallback;
}

export function PromptProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady, requireAuth } = useAuth();
  const [discoverCards, setDiscoverCards] = useState<PromptCard[]>([]);
  const [myCards, setMyCards] = useState<PromptCard[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const discoverRes = await fetch('/api/prompts?scope=discover', {
          signal: controller.signal,
        });
        if (!discoverRes.ok) throw new Error(`HTTP ${discoverRes.status}`);
        const discover = (await discoverRes.json()) as CardWithFavorite[];
        if (cancelled) return;
        setDiscoverCards(discover.filter((p) => p.isVisible !== false));

        if (user) {
          const [mineRes, favoritesRes] = await Promise.all([
            fetch('/api/prompts?scope=mine', { signal: controller.signal }),
            fetch('/api/favorites', { signal: controller.signal }),
          ]);
          if (!mineRes.ok || !favoritesRes.ok) throw new Error('加载个人数据失败');
          const mine = (await mineRes.json()) as CardWithFavorite[];
          const favorites = (await favoritesRes.json()) as string[];
          if (cancelled) return;
          setMyCards(mine);
          setFavoriteIds(favorites);
        } else {
          setMyCards([]);
          setFavoriteIds([]);
        }
      } catch {
        if (!cancelled) toast.error('加载提示词卡片失败，请确认后端服务已启动');
      } finally {
        clearTimeout(timer);
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.id, authReady, reloadTick]);

  const prompts = useMemo(() => {
    const byId = new Map<string, PromptCard>();
    [...myCards, ...discoverCards].forEach((card) => byId.set(card.id, card));
    return Array.from(byId.values());
  }, [myCards, discoverCards]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const isFavorite = useCallback((id: string) => favoriteSet.has(id), [favoriteSet]);

  const toggleFavorite = useCallback(
    (id: string) => {
      if (!user) {
        requireAuth('/myprompts');
        toast('请先登录后再收藏');
        return;
      }
      const exists = favoriteSet.has(id);
      fetch(`/api/favorites/${encodeURIComponent(id)}`, {
        method: exists ? 'DELETE' : 'POST',
      })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          if (exists) {
            toast('已取消收藏');
            setFavoriteIds((prev) => prev.filter((item) => item !== id));
          } else {
            toast.success('已添加到我的收藏');
            setFavoriteIds((prev) => [id, ...prev]);
          }
        })
        .catch(() => toast.error('收藏操作失败，请稍后重试'));
    },
    [user, requireAuth, favoriteSet]
  );

  const addPrompt = useCallback(
    async (payload: CreatePromptPayload): Promise<PromptCard> => {
      const res = await fetch('/api/user/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(readError(await res.json().catch(() => null), '创建失败'));
      }
      const card = (await res.json()) as PromptCard;
      setMyCards((prev) => [card, ...prev]);
      toast.success('新提示词卡片已保存到我的创建');
      return card;
    },
    []
  );

  const publishPrompt = useCallback(
    async (payload: CreatePromptPayload, token: string): Promise<PromptCard> => {
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(readError(await res.json().catch(() => null), '发布失败'));
      }
      const card = (await res.json()) as PromptCard;
      setDiscoverCards((prev) => [card, ...prev]);
      toast.success('新提示词卡片已发布');
      return card;
    },
    []
  );

  const deleteCustomPrompt = useCallback(async (id: string): Promise<void> => {
    try {
      const res = await fetch(`/api/user/prompts/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        throw new Error(readError(await res.json().catch(() => null), '删除失败'));
      }
      setMyCards((prev) => prev.filter((card) => card.id !== id));
      setFavoriteIds((prev) => prev.filter((favId) => favId !== id));
      toast('已删除卡片');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败');
    }
  }, []);

  const isLocalCard = useCallback(
    (id: string) => myCards.some((card) => card.id === id),
    [myCards]
  );

  const updateLocalPrompt = useCallback(
    async (id: string, patch: Partial<CreatePromptPayload>): Promise<PromptCard | undefined> => {
      const res = await fetch(`/api/user/prompts/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        throw new Error(readError(await res.json().catch(() => null), '保存失败'));
      }
      const updated = (await res.json()) as PromptCard;
      setMyCards((prev) => prev.map((card) => (card.id === id ? updated : card)));
      toast.success('修改已保存');
      return updated;
    },
    []
  );

  const favoritePrompts = useMemo(
    () => prompts.filter((p) => favoriteSet.has(p.id)),
    [prompts, favoriteSet]
  );

  const value = useMemo(
    () => ({
      prompts,
      discoverPrompts: discoverCards,
      myPrompts: myCards,
      favoriteIds,
      favoritePrompts,
      isFavorite,
      toggleFavorite,
      addPrompt,
      publishPrompt,
      deleteCustomPrompt,
      isLocalCard,
      updateLocalPrompt,
      reload,
    }),
    [
      prompts,
      discoverCards,
      myCards,
      favoriteIds,
      favoritePrompts,
      isFavorite,
      toggleFavorite,
      addPrompt,
      publishPrompt,
      deleteCustomPrompt,
      isLocalCard,
      updateLocalPrompt,
      reload,
    ]
  );

  return (
    <CategoryProvider>
      <PromptContext.Provider value={value}>
        <SplashTransition loading={!authReady || loading} />
        {!authReady || loading ? null : children}
      </PromptContext.Provider>
    </CategoryProvider>
  );
}

export function usePromptStore(): PromptContextValue {
  const context = useContext(PromptContext);
  if (!context) {
    throw new Error('usePromptStore must be used within a PromptProvider');
  }
  return context;
}
