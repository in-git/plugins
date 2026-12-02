import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { TITLE_MAX_LENGTH } from '../constants/limits';
import { CreatePromptPayload, PromptCard } from '../types/prompt';
import {
  applyLocalBackup as applyLocalBackupToState,
  buildLocalBackup as buildLocalBackupFromState,
  LocalBackupApplyResult,
  LocalBackupImportMode,
  LocalCardsBackup,
} from '../utils/localBackup';
import { CategoryProvider } from './CategoryContext';

interface PromptContextValue {
  /** 我的提示词使用：本地卡片 + 后端允许显示的卡片 */
  prompts: PromptCard[];
  /** 发现广场使用：仅后端允许显示的卡片，不含本地卡片 */
  discoverPrompts: PromptCard[];
  favoriteIds: string[];
  favoritePrompts: PromptCard[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** 前台创建：只写浏览器本地存储，绝不写入后端数据库 */
  addPrompt: (payload: CreatePromptPayload) => Promise<PromptCard>;
  /** 后台发布：写入后端数据库并进入发现广场，必须携带管理员 token */
  publishPrompt: (payload: CreatePromptPayload, token: string) => Promise<PromptCard>;
  /** 仅删除浏览器本地卡片；数据库卡片由后台管理 */
  deleteCustomPrompt: (id: string) => void;
  /** 判断是否为本地创建的卡片（仅此类卡片支持前台编辑） */
  isLocalCard: (id: string) => boolean;
  /** 更新本地卡片字段，保留 id/createdAt，刷新 updatedAt，返回更新后的卡片 */
  updateLocalPrompt: (id: string, patch: Partial<CreatePromptPayload>) => PromptCard | undefined;
  /** 导出本地卡片与本地收藏为版本化备份对象 */
  buildLocalBackup: () => LocalCardsBackup;
  /** 导入本地备份：merge 合并不丢数据，replace 覆盖 */
  applyLocalBackup: (
    backup: LocalCardsBackup,
    mode: LocalBackupImportMode
  ) => LocalBackupApplyResult;
}

const PromptContext = createContext<PromptContextValue | null>(null);

const LOCAL_CARDS_KEY = 'promptnote:local_cards';
const LOCAL_FAVORITES_KEY = 'promptnote:local_favorites';

function readLocalCards(): PromptCard[] {
  try {
    const raw = localStorage.getItem(LOCAL_CARDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];

    const cards = (parsed as PromptCard[]).map((card) => {
      const title = (card.title ?? '').trim().slice(0, TITLE_MAX_LENGTH);
      const coverQuote =
        card.coverQuote?.trim() === card.title?.trim() ? title : card.coverQuote;
      return { ...card, title, coverQuote };
    });
    writeLocalCards(cards);
    return cards;
  } catch {
    return [];
  }
}

function writeLocalCards(cards: PromptCard[]) {
  try {
    localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
  } catch {
    toast.error('本地存储空间不足，卡片未能保存');
  }
}

function readLocalFavorites(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFavorites(ids: string[]) {
  try {
    localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    toast.error('本地存储空间不足，收藏未能保存');
  }
}

export function PromptProvider({ children }: { children: React.ReactNode }) {
  const [remoteCards, setRemoteCards] = useState<PromptCard[]>([]);
  const [localCards, setLocalCards] = useState<PromptCard[]>(() => readLocalCards());
  const [remoteFavoriteIds, setRemoteFavoriteIds] = useState<string[]>([]);
  const [localFavoriteIds, setLocalFavoriteIds] = useState<string[]>(() => readLocalFavorites());
  const [loading, setLoading] = useState(true);

  // 后端卡片来自 API；用户自建卡片来自浏览器本地存储
  useEffect(() => {
    let cancelled = false;

    fetch('/api/prompts')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<(PromptCard & { isFavorite: boolean })[]>;
      })
      .then((data) => {
        if (cancelled) return;
        // 后台隐藏的卡片在前台完全不显示
        const visible = data.filter((p) => p.isVisible !== false);
        setRemoteCards(visible);
        setRemoteFavoriteIds(visible.filter((p) => p.isFavorite).map((p) => p.id));
      })
      .catch(() => {
        if (!cancelled) toast.error('加载提示词卡片失败，请确认后端服务已启动');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const prompts = useMemo(() => [...localCards, ...remoteCards], [localCards, remoteCards]);
  const favoriteIds = useMemo(
    () => [...localFavoriteIds, ...remoteFavoriteIds],
    [localFavoriteIds, remoteFavoriteIds]
  );
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const localCardIds = useMemo(() => new Set(localCards.map((c) => c.id)), [localCards]);
  const isFavorite = useCallback((id: string) => favoriteSet.has(id), [favoriteSet]);

  const toggleFavorite = useCallback(
    (id: string) => {
      const exists = favoriteSet.has(id);

      // 本地卡片无法在后端收藏（接口会校验卡片必须存在），收藏状态一并存本地
      if (localCardIds.has(id)) {
        const next = exists
          ? localFavoriteIds.filter((item) => item !== id)
          : [id, ...localFavoriteIds];
        setLocalFavoriteIds(next);
        writeLocalFavorites(next);
        if (exists) {
          toast('已取消收藏');
        } else {
          toast.success('已添加到我的收藏');
        }
        return;
      }

      const method = exists ? 'DELETE' : 'POST';
      fetch(`/api/favorites/${encodeURIComponent(id)}`, { method })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          if (exists) {
            toast('已取消收藏');
            setRemoteFavoriteIds((prev) => prev.filter((item) => item !== id));
          } else {
            toast.success('已添加到我的收藏');
            setRemoteFavoriteIds((prev) => [id, ...prev]);
          }
        })
        .catch(() => toast.error('收藏操作失败，请稍后重试'));
    },
    [favoriteSet, localCardIds, localFavoriteIds]
  );

  const addPrompt = useCallback(
    async (payload: CreatePromptPayload): Promise<PromptCard> => {
      const now = Date.now();
      const card: PromptCard = {
        id: `local-${now}-${Math.random().toString(36).slice(2, 7)}`,
        title: payload.title.trim(),
        description: payload.description?.trim() ?? '',
        coverQuote: payload.coverQuote.trim(),
        highlightText: payload.highlightText?.trim() || undefined,
        promptContent: payload.promptContent.trim(),
        categories: payload.categories ?? [],
        styleId: payload.styleId ?? 'lemon-note',
        heightPreset: payload.heightPreset ?? 'standard',
        createdAt: now,
        updatedAt: now,
        isVisible: payload.isVisible ?? true,
        isCustom: true,
        styleConfig: payload.styleConfig,
        variableDefaults: payload.variableDefaults,
      };
      const next = [card, ...localCards];
      setLocalCards(next);
      writeLocalCards(next);
      toast.success('新提示词卡片已保存到本地');
      return card;
    },
    [localCards]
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
        const detail = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(detail?.error || '发布失败');
      }
      const card = (await res.json()) as PromptCard;
      setRemoteCards((prev) => [card, ...prev]);
      toast.success('新提示词卡片已发布到发现广场');
      return card;
    },
    []
  );

