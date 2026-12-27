import type { BookmarkEntry } from '../../../types';
import type { BrowserBookmarkTreeNode } from '../../../services/browserBookmarks';
import type { HomeSyncController } from '../useHomePageController';
import type { AuthSessionController } from './useAuthSession';

export interface ProfileModalProps {
  isOpen: boolean;
  auth: AuthSessionController;
  sync: HomeSyncController;
  bookmarks: BookmarkEntry[];
  browserBookmarkTree: BrowserBookmarkTreeNode[];
  onClose: () => void;
}

export type AuthMode = 'login' | 'register';

export type ProfileTab = 'cloud' | 'profile';

export const FIELD_ICON_CLASS =
  'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-[15px] h-[15px] text-slate-400 dark:text-[var(--app-dark-muted)] group-focus-within:text-blue-500';

export const ERROR_ALERT_CLASS =
  'flex items-center gap-2 px-3 py-2.5 rounded-xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 text-xs  text-red-600 dark:text-red-400';
