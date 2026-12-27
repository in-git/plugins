import React from 'react';
import { ConfirmDialog } from '../../../components/ui';
import { FolderCreateModal } from '../components/FolderCreateModal';
import { SiteEditModal } from '../components/SiteEditModal';
import { FavoritesController } from './useFavoritesController';

interface FavoritesDialogsProps {
  controller: FavoritesController;
}

export const FavoritesDialogs: React.FC<FavoritesDialogsProps> = ({ controller }) => {
  const {
    unlockWarningOpen,
    setUnlockWarningOpen,
    confirmUnlock,
    bookmarkToDelete,
    setBookmarkToDelete,
    confirmBookmarkDelete,
    entryToDelete,
    setEntryToDelete,
    confirmTrashDelete,
    bookmarkToEdit,
    setBookmarkToEdit,
    saveBookmarkEdit,
    newBrowserFolderOpen,
    setNewBrowserFolderOpen,
    confirmCreateFolder,
    folderToRename,
    setFolderToRename,
    confirmRenameFolder,
  } = controller;

  return (
    <>
      <ConfirmDialog
        open={unlockWarningOpen}
        onOpenChange={setUnlockWarningOpen}
        title="开启安全锁？"
        description={<p>将会修改你的收藏夹</p>}
        confirmLabel="开启"
        onConfirm={confirmUnlock}
      />

      <ConfirmDialog
        open={bookmarkToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setBookmarkToDelete(null);
        }}
        title="将网页移入回收站？"
        description={
          <p>
            「{bookmarkToDelete?.title || ''}」将从浏览器收藏夹移除，并保存到回收站，之后可还原到原目录。
          </p>
        }
        confirmLabel="移入回收站"
        onConfirm={confirmBookmarkDelete}
      />

      <ConfirmDialog
        open={entryToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setEntryToDelete(null);
        }}
        title="从回收站彻底删除？"
        description={
          <p>
            「{entryToDelete?.title || ''}」将从回收站移除，无法再还原。
          </p>
        }
        confirmLabel="彻底删除"
        onConfirm={confirmTrashDelete}
      />

      {bookmarkToEdit && (
        <SiteEditModal
          key={`bookmark-edit-modal-${bookmarkToEdit.id}`}
          site={{
            id: bookmarkToEdit.id,
            type: 'site',
            title: bookmarkToEdit.title,
            url: bookmarkToEdit.url,
            createdAt: Date.now(),
          }}
          folderOptions={[]}
          description="修改网页名称和地址，将同步更新浏览器收藏夹"
          onSaveSite={saveBookmarkEdit}
          onClose={() => setBookmarkToEdit(null)}
        />
      )}

      <FolderCreateModal
        isOpen={newBrowserFolderOpen}
        onClose={() => setNewBrowserFolderOpen(false)}
        onCreate={confirmCreateFolder}
      />

      <FolderCreateModal
        isOpen={folderToRename !== null}
        onClose={() => setFolderToRename(null)}
        onCreate={confirmRenameFolder}
        initialName={folderToRename?.name ?? ''}
        title="重命名文件夹"
        confirmLabel="保存"
      />
    </>
  );
};
