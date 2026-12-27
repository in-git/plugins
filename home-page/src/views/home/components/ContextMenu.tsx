import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui';
import {
  Bookmark,
  ChevronRight,
  ExternalLink,
  FolderInput,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  Pencil,
  SlidersHorizontal,
  Trash2,
  UserRound,
} from 'lucide-react';
import { DesktopItem, FolderItem } from '../../../types';

export type ContextMenuTarget =
  | { kind: 'desktop'; x: number; y: number }
  | { kind: 'item'; item: DesktopItem; x: number; y: number };

interface ContextMenuProps {
  target: ContextMenuTarget;
  folders: FolderItem[];
  onClose: () => void;
  onOpenSite: (url: string) => void;
  onEditSite: (item: Extract<DesktopItem, { type: 'site' }>) => void;
  onMoveSiteToFolder: (siteId: string, folderId: string) => void;
  onDeleteDesktopItem: (id: string) => void;
  onOpenFolder: (folderId: string) => void;
  onDissolveFolder: (folderId: string) => void;
  onOpenFavorites: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onCreateFolder: () => void;
}

interface MoveToFolderMenuItemProps {
  folders: FolderItem[];
  openLeft: boolean;
  onSelect: (folderId: string) => void;
}

const MoveToFolderMenuItem: React.FC<MoveToFolderMenuItemProps> = ({
  folders,
  openLeft,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
      >
        <FolderInput className="w-3.5 h-3.5 opacity-70" />
        <span>移动到文件夹</span>
        <ChevronRight
          className={`w-3.5 h-3.5 opacity-60 ml-auto shrink-0 ${openLeft ? 'rotate-180' : ''}`}
        />
      </button>
      {open && folders.length > 0 && (
        <div
          role="menu"
          className={`absolute top-0 ${openLeft ? 'right-full' : 'left-full'} w-48 py-1.5 rounded-2xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl text-slate-800 dark:text-[var(--app-dark-text)] text-xs max-h-72 overflow-y-auto`}
        >
          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => onSelect(folder.id)}
              className="w-full flex items-center gap-2.5 px-3.5 py-1.5 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
            >
              <FolderInput className="w-3.5 h-3.5 opacity-60 shrink-0" />
              <span className="truncate">{folder.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const ContextMenu: React.FC<ContextMenuProps> = ({
  target,
  folders,
  onClose,
  onOpenSite,
  onEditSite,
  onMoveSiteToFolder,
  onDeleteDesktopItem,
  onOpenFolder,
  onDissolveFolder,
  onOpenFavorites,
  onOpenProfile,
  onOpenSettings,
  onCreateFolder,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const adjustedLeft = Math.min(target.x, window.innerWidth - 220);
  const adjustedTop = Math.min(target.y, window.innerHeight - 300);
  const openSubmenuLeft = adjustedLeft + 208 + 192 > window.innerWidth;

  return (
    <div
      ref={menuRef}
      style={{ left: adjustedLeft, top: adjustedTop }}
      className="fixed z-50 w-52 py-1.5 rounded-2xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/95 dark:bg-[var(--app-dark-surface-strong)] backdrop-blur-2xl shadow-2xl text-slate-800 dark:text-[var(--app-dark-text)] text-xs"
    >
      {target.kind === 'desktop' ? (
        <>
          <Button
            variant="ghost"
            className="w-full h-auto justify-start gap-2.5 px-3.5 py-2 text-xs font-normal text-slate-800 dark:text-[var(--app-dark-text)]"
            onClick={() => {
              onCreateFolder();
              onClose();
            }}
          >
            <FolderPlus className="w-3.5 h-3.5 opacity-70" />
            <span>新建文件夹</span>
          </Button>
          <button
            type="button"
            onClick={() => {
              onOpenFavorites();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <Bookmark className="w-3.5 h-3.5 opacity-70" />
            <span>打开收藏夹</span>
          </button>
          <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
          <button
            type="button"
            onClick={() => {
              onOpenProfile();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <UserRound className="w-3.5 h-3.5 opacity-70" />
            <span>个人中心</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 opacity-70" />
            <span>主页设置</span>
          </button>
        </>
      ) : target.item.type === 'folder' ? (
        <>
          <button
            type="button"
            onClick={() => {
              onOpenFolder(target.item.id);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <FolderOpen className="w-3.5 h-3.5 opacity-70" />
            <span>打开并编辑文件夹</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onDissolveFolder(target.item.id);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <FolderMinus className="w-3.5 h-3.5 opacity-70" />
            <span>解散文件夹</span>
          </button>
          {folders.filter((f) => f.id !== target.item.id).length > 0 && (
            <>
              <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
              <MoveToFolderMenuItem
                folders={folders.filter((f) => f.id !== target.item.id)}
                openLeft={openSubmenuLeft}
                onSelect={(folderId) => {
                  onMoveSiteToFolder(target.item.id, folderId);
                  onClose();
                }}
              />
            </>
          )}
          <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
          <button
            type="button"
            onClick={() => {
              onDeleteDesktopItem(target.item.id);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>删除文件夹</span>
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => {
              if (target.item.type === 'site') onOpenSite(target.item.url);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            <span>打开网页</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (target.item.type === 'site') onEditSite(target.item);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-[var(--app-dark-surface-soft)] transition-colors text-left"
          >
            <Pencil className="w-3.5 h-3.5 opacity-70" />
            <span>编辑网页</span>
          </button>

          {folders.length > 0 && (
            <>
              <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
              <MoveToFolderMenuItem
                folders={folders}
                openLeft={openSubmenuLeft}
                onSelect={(folderId) => {
                  onMoveSiteToFolder(target.item.id, folderId);
                  onClose();
                }}
              />
            </>
          )}

          <div className="my-1 border-t border-slate-200/70 dark:border-[var(--app-dark-border)]" />
          <button
            type="button"
            onClick={() => {
              onDeleteDesktopItem(target.item.id);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>从桌面移除</span>
          </button>
        </>
      )}
    </div>
  );
};
