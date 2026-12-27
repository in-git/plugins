import {
  BookmarkEntry,
  BookmarkFolderEntry,
  DesktopItem,
  FolderItem,
} from '../../../types';
import { TrashBookmarkEntry } from '../../../services/browserBookmarks';

export type FavoritesViewMode = 'list' | 'grid';
export type FavoritesModalSize = 'small' | 'medium' | 'large';
export type AddedFilter = 'all' | 'added' | 'not-added';

export interface BookmarkTreeNode {
  key: string;
  name: string;
  count: number;
  children: BookmarkTreeNode[];
}

export type MutableTreeNode = BookmarkTreeNode & {
  childMap: Map<string, MutableTreeNode>;
};

export interface FavoritesModalProps {
  bookmarks: BookmarkEntry[];
  bookmarkFolders: BookmarkFolderEntry[];
  trashEntries: TrashBookmarkEntry[];
  desktopItems: DesktopItem[];
  isLightSurface: boolean;
  openInNewTab: boolean;
  bookmarksLoading: boolean;
  bookmarksError: string | null;
  onClose: () => void;
  onReloadBookmarks: () => void;
  onAddToDesktop: (bookmark: BookmarkEntry, targetFolderId: string | null) => void;
  onAddFolderToDesktop: (folder: FolderItem) => void;
  onDeleteBookmark: (id: string) => void | Promise<void>;
  onEditBookmark: (id: string, title: string, url: string) => void | Promise<void>;
  onMoveBookmark: (id: string, targetFolderId: string | null) => void | Promise<void>;
  onCreateFolder: (title: string, parentId: string | null) => void | Promise<void>;
  onRenameFolder: (id: string, title: string) => void | Promise<void>;
  onRestoreTrashEntry: (id: string) => void | Promise<void>;
  onDeleteTrashEntryPermanently: (id: string) => void;
}
