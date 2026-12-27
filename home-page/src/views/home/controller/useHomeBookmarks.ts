import { useCallback, useEffect, useState } from 'react';
import { showToast } from '../../../components/Toast';
import {
  addBookmarkToTrash,
  createBrowserFolder,
  ensureBrowserBookmarksReady,
  getBookmarkTrashEntries,
  isBrowserBookmarksSupported,
  moveBrowserBookmark,
  readBrowserBookmarks,
  renameBrowserFolder,
  removeBookmarkFromTrash,
  removeBrowserBookmark,
  reorderBrowserBookmark,
  restoreBookmarkFromTrash,
  subscribeBrowserBookmarks,
  BrowserBookmarkTreeNode,
  TrashBookmarkEntry,
  updateBrowserBookmark,
} from '../../../services/browserBookmarks';
import { BookmarkEntry, BookmarkFolderEntry } from '../../../types';

export function useHomeBookmarks() {
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolderEntry[]>([]);
  const [browserBookmarkTree, setBrowserBookmarkTree] = useState<BrowserBookmarkTreeNode[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [bookmarksError, setBookmarksError] = useState<string | null>(null);
  const [trashEntries, setTrashEntries] = useState<TrashBookmarkEntry[]>(() =>
    getBookmarkTrashEntries()
  );

  const reloadBookmarks = useCallback(async () => {
    if (!isBrowserBookmarksSupported()) {
      setBookmarksError('当前普通网页环境无法读取浏览器收藏夹，请在 Edge 扩展新标签页中测试。');
      setBookmarksLoading(false);
      return;
    }

    setBookmarksLoading(true);
    try {
      const data = await ensureBrowserBookmarksReady();
      setBookmarks(data.bookmarks);
      setBookmarkFolders(data.folders);
      setBrowserBookmarkTree(data.tree);
      setTrashEntries(getBookmarkTrashEntries());
      setBookmarksError(null);
    } catch {
      setBookmarksError('读取浏览器收藏夹失败，请重新加载扩展后再试。');
    } finally {
      setBookmarksLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadBookmarks();
    const unsubscribe = subscribeBrowserBookmarks(() => {
      void readBrowserBookmarks()
        .then((data) => {
          setBookmarks(data.bookmarks);
          setBookmarkFolders(data.folders);
          setBrowserBookmarkTree(data.tree);
          setTrashEntries(getBookmarkTrashEntries());
        })
        .catch(() => setBookmarksError('同步浏览器收藏夹失败。'));
    });
    return unsubscribe;
  }, [reloadBookmarks]);

  const handleDeleteBookmark = useCallback(
    async (id: string) => {
      const target = bookmarks.find((bookmark) => bookmark.id === id);
      try {
        await removeBrowserBookmark(id);
        if (target) addBookmarkToTrash(target);
        setTrashEntries(getBookmarkTrashEntries());
        setBookmarks((prev) => prev.filter((bookmark) => bookmark.id !== id));
        showToast('已将网页移入回收站');
      } catch {
        showToast('删除收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [bookmarks, showToast]
  );

  const handleUpdateBookmark = useCallback(
    async (id: string, title: string, url: string) => {
      try {
        await updateBrowserBookmark(id, title, url);
        await reloadBookmarks();
        showToast(`已保存「${title}」`);
      } catch {
        showToast('编辑收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleMoveBookmarkToFolder = useCallback(
    async (id: string, targetFolderId: string | null) => {
      try {
        await moveBrowserBookmark(id, targetFolderId);
        await reloadBookmarks();
        showToast(targetFolderId ? '已移动收藏到目标目录' : '已移动收藏到根目录');
      } catch {
        showToast('移动收藏失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleCreateBrowserFolder = useCallback(
    async (title: string, parentId: string | null) => {
      try {
        await createBrowserFolder(title, parentId);
        await reloadBookmarks();
        showToast(`已新建文件夹「${title}」`);
      } catch {
        showToast('新建文件夹失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleRenameBrowserFolder = useCallback(
    async (id: string, title: string) => {
      try {
        await renameBrowserFolder(id, title);
        await reloadBookmarks();
        showToast(`已重命名为「${title}」`);
      } catch {
        showToast('重命名文件夹失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleReorderBrowserFolder = useCallback(
    async (id: string, targetId: string, position: 'before' | 'after') => {
      try {
        await reorderBrowserBookmark(id, targetId, position);
        await reloadBookmarks();
      } catch {
        showToast('调整文件夹顺序失败，请检查浏览器收藏夹权限。');
      }
    },
    [reloadBookmarks, showToast]
  );

  const handleRestoreBookmark = useCallback(
    async (id: string) => {
      try {
        const ok = await restoreBookmarkFromTrash(id);
        setTrashEntries(getBookmarkTrashEntries());
        showToast(ok ? '已还原网页到收藏夹' : '还原失败');
      } catch {
        showToast('还原失败');
      }
    },
    [showToast]
  );

  const handleDeleteBookmarkPermanently = useCallback(
    (id: string) => {
      removeBookmarkFromTrash(id);
      setTrashEntries(getBookmarkTrashEntries());
      showToast('已从回收站彻底删除');
    },
    [showToast]
  );

  return {
    bookmarks,
    bookmarkFolders,
    browserBookmarkTree,
    bookmarksLoading,
    bookmarksError,
    trashEntries,
    actions: {
      handleDeleteBookmark,
      handleUpdateBookmark,
      handleMoveBookmarkToFolder,
      handleCreateBrowserFolder,
      handleRenameBrowserFolder,
      handleReorderBrowserFolder,
      handleRestoreBookmark,
      handleDeleteBookmarkPermanently,
      reloadBookmarks,
    },
  };
}
