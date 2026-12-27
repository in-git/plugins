import React, { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Apple,
  Bookmark,
  Chrome,
  Cloud,
  Compass,
  Eye,
  EyeOff,
  Globe,
  History,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import brandIcon from '../../../../logo.webp';
import { AppModal } from '../../../components';
import { APP_MODAL_DIALOG_CLASS, APP_MODAL_SIDEBAR_CLASS } from '../../../components/AppModal';
import { showToast } from '../../../components/Toast';
import { Button } from '../../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog';
import { Input } from '../../../components/ui/input';
import { translateAuthError } from '../../../services/authApi';
import type { BookmarkEntry } from '../../../types';
import type { BrowserBookmarkTreeNode } from '../../../services/browserBookmarks';
import type { HomeSyncController } from '../useHomePageController';
import type { AuthSessionController } from './useAuthSession';

interface ProfileModalProps {
  isOpen: boolean;
  auth: AuthSessionController;
  sync: HomeSyncController;
  bookmarks: BookmarkEntry[];
  browserBookmarkTree: BrowserBookmarkTreeNode[];
  onClose: () => void;
}

type AuthMode = 'login' | 'register';

type ProfileTab = 'cloud' | 'profile';

const PROFILE_TABS: { id: ProfileTab; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: '个人中心', icon: <UserRound className="w-4 h-4 shrink-0" /> },
  { id: 'cloud', label: '云端记录', icon: <Cloud className="w-4 h-4 shrink-0" /> },
];

const FIELD_ICON_CLASS =
  'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-[15px] h-[15px] text-slate-400 dark:text-[var(--app-dark-muted)] group-focus-within:text-blue-500';

const ERROR_ALERT_CLASS =
  'flex items-center gap-2 px-3 py-2.5 rounded-xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 text-xs  text-red-600 dark:text-red-400';

function formatVersionTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3 5.5 11 4.4v7.1H3V5.5Zm9-1.2L21 3v8.5h-9V4.3ZM3 12.5h8v7.1l-8-1.1v-6Zm9 0h9V21l-9-1.2v-7.3Z" />
    </svg>
  );
}

function EdgeIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2.5c-4.8 0-8.8 3.7-9.3 8.5-.3 2.6.7 5.1 2.7 6.9 1.5 1.4 3.5 2.1 5.5 2.1 3.6 0 6.8-2.2 8-5.5.3-.9.4-1.8.3-2.7-.7 1.3-2 2.1-3.5 2.1-2.3 0-4.1-1.8-4.1-4.1 0-1.8 1.1-3.3 2.7-3.9-1-.6-2.2-.9-3.5-.9-1.8 0-3.4.7-4.6 1.9.3-2.7 2.6-4.8 5.4-4.9 1.9-.1 3.7.7 5 2.1 1-1.1 2.3-1.8 3.7-2-1.5-1.9-3.8-3.1-6.3-3.1Z" />
    </svg>
  );
}

