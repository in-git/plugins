import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { HomeSection } from '../types/prompt';

const SECTION_CHANNEL = 'promptnote:home-sections';
const SECTION_VERSION_KEY = 'promptnote:home-sections:version';

const DEFAULT_SECTIONS: HomeSection[] = [
  { id: 'section-design', name: '设计素材', category: '字体', categories: ['字体', '图标', '背景图'], sortOrder: 0 },
  { id: 'section-dev', name: '电商海报', category: '海报/电商', categories: ['海报/电商', '照片转换'], sortOrder: 1 },
  { id: 'section-life', name: '人物IP', category: '人物/IP', categories: ['人物/IP'], sortOrder: 2 },
];

interface HomeSectionContextValue {
  sections: HomeSection[];
  refreshSections: () => Promise<void>;
  notifySectionsChanged: () => Promise<void>;
}

const HomeSectionContext = createContext<HomeSectionContextValue | null>(null);

/** 解析栏目标签数组：优先读 categories，缺失时回退到单个 category（兼容旧接口） */
function parseSectionCategories(raw: unknown, legacy?: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof legacy === 'string' ? [legacy] : [];
  return Array.from(
    new Set(
      list
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

function normalizeSections(input: unknown): HomeSection[] {
  if (!Array.isArray(input)) return DEFAULT_SECTIONS;
  const cleaned = input
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => {
      const categories = parseSectionCategories(item.categories, item.category);
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `section-${index}`,
        name: typeof item.name === 'string' ? item.name.trim() : '',
        category: categories[0] ?? '',
        categories,
        sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : index,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : undefined,
      };
    })
    .filter((item) => item.name);
  return cleaned.length ? cleaned : DEFAULT_SECTIONS;
}

function createClientId(): string {
  try {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  } catch {
    return Math.random().toString(36).slice(2);
  }
}

export function HomeSectionProvider({ children }: { children: React.ReactNode }) {
  const [sections, setSections] = useState<HomeSection[]>(DEFAULT_SECTIONS);
  const requestId = useRef(0);
  const clientId = useRef(createClientId());

  const refreshSections = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      const res = await fetch('/api/home-sections', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = normalizeSections(await res.json());
      if (currentRequest !== requestId.current) return;
      setSections(next);
    } catch {
      // 保留上一次成功结果或内置回退，网络抖动不影响页面可用性
    }
  }, []);

  const broadcastSectionsChanged = useCallback(() => {
    try {
      const channel = new BroadcastChannel(SECTION_CHANNEL);
      channel.postMessage({ source: clientId.current });
      channel.close();
    } catch {
      // 不支持 BroadcastChannel 时依赖 localStorage 事件兜底
    }
    try {
      localStorage.setItem(SECTION_VERSION_KEY, String(Date.now()));
    } catch {
      // 隐私模式下写入失败可忽略
    }
  }, []);

  const notifySectionsChanged = useCallback(async () => {
    await refreshSections();
    broadcastSectionsChanged();
  }, [refreshSections, broadcastSectionsChanged]);

  useEffect(() => {
    void refreshSections();

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SECTION_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { source?: string } | null;
        if (data?.source !== clientId.current) void refreshSections();
      };
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SECTION_VERSION_KEY) void refreshSections();
    };
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void refreshSections();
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
  }, [refreshSections]);

  const value = useMemo(
    () => ({ sections, refreshSections, notifySectionsChanged }),
    [sections, refreshSections, notifySectionsChanged]
  );

  return <HomeSectionContext.Provider value={value}>{children}</HomeSectionContext.Provider>;
}

export function useHomeSections(): HomeSectionContextValue {
  const context = useContext(HomeSectionContext);
  if (!context) {
    throw new Error('useHomeSections must be used within a HomeSectionProvider');
  }
  return context;
}
