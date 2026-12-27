import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AuthUser,
  consumeOAuthReturnUrl,
  exchangeOAuthCode,
  fetchCurrentUser,
  fetchOAuthProviders,
  loginRequest,
  logoutRequest,
  OAuthProvider,
  OAuthProviders,
  registerRequest,
  restoreAuthSession,
  startOAuth as startOAuthRequest,
  updateProfileRequest,
} from '../../../services/authApi';
import { showToast } from '../../../components/Toast';

const JWT_STORAGE_KEY = 'wenlong_home_auth_jwt_v1';

function createLoadOnce<T>(loader: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (!pending) {
      pending = loader().catch((error) => {
        pending = null;
        throw error;
      });
    }
    return pending;
  };
}

const restoreCookieSession = createLoadOnce(restoreAuthSession);

function readStoredJwt(): string | null {
  try {
    return window.localStorage.getItem(JWT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveStoredJwt(jwt: string | null) {
  try {
    if (jwt) window.localStorage.setItem(JWT_STORAGE_KEY, jwt);
    else window.localStorage.removeItem(JWT_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

export interface AuthSessionController {
  user: AuthUser | null;
  jwt: string | null;
  loading: boolean;
  submitting: boolean;
  providers: OAuthProviders;
  error: string | null;
  clearError: () => void;
  login: (email: string, password: string) => Promise<boolean>;
  register: (username: string, email: string, password: string) => Promise<boolean>;
  updateNickname: (nickname: string) => Promise<boolean>;
  logout: () => Promise<void>;
  startOAuth: (provider: OAuthProvider) => void;
  cancelSubmit: () => void;
}

export function useAuthSession(): AuthSessionController {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [jwt, setJwt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [providers, setProviders] = useState<OAuthProviders>({ google: false, github: false });
  const [error, setError] = useState<string | null>(null);
  const submitAbortRef = useRef<AbortController | null>(null);
  const oauthTimerRef = useRef<number | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const applySession = useCallback((session: { jwt: string; user: AuthUser }) => {
    saveStoredJwt(session.jwt);
    setJwt(session.jwt);
    setUser(session.user);
    setError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URL(window.location.href).searchParams;
    if (params.has('oauth') || params.has('oauth_error')) {
      return () => {
        cancelled = true;
      };
    }

    restoreCookieSession()
      .then((session) => {
        if (!cancelled) applySession(session);
      })
      .catch(async () => {
        const token = readStoredJwt();
        if (!token) return;
        try {
          const user = await fetchCurrentUser(token);
          if (!cancelled) applySession({ jwt: token, user });
        } catch {
          saveStoredJwt(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  useEffect(() => {
    fetchOAuthProviders()
      .then(setProviders)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const oauthError = url.searchParams.get('oauth_error');
    const oauthSuccess = url.searchParams.get('oauth');
    const code = url.searchParams.get('code');
    if (!oauthError && !oauthSuccess) return;

    const extId = url.searchParams.get('ext');
    if (extId && chrome?.runtime?.sendMessage) {
      try {
        chrome.runtime.sendMessage(
          extId,
          { type: 'home:oauth-return', oauth: oauthSuccess, oauth_error: oauthError, code },
          () => {}
        );
      } catch {
        // ignore messaging failures
      }
    }

    const savedReturn = consumeOAuthReturnUrl();
    if (savedReturn) {
      const target = new URL(savedReturn);
      if (target.href !== `${url.origin}${url.pathname}`) {
        for (const [key, value] of url.searchParams) target.searchParams.set(key, value);
        target.hash = '';
        window.location.replace(target.toString());
        return;
      }
    }

    url.searchParams.delete('oauth_error');
    url.searchParams.delete('oauth');
    url.searchParams.delete('code');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);

    if (oauthError) {
      setError(oauthError);
      showToast(oauthError);
      return;
    }
    if (oauthSuccess !== 'success') return;

    let cancelled = false;
    setLoading(true);
    restoreCookieSession()
      .then((session) => {
        if (!cancelled) {
          applySession(session);
          showToast('登录成功');
        }
      })
      .catch(async () => {
        if (!code) {
          if (!cancelled) setError('登录失败，请重试');
          return;
        }
        try {
          const session = await exchangeOAuthCode(code);
          if (!cancelled) {
            applySession(session);
            showToast('登录成功');
          }
        } catch (cause) {
          if (!cancelled) {
            setError(cause instanceof Error ? cause.message : '登录失败，请重试');
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const login = useCallback(
    async (email: string, password: string) => {
      setError(null);
      setSubmitting(true);
      const controller = new AbortController();
      submitAbortRef.current = controller;
      const startedAt = Date.now();
      try {
        const session = await loginRequest(email, password, controller.signal);
        const remaining = 450 - (Date.now() - startedAt);
        if (remaining > 0) {
          await new Promise<void>((resolve) => {
            const timer = window.setTimeout(resolve, remaining);
            controller.signal.addEventListener(
              'abort',
              () => {
                window.clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
          });
        }
        if (controller.signal.aborted) return false;
        applySession(session);
        return true;
      } catch (cause) {
        if (controller.signal.aborted) return false;
        setError(cause instanceof Error ? cause.message : '登录失败');
        return false;
      } finally {
        if (submitAbortRef.current === controller) {
          submitAbortRef.current = null;
          setSubmitting(false);
        }
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      setError(null);
      setSubmitting(true);
      const controller = new AbortController();
      submitAbortRef.current = controller;
      try {
        applySession(await registerRequest(username, email, password, controller.signal));
        return true;
      } catch (cause) {
        if (controller.signal.aborted) return false;
        setError(cause instanceof Error ? cause.message : '注册失败');
        return false;
      } finally {
        if (submitAbortRef.current === controller) {
          submitAbortRef.current = null;
          setSubmitting(false);
        }
      }
    },
    [applySession]
  );

  const updateNickname = useCallback(
    async (nickname: string) => {
      if (!jwt) return false;
      setError(null);
      setSubmitting(true);
      const controller = new AbortController();
      submitAbortRef.current = controller;
      try {
        setUser(await updateProfileRequest(jwt, nickname, controller.signal));
        return true;
      } catch (cause) {
        if (controller.signal.aborted) return false;
        setError(cause instanceof Error ? cause.message : '保存失败');
        return false;
      } finally {
        if (submitAbortRef.current === controller) {
          submitAbortRef.current = null;
          setSubmitting(false);
        }
      }
    },
    [jwt]
  );

  const logout = useCallback(async () => {
    if (jwt) await logoutRequest(jwt);
    saveStoredJwt(null);
    setJwt(null);
    setUser(null);
    setError(null);
  }, [jwt]);

  const startOAuth = useCallback((provider: OAuthProvider) => {
    setError(null);
    setSubmitting(true);
    oauthTimerRef.current = window.setTimeout(() => {
      oauthTimerRef.current = null;
      startOAuthRequest(provider);
    }, 250);
  }, []);

  const cancelSubmit = useCallback(() => {
    submitAbortRef.current?.abort();
    submitAbortRef.current = null;
    if (oauthTimerRef.current !== null) {
      window.clearTimeout(oauthTimerRef.current);
      oauthTimerRef.current = null;
    }
    setSubmitting(false);
  }, []);

  return {
    user,
    jwt,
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
    cancelSubmit,
  };
}
