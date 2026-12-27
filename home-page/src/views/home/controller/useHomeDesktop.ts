import { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '../../../components/Toast';
import { INITIAL_DESKTOP_ITEMS } from '../../../data/mockData';
import {
  BookmarkEntry,
  DesktopItem,
  FolderItem,
  VirtualScreen,
  WebSiteItem,
} from '../../../types';
import {
  containsItemId,
  dissolveFolderById,
  findFolderById,
  FolderEntry,
  getAllFolders,
  getFolderPath,
  removeItemById,
  updateFolderById,
} from '../../../utils/desktopTree';
import { createId, getDeterministicColor, normalizeUrl } from '../../../utils/url';
import {
  DEFAULT_SCREEN_ID,
  LEGACY_STORAGE_KEYS,
  STORAGE_KEYS,
  clearStored,
  createDefaultScreen,
  loadLocalScreens,
  normalizeScreenItems,
  normalizeScreens,
  saveStored,
  sanitizeScreenIcon,
} from './homeControllerShared';

interface UseHomeDesktopParams {
  openFolderId: string | null;
  setOpenFolderId: Dispatch<SetStateAction<string | null>>;
}

export function useHomeDesktop({ openFolderId, setOpenFolderId }: UseHomeDesktopParams) {
  const [initialLocal] = useState(loadLocalScreens);
  const [screens, setScreens] = useState<VirtualScreen[]>(initialLocal.screens);
  const [activeScreenId, setActiveScreenId] = useState<string>(initialLocal.activeScreenId);
  const activeScreenIdRef = useRef(activeScreenId);
  activeScreenIdRef.current = activeScreenId;
  const screensRef = useRef(screens);
  screensRef.current = screens;
  const desktopItems = useMemo(
    () => screens.find((screen) => screen.id === activeScreenId)?.items ?? [],
    [screens, activeScreenId]
  );
  const setDesktopItems = useCallback((value: React.SetStateAction<DesktopItem[]>) => {
    const targetId = activeScreenIdRef.current;
    setScreens((prev) =>
      prev.some((screen) => screen.id === targetId)
        ? prev.map((screen) =>
            screen.id === targetId
              ? {
                  ...screen,
                  items:
                    typeof value === 'function'
                      ? (value as (items: DesktopItem[]) => DesktopItem[])(screen.items)
                      : value,
                }
              : screen
          )
        : prev
    );
  }, []);

  const persistScreens = useCallback(
    (nextScreens: VirtualScreen[], nextActiveScreenId: string): boolean => {
      const okScreens = saveStored(STORAGE_KEYS.screens, {
        screens: nextScreens,
        activeScreenId: nextActiveScreenId,
      });
      const activeItems = nextScreens.find((screen) => screen.id === nextActiveScreenId)?.items ?? [];
      const okItems = saveStored(STORAGE_KEYS.items, activeItems);
      if (!okScreens || !okItems) showToast('本地存储空间不足，分屏未保存');
      return okScreens && okItems;
    },
    [showToast]
  );

  const flushLocalScreens = useCallback(() => {
    persistScreens(screensRef.current, activeScreenIdRef.current);
  }, [persistScreens]);

  useEffect(() => {
    flushLocalScreens();
  }, [screens, activeScreenId, desktopItems, flushLocalScreens]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === STORAGE_KEYS.screens) {
        const { screens: nextScreens, activeScreenId: nextActiveScreenId } = loadLocalScreens();
        setScreens(nextScreens);
        setActiveScreenId(nextActiveScreenId);
        setOpenFolderId(null);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [setOpenFolderId]);

  useEffect(() => {
    LEGACY_STORAGE_KEYS.forEach((key) => clearStored(key));
  }, []);

  const rootFolders = useMemo(
    () => desktopItems.filter((item): item is FolderItem => item.type === 'folder'),
    [desktopItems]
  );

  const allFolderOptions = useMemo(() => getAllFolders(desktopItems), [desktopItems]);

  const activeFolder = useMemo(
    () => (openFolderId ? findFolderById(desktopItems, openFolderId) : null),
    [desktopItems, openFolderId]
  );

  const activeBreadcrumbs = useMemo(
    () => (openFolderId ? getFolderPath(desktopItems, openFolderId) : []),
    [desktopItems, openFolderId]
  );

  const handleReorderDesktopItems = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      setDesktopItems((prev) => {
        const draggedIndex = prev.findIndex((it) => it.id === draggedId);
        if (draggedIndex === -1) return prev;

        const next = [...prev];
        const [removed] = next.splice(draggedIndex, 1);
        const newTargetIndex = next.findIndex((it) => it.id === targetId);
        if (newTargetIndex === -1) return prev;

        const insertAt = position === 'after' ? newTargetIndex + 1 : newTargetIndex;
        next.splice(insertAt, 0, removed);
        return next;
      });
    },
    [setDesktopItems]
  );

  const handleMoveItemToFolder = useCallback(
    (itemId: string, targetFolderId: string) => {
      if (itemId === targetFolderId) return;

      setDesktopItems((prev) => {
        const targetFolder = findFolderById(prev, targetFolderId);
        if (!targetFolder) return prev;

        const { nextItems, removed } = removeItemById(prev, itemId);
        if (!removed || removed.type === 'action') return prev;

        if (removed.type === 'folder' && containsItemId(removed, targetFolderId)) {
          return prev;
        }

        showToast('添加成功');

        return updateFolderById(nextItems, targetFolderId, (folder) => ({
          ...folder,
          items: [...folder.items, removed as FolderEntry],
        }));
      });
    },
    [setDesktopItems, showToast]
  );

  const handleMoveItemOutToDesktop = useCallback(
    (itemId: string) => {
      setDesktopItems((prev) => {
        const { nextItems, removed } = removeItemById(prev, itemId);
        if (!removed || removed.type === 'action') return prev;
        showToast('添加成功');
        return [...nextItems, removed];
      });
    },
    [setDesktopItems, showToast]
  );

  const handleRenameFolder = useCallback(
    (folderId: string, newName: string) => {
      setDesktopItems((prev) =>
        updateFolderById(prev, folderId, (folder) => ({ ...folder, name: newName }))
      );
    },
    [setDesktopItems]
  );

  const handleCreateFolder = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;

      const newFolder: FolderItem = {
        id: createId('folder'),
        type: 'folder',
        name: trimmed,
        items: [],
        createdAt: Date.now(),
      };
      setDesktopItems((prev) => [...prev, newFolder]);
      showToast(`已新建文件夹「${trimmed}」`);
    },
    [setDesktopItems, showToast]
  );

  const handleReorderInFolder = useCallback(
    (folderId: string, draggedId: string, targetId: string, position: 'before' | 'after') => {
      setDesktopItems((prev) =>
        updateFolderById(prev, folderId, (folder) => {
          const draggedIndex = folder.items.findIndex((s) => s.id === draggedId);
          if (draggedIndex === -1) return folder;
          const nextItems = [...folder.items];
          const [removed] = nextItems.splice(draggedIndex, 1);
          const targetIdx = nextItems.findIndex((s) => s.id === targetId);
          if (targetIdx === -1) return folder;
          const insertAt = position === 'after' ? targetIdx + 1 : targetIdx;
          nextItems.splice(insertAt, 0, removed);
          return { ...folder, items: nextItems };
        })
      );
    },
    [setDesktopItems]
  );

  const handleDeleteItemInFolder = useCallback(
    (folderId: string, itemId: string) => {
      setDesktopItems((prev) =>
        updateFolderById(prev, folderId, (folder) => ({
          ...folder,
          items: folder.items.filter((s) => s.id !== itemId),
        }))
      );
    },
    [setDesktopItems]
  );

  const handleDissolveFolder = useCallback(
    (folderId: string) => {
      setDesktopItems((prev) => {
        const target = findFolderById(prev, folderId);
        if (!target) return prev;
        showToast(`已解散文件夹「${target.name}」`);
        return dissolveFolderById(prev, folderId);
      });
      if (openFolderId === folderId) setOpenFolderId(null);
    },
    [setDesktopItems, openFolderId, setOpenFolderId, showToast]
  );

  const handleDeleteDesktopItem = useCallback(
    (id: string) => {
      const target = desktopItems.find((item) => item.id === id);
      if (target?.type === 'action') {
        showToast('系统应用无法删除');
        return;
      }
      setDesktopItems((prev) => removeItemById(prev, id).nextItems);
      if (openFolderId === id) setOpenFolderId(null);
      showToast('已从桌面移除');
    },
    [desktopItems, openFolderId, setDesktopItems, setOpenFolderId, showToast]
  );

  const handleSaveSite = useCallback(
    ({
      siteId,
      title,
      url,
      targetFolderId,
      sourceFolderId,
    }: {
      siteId: string;
      title: string;
      url: string;
      targetFolderId: string | null;
      sourceFolderId: string | null;
    }) => {
      const normalized = normalizeUrl(url);
      setDesktopItems((prev) => {
        if (!sourceFolderId && !targetFolderId) {
          return prev.map((it) =>
            it.id === siteId && it.type === 'site' ? { ...it, title, url: normalized } : it
          );
        }

        if (sourceFolderId && sourceFolderId === targetFolderId) {
          return updateFolderById(prev, sourceFolderId, (folder) => ({
            ...folder,
            items: folder.items.map((s) =>
              s.id === siteId && s.type === 'site' ? { ...s, title, url: normalized } : s
            ),
          }));
        }

        const { nextItems, removed } = removeItemById(prev, siteId);
        if (!removed || removed.type !== 'site') return prev;
        const updatedSite: WebSiteItem = { ...removed, title, url: normalized };

        if (targetFolderId) {
          return updateFolderById(nextItems, targetFolderId, (folder) => ({
            ...folder,
            items: [...folder.items, updatedSite],
          }));
        }
        return [...nextItems, updatedSite];
      });
      showToast(`已保存「${title}」`);
    },
    [setDesktopItems, showToast]
  );

  const handleAddBookmarkToDesktop = useCallback(
    (bm: BookmarkEntry, targetFolderId: string | null) => {
      const newSite: WebSiteItem = {
        id: createId('site'),
        type: 'site',
        title: bm.title,
        url: normalizeUrl(bm.url),
        accentColor: getDeterministicColor(bm.url),
        createdAt: Date.now(),
      };

      if (targetFolderId) {
        setDesktopItems((prev) =>
          updateFolderById(prev, targetFolderId, (folder) => ({
            ...folder,
            items: [...folder.items, newSite],
          }))
        );
        showToast('添加成功');
      } else {
        setDesktopItems((prev) => [...prev, newSite]);
        showToast('添加成功');
      }
      return newSite.id;
    },
    [setDesktopItems, showToast]
  );

  const handleAddBookmarkFolderToDesktop = useCallback(
    (folder: FolderItem) => {
      setDesktopItems((prev) => [...prev, folder]);
      showToast('添加成功');
      return folder.id;
    },
    [setDesktopItems, showToast]
  );

  const selectScreen = useCallback(
    (id: string) => {
      if (!screens.some((screen) => screen.id === id)) return;
      if (!persistScreens(screens, id)) return;
      setActiveScreenId(id);
      setOpenFolderId(null);
    },
    [screens, persistScreens, setOpenFolderId]
  );

  const reorderScreens = useCallback(
    (draggedId: string, targetId: string, position: 'before' | 'after') => {
      if (draggedId === targetId) return;
      const from = screens.findIndex((screen) => screen.id === draggedId);
      if (from === -1) return;
      const next = [...screens];
      const [dragged] = next.splice(from, 1);
      const target = next.findIndex((screen) => screen.id === targetId);
      if (target === -1) return;
      next.splice(position === 'after' ? target + 1 : target, 0, dragged);
      if (!persistScreens(next, activeScreenIdRef.current)) return;
      setScreens(next);
    },
    [screens, persistScreens]
  );

  const saveScreen = useCallback(
    ({
      screenId,
      title,
      icon,
    }: {
      screenId: string | null;
      title: string;
      icon: string;
    }) => {
      const trimmed = title.trim().slice(0, 24);
      if (!trimmed) return;
      const safeIcon = sanitizeScreenIcon(icon);

      if (screenId) {
        const next = screens.map((screen) =>
          screen.id === screenId ? { ...screen, title: trimmed, icon: safeIcon } : screen
        );
        if (!persistScreens(next, activeScreenIdRef.current)) return;
        setScreens(next);
        showToast(`已保存「${trimmed}」`);
        return;
      }

      const newScreen: VirtualScreen = {
        id: createId('screen'),
        title: trimmed,
        icon: safeIcon,
        items: normalizeScreenItems([], false),
        createdAt: Date.now(),
      };
      const next = [...screens, newScreen];
      if (!persistScreens(next, newScreen.id)) return;
      setScreens(next);
      setActiveScreenId(newScreen.id);
      activeScreenIdRef.current = newScreen.id;
      setOpenFolderId(null);
      showToast(`已新建分屏「${trimmed}」`);
    },
    [screens, persistScreens, setOpenFolderId, showToast]
  );

  const deleteScreen = useCallback(
    (id: string) => {
      const currentActiveScreenId = activeScreenIdRef.current;
      if (screens.length <= 1 || id === DEFAULT_SCREEN_ID) return;
      const target = screens.find((screen) => screen.id === id);
      if (!target) return;
      const next = screens.filter((screen) => screen.id !== id);
      const nextActiveScreenId = currentActiveScreenId === id ? next[0].id : currentActiveScreenId;
      if (!persistScreens(next, nextActiveScreenId)) return;
      setScreens(next);
      if (nextActiveScreenId !== currentActiveScreenId) {
        setActiveScreenId(nextActiveScreenId);
        activeScreenIdRef.current = nextActiveScreenId;
        setOpenFolderId(null);
      }
      showToast(`已删除分屏「${target.title}」`);
    },
    [screens, persistScreens, setOpenFolderId, showToast]
  );

  return {
    screens,
    setScreens,
    activeScreenId,
    setActiveScreenId,
    activeScreenIdRef,
    desktopItems,
    setDesktopItems,
    persistScreens,
    flushLocalScreens,
    rootFolders,
    allFolderOptions,
    activeFolder,
    activeBreadcrumbs,
    actions: {
      handleReorderDesktopItems,
      handleMoveItemToFolder,
      handleMoveItemOutToDesktop,
      handleRenameFolder,
      handleCreateFolder,
      handleReorderInFolder,
      handleDeleteItemInFolder,
      handleDissolveFolder,
      handleDeleteDesktopItem,
      handleSaveSite,
      handleAddBookmarkToDesktop,
      handleAddBookmarkFolderToDesktop,
      selectScreen,
      reorderScreens,
      saveScreen,
      deleteScreen,
    },
  };
}