  const deleteCustomPrompt = useCallback(
    (id: string) => {
      if (!localCardIds.has(id)) {
        toast.error('云端卡片请在管理后台删除');
        return;
      }

      const nextCards = localCards.filter((card) => card.id !== id);
      setLocalCards(nextCards);
      writeLocalCards(nextCards);
      const nextFavorites = localFavoriteIds.filter((favId) => favId !== id);
      setLocalFavoriteIds(nextFavorites);
      writeLocalFavorites(nextFavorites);
      toast('已删除本地卡片');
    },
    [localCardIds, localCards, localFavoriteIds]
  );

  const isLocalCard = useCallback((id: string) => localCardIds.has(id), [localCardIds]);

  const updateLocalPrompt = useCallback(
    (id: string, patch: Partial<CreatePromptPayload>): PromptCard | undefined => {
      if (!localCardIds.has(id)) return undefined;
      const target = localCards.find((card) => card.id === id);
      if (!target) return undefined;
      const now = Date.now();
      const updated: PromptCard = {
        ...target,
        title: patch.title?.trim() ?? target.title,
        description: patch.description?.trim() ?? target.description,
        coverQuote: patch.coverQuote?.trim() ?? target.coverQuote,
        highlightText:
          patch.highlightText !== undefined
            ? patch.highlightText.trim() || undefined
            : target.highlightText,
        promptContent: patch.promptContent?.trim() ?? target.promptContent,
        categories: patch.categories ?? target.categories,
        styleId: patch.styleId ?? target.styleId,
        heightPreset: patch.heightPreset ?? target.heightPreset,
        styleConfig: patch.styleConfig !== undefined ? patch.styleConfig : target.styleConfig,
        variableDefaults:
          patch.variableDefaults !== undefined ? patch.variableDefaults : target.variableDefaults,
        isVisible: patch.isVisible ?? target.isVisible,
        updatedAt: now,
      };
      const next = localCards.map((card) => (card.id === id ? updated : card));
      setLocalCards(next);
      writeLocalCards(next);
      toast.success('修改已保存到本地');
      return updated;
    },
    [localCardIds, localCards]
  );

  const buildLocalBackup = useCallback(
    () => buildLocalBackupFromState(localCards, localFavoriteIds),
    [localCards, localFavoriteIds]
  );

  const applyLocalBackup = useCallback(
    (backup: LocalCardsBackup, mode: LocalBackupImportMode): LocalBackupApplyResult => {
      const next = applyLocalBackupToState(localCards, localFavoriteIds, backup, mode);
      setLocalCards(next.cards);
      writeLocalCards(next.cards);
      setLocalFavoriteIds(next.favoriteIds);
      writeLocalFavorites(next.favoriteIds);
      return next.result;
    },
    [localCards, localFavoriteIds]
  );

  const favoritePrompts = useMemo(
    () => prompts.filter((p) => favoriteSet.has(p.id)),
    [prompts, favoriteSet]
  );

  const value = useMemo(
    () => ({
      prompts,
      discoverPrompts: remoteCards,
      favoriteIds,
      favoritePrompts,
      isFavorite,
      toggleFavorite,
      addPrompt,
      publishPrompt,
      deleteCustomPrompt,
      isLocalCard,
      updateLocalPrompt,
      buildLocalBackup,
      applyLocalBackup,
    }),
    [prompts, remoteCards, favoriteIds, favoritePrompts, isFavorite, toggleFavorite, addPrompt, publishPrompt, deleteCustomPrompt, isLocalCard, updateLocalPrompt, buildLocalBackup, applyLocalBackup]
  );

  return (
    <CategoryProvider>
      <PromptContext.Provider value={value}>
        {loading ? (
          <div className="min-h-screen flex items-center justify-center bg-[#F5F5F7] text-[#86868B] text-[14px]">
            正在加载提示词卡片…
          </div>
        ) : (
          children
        )}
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
