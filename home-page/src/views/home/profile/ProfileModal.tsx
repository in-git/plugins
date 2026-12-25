import React, { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, Download, Loader2, LogOut, Upload, UserRound } from 'lucide-react';
import { AppModal } from '../../../components';
import { APP_MODAL_DIALOG_CLASS } from '../../../components/AppModal';
import { showToast } from '../../../components/Toast';
import { Button } from '../../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog';
import { Input } from '../../../components/ui/input';
import { translateAuthError } from '../../../services/authApi';
import type { HomeSyncController } from '../useHomePageController';
import type { AuthSessionController } from './useAuthSession';

interface ProfileModalProps {
  isOpen: boolean;
  auth: AuthSessionController;
  sync: HomeSyncController;
  onClose: () => void;
}

type AuthMode = 'login' | 'register';

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.02c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.12 3.06.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.78 1.05.78 2.12v3.14c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, auth, sync, onClose }) => {
  const {
    user,
    loading,
    submitting,
    providers,
    error,
    clearError,
    login,
    register,
    updateNickname,
    logout,
    startOAuth,
  } = auth;
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState('');
  const [nickname, setNickname] = useState('');
  const [confirmAction, setConfirmAction] = useState<'upload' | 'download' | null>(null);
  const [configBusy, setConfigBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode('login');
    setPassword('');
    setNickname(user?.username ?? '');
  }, [isOpen, user?.username]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAction(null);
      setConfigBusy(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    if (submitting || configBusy) return;
    clearError();
    onClose();
  };

  const handleAuthSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || website) return;
    const ok =
      mode === 'login'
        ? await login(email.trim(), password)
        : await register(username.trim(), email.trim(), password);
    if (ok) {
      setPassword('');
      showToast(mode === 'login' ? '登录成功' : '注册成功');
    }
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !user) return;
    const ok = await updateNickname(nickname.trim());
    if (ok) showToast('昵称已更新');
  };

  const handleLogout = async () => {
    if (submitting) return;
    await logout();
    showToast('已退出登录');
    onClose();
  };

  const handleConfirmConfig = async () => {
    if (!confirmAction || configBusy) return;
    const action = confirmAction;
    setConfigBusy(true);
    const ok = action === 'upload' ? await sync.upload() : await sync.download();
    setConfigBusy(false);
    setConfirmAction(null);
    if (ok) showToast(action === 'upload' ? '已上传到云端' : '已下载云端配置');
    else showToast(action === 'upload' ? '上传失败' : '下载失败');
  };

  const loadingText = submitting
    ? user
      ? '保存中...'
      : mode === 'login'
        ? '登录中...'
        : '注册中...'
    : null;

  return (
    <>
    <AppModal
      isOpen={isOpen}
      onClose={handleClose}
      title="个人中心"
      icon={<UserRound className="w-4 h-4" />}
      size="sm"
      dialogClassName="w-[min(92vw,560px)] max-h-[min(82vh,380px,60vw)] sm:max-w-none"
      showCloseTrigger={!submitting && !configBusy}
      contentClassName="p-6 overflow-y-auto desk-scroll"
    >
      <div className="relative" aria-busy={submitting}>
        {submitting && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-xl bg-white/90 dark:bg-[var(--app-dark-surface-strong)]/90 backdrop-blur-[2px]">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
              {loadingText}
            </span>
          </div>
        )}
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
          </div>
        ) : user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center text-base font-semibold shrink-0">
                {user.username.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{user.username}</div>
                <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)] truncate">
                  {user.email}
                </div>
              </div>
            </div>

            {sync.status === 'conflict' && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => void sync.resolveConflict('remote')}
                >
                  使用云端
                </Button>
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => void sync.resolveConflict('local')}
                >
                  使用本地
                </Button>
              </div>
            )}

            {sync.status === 'error' && (
              <div className="flex items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400">
                <span>{sync.error || '同步失败'}</span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void sync.retry()}
                >
                  重试
                </Button>
              </div>
            )}

            {(sync.status === 'syncing' || sync.status === 'synced') && (
              <div className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                {sync.status === 'syncing' ? '同步中...' : '已同步'}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-[var(--app-dark-muted)]">
                  昵称
                </span>
                <Input
                  type="text"
                  required
                  minLength={2}
                  maxLength={24}
                  disabled={submitting}
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                />
              </label>

              {error && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {translateAuthError(error)}
                </p>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={submitting || !nickname.trim() || nickname.trim() === user.username}
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                保存
              </Button>
            </form>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={submitting || configBusy}
                onClick={() => setConfirmAction('upload')}
              >
                <Upload className="w-3.5 h-3.5" />
                上传
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={submitting || configBusy}
                onClick={() => setConfirmAction('download')}
              >
                <Download className="w-3.5 h-3.5" />
                下载
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={submitting || configBusy}
              onClick={() => void handleLogout()}
            >
              <LogOut className="w-3.5 h-3.5" />
              退出登录
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
              {(['login', 'register'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setMode(item);
                    clearError();
                  }}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                    mode === item
                      ? 'bg-white dark:bg-[var(--app-dark-surface-strong)] shadow-sm'
                      : 'text-slate-500 dark:text-[var(--app-dark-muted)]'
                  }`}
                >
                  {item === 'login' ? '登录' : '注册'}
                </button>
              ))}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {mode === 'register' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-[var(--app-dark-muted)]">
                    用户名
                  </span>
                  <Input
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    disabled={submitting}
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </label>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-[var(--app-dark-muted)]">
                  邮箱
                </span>
                <Input
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-[var(--app-dark-muted)]">
                  密码
                </span>
                <Input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  disabled={submitting}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>

              {mode === 'register' && (
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  className="absolute left-[-9999px] h-0 w-0 opacity-0"
                />
              )}

              {error && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {translateAuthError(error)}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {mode === 'login' ? '登录' : '注册'}
              </Button>
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-400 dark:text-[var(--app-dark-muted)]">
              <span className="h-px flex-1 bg-slate-200 dark:bg-[var(--app-dark-border)]" />
              <span>或</span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-[var(--app-dark-border)]" />
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full h-10"
                disabled={!providers.google || submitting}
                onClick={() => startOAuth('google')}
              >
                <GoogleIcon />
                Google 登录
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full h-10"
                disabled={!providers.github || submitting}
                onClick={() => startOAuth('github')}
              >
                <GitHubIcon />
                GitHub 登录
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppModal>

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
            <DialogTitle className="text-base font-semibold">
              {confirmAction === 'upload' ? '上传配置' : '下载配置'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-slate-600 dark:text-[var(--app-dark-muted)]">
            {confirmAction === 'upload' ? '将会覆盖云端数据' : '将会覆盖本地数据'}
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
            <Button type="button" disabled={configBusy} onClick={() => void handleConfirmConfig()}>
              {configBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              确认
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};
