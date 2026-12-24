import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AuthUser,
  clearAuthToken,
  readAuthToken,
  subscribeAuthTokenChange,
  writeAuthToken,
} from '../utils/auth';

type AuthMode = 'login' | 'register';

/** GitHub 授权失败的常见原因 → 面向用户的中文提示 */
const GITHUB_ERROR_MESSAGES: Record<string, string> = {
  redirect_uri_mismatch:
    '回调地址与 GitHub 应用注册的 Authorization callback URL 不一致，请检查 GitHub 后台配置。',
  access_denied: '你已取消 GitHub 授权。',
  application_suspended: 'GitHub 应用已被停用，请联系管理员。',
};

interface AuthModalState {
  open: boolean;
  mode: AuthMode;
  redirect: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  /** 登录态从本地/扩展存储恢复完成 */
  ready: boolean;
  authModal: AuthModalState;
  openAuth: (mode?: AuthMode, redirect?: string) => void;
  closeAuth: () => void;
  /** 未登录时弹出登录框并返回 false */
  requireAuth: (redirect?: string, mode?: AuthMode) => boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  loginWithGithub: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new Error(data?.error || '请求失败，请稍后重试。');
  return data as T;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [authModal, setAuthModal] = useState<AuthModalState>({
    open: false,
    mode: 'login',
    redirect: '/myprompts',
  });

  const validate = useCallback(async (token: string | null) => {
    if (!token) {
      setUser(null);
      setReady(true);
      return;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const data = await parseJson<{ user: AuthUser }>(
          await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          })
        );
        setUser(data.user);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      try {
        await clearAuthToken();
      } catch {
        // 存储不可用时忽略，仍继续以游客态渲染
      }
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // 最终兜底：即使扩展 storage / 网络出现罕见挂起，也必须让页面脱离加载态
    const fallback = setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 4000);
    void readAuthToken().then((token) => {
      if (!cancelled) void validate(token);
    });
    return () => {
      cancelled = true;
      clearTimeout(fallback);
    };
  }, [validate]);

  useEffect(
    () =>
      subscribeAuthTokenChange((token) => {
        void validate(token);
      }),
    [validate]
  );

  // 登录后定时上报活跃状态，供管理后台统计在线人数；退出或无 token 时自动停止
  useEffect(() => {
    if (!user) return;
    const ping = () => {
      void fetch('/api/ping', { method: 'POST' }).catch(() => {
        // 心跳失败不影响用户正常使用，下一次周期会重试
      });
    };
    ping();
    const timer = window.setInterval(ping, 30_000);
    return () => window.clearInterval(timer);
  }, [user]);

  const openAuth = useCallback((mode: AuthMode = 'login', redirect = '/') => {
    setAuthModal({ open: true, mode, redirect });
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  // GitHub 回调失败时 GitHub 会带上 error 参数（不返回 code），这里给出明确提示，避免静默失败
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthError = params.get('error');
    if (!code && !oauthError) return;

    const cleanup = () => {
      for (const key of ['code', 'state', 'error', 'error_description', 'iss']) {
        params.delete(key);
      }
      const query = params.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      );
    };

    if (oauthError || !code || !state) {
      cleanup();
      toast.error(GITHUB_ERROR_MESSAGES[oauthError ?? ''] ?? 'GitHub 授权失败，请重新登录。');
      return;
    }

    void (async () => {
      try {
        const data = await parseJson<{ token: string; user: AuthUser; redirect: string }>(
          await fetch('/api/auth/github/exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, state }),
          })
        );
        cleanup();
        await writeAuthToken(data.token);
        setUser(data.user);
        setAuthModal((prev) => ({ ...prev, open: false }));
        toast.success(`欢迎回来，${data.user.username}`);
        navigate(data.redirect || '/', { replace: true });
      } catch (err) {
        cleanup();
        const message = err instanceof Error ? err.message : 'GitHub 登录失败，请重试';
        toast.error(message);
      }
    })();
  }, [navigate]);

  const requireAuth = useCallback(
    (redirect = '/', mode: AuthMode = 'login') => {
      if (user) return true;
      openAuth(mode, redirect);
      return false;
    },
    [user, openAuth]
  );

  const completeAuth = useCallback(
    async (endpoint: string, username: string, password: string) => {
      const data = await parseJson<{ token: string; user: AuthUser }>(
        await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        })
      );
      await writeAuthToken(data.token);
      setUser(data.user);
      closeAuth();
      toast.success(`欢迎回来，${data.user.username}`);
      navigate(authModal.redirect);
    },
    [authModal.redirect, closeAuth, navigate]
  );

  const login = useCallback(
    (username: string, password: string) => completeAuth('/api/auth/login', username, password),
    [completeAuth]
  );

  const register = useCallback(
    (username: string, password: string) => completeAuth('/api/auth/register', username, password),
    [completeAuth]
  );

  const loginWithGithub = useCallback(async () => {
    const data = await parseJson<{ url: string }>(
      await fetch(`/api/auth/github/url?redirect=${encodeURIComponent(authModal.redirect)}`)
    );
    window.location.assign(data.url);
  }, [authModal.redirect]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // 网络异常时仍清除本地登录态
    }
    await clearAuthToken();
    setUser(null);
    toast('已退出登录');
    navigate('/');
  }, [navigate]);

  const value = useMemo(
    () => ({
      user,
      ready,
      authModal,
      openAuth,
      closeAuth,
      requireAuth,
      login,
      register,
      loginWithGithub,
      logout,
    }),
    [user, ready, authModal, openAuth, closeAuth, requireAuth, login, register, loginWithGithub, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