function ClientMetaIcons({
  osType,
  browserType,
  hasBookmarks,
}: {
  osType?: string | null;
  browserType?: string | null;
  hasBookmarks?: boolean;
}) {
  const OsIcon =
    osType === 'Windows'
      ? WindowsIcon
      : osType === 'macOS'
        ? Apple
        : osType === 'iOS' || osType === 'Android'
          ? Smartphone
          : osType === 'iPadOS'
            ? Tablet
            : Monitor;
  const BrowserIcon =
    browserType === 'Edge'
      ? EdgeIcon
      : browserType === 'Chrome'
        ? Chrome
        : browserType === 'Safari'
          ? Compass
          : Globe;
  return (
    <span className="flex items-center gap-1.5 text-slate-400 dark:text-[var(--app-dark-muted)]">
      {osType && <OsIcon className="w-3.5 h-3.5" />}
      {browserType && <BrowserIcon className="w-3.5 h-3.5" />}
      {hasBookmarks && <Bookmark className="w-3.5 h-3.5" />}
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-6 h-6">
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
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.02c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.12 3.06.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.78 1.05.78 2.12v3.14c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  auth,
  sync,
  bookmarks,
  browserBookmarkTree,
  onClose,
}) => {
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
  const [showPwd, setShowPwd] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState('');
  const [nickname, setNickname] = useState('');
  const [confirmAction, setConfirmAction] = useState<'logout' | null>(null);
  const [configBusy, setConfigBusy] = useState(false);
  const [switchingVersionId, setSwitchingVersionId] = useState<string | null>(null);
  const [refreshingHistory, setRefreshingHistory] = useState(false);
  const [syncBookmarksOpen, setSyncBookmarksOpen] = useState(false);
  const [uploadBookmarksChecked, setUploadBookmarksChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');

  useEffect(() => {
    if (!isOpen) return;
    setMode('login');
    setShowPwd(false);
    setPassword('');
    setNickname(user?.username ?? '');
    setActiveTab('profile');
  }, [isOpen, user?.username]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAction(null);
      setConfigBusy(false);
      setSyncBookmarksOpen(false);
      setUploadBookmarksChecked(false);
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

  const handleSelectVersion = async (versionId: string) => {
    if (switchingVersionId || versionId === sync.activeVersionId) return;
    setSwitchingVersionId(versionId);
    try {
      await sync.selectVersion(versionId);
    } finally {
      setSwitchingVersionId(null);
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    if (switchingVersionId) return;
    setSwitchingVersionId(versionId);
    try {
      await sync.deleteVersion(versionId);
      showToast('已删除记录');
    } finally {
      setSwitchingVersionId(null);
    }
  };

  const handleRefreshHistory = async () => {
    if (refreshingHistory) return;
    setRefreshingHistory(true);
    try {
      const ok = await sync.refreshHistory();
      if (!ok) showToast('刷新记录失败');
    } finally {
      setRefreshingHistory(false);
    }
  };

  const handleUpload = async () => {
    if (configBusy) return;
    setConfigBusy(true);
    const ok = await sync.upload();
    setConfigBusy(false);
    showToast(ok ? '已上传到云端' : '上传失败');
  };

  const handleConfirmConfig = async () => {
    if (confirmAction !== 'logout' || configBusy) return;
    setConfirmAction(null);
    await handleLogout();
  };

  const handleConfirmSyncBookmarks = async () => {
    if (!uploadBookmarksChecked || configBusy) return;
    setSyncBookmarksOpen(false);
    setUploadBookmarksChecked(false);
    setConfigBusy(true);
    const ok = await sync.syncBookmarks({ bookmarks, tree: browserBookmarkTree });
    setConfigBusy(false);
    showToast(ok ? '收藏夹已同步到云端' : '同步收藏夹失败');
  };

  const loadingText = submitting
    ? user
      ? '保存中...'
      : mode === 'login'
        ? '登录中...'
        : '注册中...'
    : null;

  const syncPill =
    sync.status === 'syncing'
      ? { className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400', label: '同步中' }
      : sync.status === 'synced'
        ? { className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', label: '已同步' }
        : sync.status === 'error'
          ? { className: 'bg-red-500/10 text-red-600 dark:text-red-400', label: '同步失败' }
          : null;

  const submittingOverlay = submitting && (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-xl bg-white/90 dark:bg-[var(--app-dark-surface-strong)]/90 backdrop-blur-[2px]">
      <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      <span className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">{loadingText}</span>
    </div>
  );

  return (
    <>
      <AppModal
        isOpen={isOpen}
        onClose={handleClose}
        title="个人中心"
        header={
          <>
            <img src={brandIcon} alt="文龙办公主页 Logo" className="w-7 h-7 object-contain shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base  tracking-tight truncate">个人中心</h2>
            </div>
          </>
        }
        size="sm"
        dialogClassName={
          user
            ? 'w-[min(92vw,720px)] h-[min(80vh,560px)] sm:max-w-none'
            : 'w-[min(92vw,420px)]'
        }
        showHeader={!!user}
        showCloseTrigger={!!user && !submitting && !configBusy}
        sidebar={
          user ? (
            <aside className={APP_MODAL_SIDEBAR_CLASS}>
              {PROFILE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs  transition-colors ${
                    activeTab === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </aside>
          ) : undefined
        }
        contentClassName="flex-1 overflow-y-auto desk-scroll p-6"
        body={
          user ? undefined : (
            <div className="relative flex-1 flex min-h-0">
              <div className="flex-1 overflow-y-auto desk-scroll [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-8">
                <button
                  type="button"
                  aria-label="关闭"
                  disabled={submitting}
                  onClick={handleClose}
                  className="absolute right-5 top-5 z-20 w-10 h-10 rounded-full flex items-center justify-center border border-[var(--app-modal-border)] bg-white/80 dark:bg-[var(--app-dark-surface-strong)] text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="relative" aria-busy={submitting}>
                  {submittingOverlay}
                  {loading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                    </div>
                  ) : (
                    <div className="space-y-6 pt-2">
                      <div className="pl-0.5 text-4xl font-bold tracking-tight leading-none">
                        {mode === 'login' ? '登录' : '注册'}
                      </div>

                      <form onSubmit={handleAuthSubmit} className="space-y-5">
                        {mode === 'register' && (
                          <label className="block space-y-2">
                            <span className="text-xs  text-slate-600 dark:text-[var(--app-dark-muted)]">
                              用户名
                            </span>
                            <div className="relative group">
                              <UserRound className={FIELD_ICON_CLASS} />
                              <Input
                                type="text"
                                autoComplete="username"
                                required
                                minLength={3}
                                placeholder="输入用户名"
                                disabled={submitting}
                                value={username}
                                onChange={(event) => setUsername(event.target.value)}
                                className="pl-9 pr-3"
                              />
                            </div>
                          </label>
                        )}

                        <label className="block space-y-4">
                          <span className="text-xs  text-slate-600 dark:text-[var(--app-dark-muted)]">
                            邮箱
                          </span>
                          <div className="relative group">
                            <Mail className={FIELD_ICON_CLASS} />
                            <Input
                              type="email"
                              autoComplete="email"
                              required
                              placeholder="name@example.com"
                              disabled={submitting}
                              value={email}
                              onChange={(event) => setEmail(event.target.value)}
                              className="pl-9 pr-3"
                            />
                          </div>
                        </label>

                        <label className="block space-y-2">
                          <span className="text-xs  text-slate-600 dark:text-[var(--app-dark-muted)]">
                            密码
                          </span>
                          <div className="relative group">
                            <Lock className={FIELD_ICON_CLASS} />
                            <Input
                              type={showPwd ? 'text' : 'password'}
                              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                              required
                              minLength={6}
                              placeholder="至少 6 位字符"
                              disabled={submitting}
                              value={password}
                              onChange={(event) => setPassword(event.target.value)}
                              className="pl-9 pr-10"
                            />
                            <button
                              type="button"
                              aria-label={showPwd ? '隐藏密码' : '显示密码'}
                              onClick={() => setShowPwd((prev) => !prev)}
                              className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg grid place-items-center text-slate-400 dark:text-[var(--app-dark-muted)] hover:bg-slate-200/60 dark:hover:bg-[var(--app-dark-surface-soft)] hover:text-slate-700 dark:hover:text-[var(--app-dark-text)] transition-colors"
                            >
                              {showPwd ? (
                                <EyeOff className="w-[15px] h-[15px]" />
                              ) : (
                                <Eye className="w-[15px] h-[15px]" />
                              )}
                            </button>
                          </div>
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
                          <div role="alert" className={ERROR_ALERT_CLASS}>
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{translateAuthError(error)}</span>
                          </div>
                        )}

                        <Button type="submit" className="w-full h-10 mt-4" disabled={submitting}>
                          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {mode === 'login' ? '登录' : '注册'}
                        </Button>
                      </form>

                      <div className="text-center text-sm text-slate-500 dark:text-[var(--app-dark-muted)]">
                        {mode === 'login' ? '还没有账号？' : '已有账号？'}
                        <button
                          type="button"
                          onClick={() => {
                            setMode(mode === 'login' ? 'register' : 'login');
                            setShowPwd(false);
                            clearError();
                          }}
                          className="ml-1  text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                        >
                          {mode === 'login' ? '立即注册' : '立即登录'}
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-sm text-slate-400 dark:text-[var(--app-dark-muted)]">
                        <span className="h-px flex-1 bg-slate-200 dark:bg-[var(--app-dark-border)]" />
                        <span>或</span>
                        <span className="h-px flex-1 bg-slate-200 dark:bg-[var(--app-dark-border)]" />
                      </div>

                      <div className="flex items-center justify-center gap-6">
                        <Button
                          type="button"
                          variant="outline"
                          aria-label="Google 登录"
                          title="Google 登录"
                          className="w-10 h-10 rounded-full p-0 flex items-center justify-center shrink-0"
                          disabled={!providers.google || submitting}
                          onClick={() => startOAuth('google')}
                        >
                          <GoogleIcon />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          aria-label="GitHub 登录"
                          title="GitHub 登录"
                          className="w-10 h-10 rounded-full p-0 flex items-center justify-center shrink-0"
                          disabled={!providers.github || submitting}
                          onClick={() => startOAuth('github')}
                        >
                          <GitHubIcon />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        }
      >
        {user && (
          <div className="relative space-y-4" aria-busy={submitting}>
            {submittingOverlay}
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : (
              <>
                {sync.status === 'error' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{sync.error || '同步失败'}</span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={submitting}
                      onClick={() => void sync.retry()}
                    >
                      重试
                    </Button>
                  </div>
                )}

                {activeTab === 'profile' ? (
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
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] px-4 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 text-sm  shrink-0">
                        <Cloud className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--app-dark-muted)]" />
                        云端配置
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={submitting || configBusy || sync.status === 'syncing'}
                        onClick={() => void handleUpload()}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        上传
                      </Button>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50/70 dark:bg-[var(--app-dark-surface-soft)] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-sm ">
                          <History className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--app-dark-muted)]" />
                          同步记录
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={submitting || configBusy || sync.status === 'syncing'}
                            onClick={() => {
                              setUploadBookmarksChecked(false);
                              setSyncBookmarksOpen(true);
                            }}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            同步
                          </Button>
                          <button
                            type="button"
                            aria-label="刷新同步记录"
                            title="刷新"
                            disabled={refreshingHistory}
                            onClick={() => void handleRefreshHistory()}
                            className="w-7 h-7 rounded-lg grid place-items-center shrink-0 text-slate-400 dark:text-[var(--app-dark-muted)] hover:text-slate-700 dark:hover:text-[var(--app-dark-text)] hover:bg-slate-200/60 dark:hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                          >
                            <RefreshCw className={cn('w-3.5 h-3.5', refreshingHistory && 'animate-spin')} />
                          </button>
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto desk-scroll space-y-1 pr-0.5">
                        {sync.history.versions.length === 0 && (
                          <div className="py-6 text-center text-xs text-slate-400 dark:text-[var(--app-dark-muted)]">
                            暂无记录
                          </div>
                        )}
                        {[...sync.history.versions].reverse().map((version) => {
                          const active = version.id === sync.activeVersionId;
                          return (
                            <div
                              key={version.id}
                              className={cn(
                                'flex items-center gap-1 rounded-xl transition-colors',
                                active
                                  ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30'
                                  : 'hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-700 dark:text-[var(--app-dark-text)]'
                              )}
                            >
                              <button
                                type="button"
                                disabled={switchingVersionId !== null}
                                onClick={() => void handleSelectVersion(version.id)}
                                className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-left disabled:opacity-60"
                              >
                                <span className="min-w-0 flex items-center gap-2">
                                  <ClientMetaIcons
                                    osType={version.osType}
                                    browserType={version.browserType}
                                    hasBookmarks={Boolean(version.bookmarks?.bookmarks.length)}
                                  />
                                  <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                                  <span className="text-xs  truncate">{formatVersionTime(version.createdAt)}</span>
                                </span>
                                <span className="flex items-center gap-2 shrink-0 text-[11px] text-slate-400 dark:text-[var(--app-dark-muted)]">
                                  {active && <span className="text-blue-600 dark:text-blue-400">当前</span>}
                                </span>
                              </button>
                              <button
                                type="button"
                                aria-label="删除记录"
                                disabled={switchingVersionId !== null}
                                onClick={() => void handleDeleteVersion(version.id)}
                                className="mr-1.5 w-7 h-7 rounded-lg grid place-items-center shrink-0 text-slate-400 dark:text-[var(--app-dark-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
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
            <DialogTitle className="text-base">同步收藏夹</DialogTitle>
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
                disabled={!uploadBookmarksChecked || configBusy}
                onClick={() => void handleConfirmSyncBookmarks()}
              >
                {configBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                同步
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
