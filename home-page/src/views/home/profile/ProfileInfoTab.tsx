import React from 'react';
import { AlertCircle, Loader2, LogOut, UserRound } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { translateAuthError } from '../../../services/authApi';
import { ERROR_ALERT_CLASS, FIELD_ICON_CLASS } from './types';
import type { HomeSyncController } from '../useHomePageController';
import type { AuthSessionController } from './useAuthSession';
import type { ProfileModalController } from './useProfileModal';

interface ProfileInfoTabProps {
  auth: AuthSessionController;
  sync: HomeSyncController;
  configBusy: boolean;
  panel: ProfileModalController['infoTab'];
}

export const ProfileInfoTab: React.FC<ProfileInfoTabProps> = ({
  auth,
  sync,
  configBusy,
  panel,
}) => {
  const { user, submitting, error } = auth;
  const { nickname, setNickname, syncPill, handleProfileSubmit, setConfirmAction } = panel;
  if (!user) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center text-base  shrink-0">
          {user.username.slice(0, 1).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm  truncate">{user.username}</div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-[var(--app-dark-muted)] truncate">
            {user.email}
          </div>
        </div>
        {syncPill && (
          <span
            className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-xs  shrink-0 ${syncPill.className}`}
          >
            {sync.status === 'syncing' ? (
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
            )}
            {syncPill.label}
          </span>
        )}
      </div>

      <form onSubmit={handleProfileSubmit} className="space-y-3">
        <div className="flex items-end gap-2">
          <label className="block flex-1 min-w-0 space-y-1.5">
            <span className="text-xs  text-slate-600 dark:text-[var(--app-dark-muted)]">
              昵称
            </span>
            <div className="relative group">
              <UserRound className={FIELD_ICON_CLASS} />
              <Input
                type="text"
                required
                minLength={2}
                maxLength={24}
                disabled={submitting}
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                className="pl-9 pr-3"
              />
            </div>
          </label>
          <Button
            type="submit"
            className="h-10 px-4"
            disabled={submitting || !nickname.trim() || nickname.trim() === user.username}
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            保存
          </Button>
        </div>

        {error && (
          <div role="alert" className={ERROR_ALERT_CLASS}>
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{translateAuthError(error)}</span>
          </div>
        )}
      </form>

      <Button
        type="button"
        variant="outline"
        className="w-full h-10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-500/30 hover:bg-red-500/10 dark:hover:bg-red-500/10"
        disabled={submitting || configBusy}
        onClick={() => setConfirmAction('logout')}
      >
        <LogOut className="w-3.5 h-3.5" />
        退出登录
      </Button>
    </div>
  );
};
