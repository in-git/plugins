import {
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  FolderItem,
} from '../../../types';
import { BrowserBookmarkTreeNode, TrashBookmarkEntry } from '../../../services/browserBookmarks';
import { CloudBookmarksData } from '../../../services/syncHistoryApi';

export type FavoritesViewMode = 'list' | 'grid';
export type FavoritesModalSize = 'small' | 'medium' | 'large';
export type AddedFilter = 'all' | 'added' | 'not-added';

export interface BookmarkTreeNode {
  key: string;
  name: string;
  path: string[];
  parentId?: string;
  count: number;
  children: BookmarkTreeNode[];
}

export interface FavoritesModalProps {
  bookmarks: BookmarkEntry[];
  bookmarkFolders: BookmarkFolderEntry[];
  browserBookmarkTree: BrowserBookmarkTreeNode[];
  cloudBookmarks?: CloudBookmarksData | null;
  mode: 'local' | 'cloud';
  trashEntries: TrashBookmarkEntry[];
  desktopItems: DesktopItem[];
  isLightSurface: boolean;
  openInNewTab: boolean;
  bookmarksLoading: boolean;
  bookmarksError: string | null;
  onClose: () => void;
  onReloadBookmarks: () => void;
  onAddToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => string;
  onHandoffDesktopItem?: (
    itemId: string,
    clientX: number,
    clientY: number,
    pointerId: number,
  ) => void;
  onAddFolderToDesktop: (folder: FolderItem) => string;
  onDeleteBookmark: (id: string) => void | Promise<void>;
  onEditBookmark: (id: string, title: string, url: string) => void | Promise<void>;
  onMoveBookmark: (id: string, targetFolderId: string | null) => void | Promise<void>;
  onCreateFolder: (title: string, parentId: string | null) => void | Promise<void>;
  onRenameFolder: (id: string, title: string) => void | Promise<void>;
  onReorderItem: (id: string, targetId: string, position: 'before' | 'after') => void | Promise<void>;
  onRestoreTrashEntry: (id: string) => void | Promise<void>;
  onDeleteTrashEntryPermanently: (id: string) => void;
}
