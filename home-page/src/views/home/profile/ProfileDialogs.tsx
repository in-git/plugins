import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { APP_MODAL_DIALOG_CLASS } from '../../../components/AppModal';
import { Button } from '../../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog';
import type { ProfileModalController } from './useProfileModal';

interface ProfileDialogsProps {
  dialogs: ProfileModalController['dialogs'];
}

export const ProfileDialogs: React.FC<ProfileDialogsProps> = ({ dialogs }) => {
  const {
    confirmAction,
    setConfirmAction,
    configBusy,
    handleConfirmConfig,
    syncBookmarksOpen,
    setSyncBookmarksOpen,
    uploadBookmarksChecked,
    setUploadBookmarksChecked,
    handleConfirmSyncBookmarks,
  } = dialogs;

  return (
    <>
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open && !configBusy) setConfirmAction(null);
        }}
      >
        <DialogContent
          className={`${APP_MODAL_DIALOG_CLASS} sm:max-w-[360px]`}
          style={{ padding: 0 }}
        >
          <div className="px-6 py-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <DialogTitle className="text-base ">退出登录</DialogTitle>
            </div>
            <DialogDescription className="text-sm text-slate-600 dark:text-[var(--app-dark-muted)]">
              确定退出当前账号？
            </DialogDescription>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={configBusy}
                onClick={() => setConfirmAction(null)}
              >
                取消
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={configBusy}
                onClick={() => void handleConfirmConfig()}
              >
                {configBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                确认
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={syncBookmarksOpen}
        onOpenChange={(open) => {
          if (!open && !configBusy) {
            setSyncBookmarksOpen(false);
            setUploadBookmarksChecked(false);
          }
        }}
      >
        <DialogContent
          className={`${APP_MODAL_DIALOG_CLASS} sm:max-w-[360px]`}
          style={{ padding: 0 }}
        >
          <div className="px-6 py-5 space-y-4">
            <DialogTitle className="text-base">是否上传收藏夹？</DialogTitle>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={uploadBookmarksChecked}
                onChange={(event) => setUploadBookmarksChecked(event.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              上传浏览器当前收藏夹
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={configBusy}
                onClick={() => {
                  setSyncBookmarksOpen(false);
                  setUploadBookmarksChecked(false);
                }}
              >
                取消
              </Button>
              <Button
                type="button"
                disabled={configBusy}
                onClick={() => void handleConfirmSyncBookmarks()}
              >
                {configBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                上传
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
