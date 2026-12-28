import React from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, UserRound, X } from 'lucide-react';
import authBg from '../../../../assets/images/wallpaper_alpine_mist_1795852578493.jpg';
import brandIcon from '../../../../logo.webp';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { translateAuthError } from '../../../services/authApi';
import { GitHubIcon, GoogleIcon } from './ProfileCommon';
import { ERROR_ALERT_CLASS, FIELD_ICON_CLASS } from './types';
import type { AuthSessionController } from './useAuthSession';
import type { ProfileModalController } from './useProfileModal';

interface AuthPanelProps {
  auth: AuthSessionController;
  panel: ProfileModalController['authPanel'];
  submittingOverlay: React.ReactNode;
  onClose: () => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  auth,
  panel,
  submittingOverlay,
  onClose,
}) => {
  const { loading, submitting, providers, error, clearError, startOAuth } = auth;
  const {
    mode,
    setMode,
    showPwd,
    setShowPwd,
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    website,
    setWebsite,
    handleAuthSubmit,
  } = panel;

  return (
    <div className="relative flex-1 flex min-h-0">
      <div className="relative hidden sm:block w-[44%] shrink-0 overflow-hidden">
        <img
          src={authBg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 p-6 text-white">
          <span className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shrink-0">
            <img src={brandIcon} alt="" className="w-6 h-6 object-contain" />
          </span>
          <span className="text-sm font-semibold tracking-tight">文龙办公主页</span>
        </div>
      </div>

      <button
        type="button"
        aria-label="关闭"
        disabled={submitting}
        onClick={onClose}
        className="absolute right-5 top-5 z-20 w-10 h-10 rounded-full flex items-center justify-center border border-[var(--app-modal-border)] bg-white/80 dark:bg-[var(--app-dark-surface-strong)] text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="relative flex-1 min-w-0 flex flex-col overflow-y-auto desk-scroll [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-8">
        <div className="relative my-auto" aria-busy={submitting}>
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

                <label className="block space-y-2">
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
  );
};
