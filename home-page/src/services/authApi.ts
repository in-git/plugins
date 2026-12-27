export interface AuthUser {
  id: number;
  username: string;
  email: string;
  provider?: string;
}

export interface AuthSession {
  jwt: string;
  user: AuthUser;
}

export type OAuthProvider = 'google' | 'github';
export type OAuthProviders = Record<OAuthProvider, boolean>;

const DEFAULT_STRAPI_ORIGIN = 'https://mx2d.cn';
export const STRAPI_ORIGIN = (
  (import.meta.env.VITE_STRAPI_ORIGIN as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:1337' : DEFAULT_STRAPI_ORIGIN)
).replace(/\/$/, '');

const apiUrl = (path: string) => new URL(path, STRAPI_ORIGIN).toString();

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(apiUrl(path), {
      ...init,
      signal: init.signal ?? controller.signal,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });

    if (!response.ok) {
      let message = '请求失败';
      let data: unknown = null;
      try {
        data = await response.json();
        const apiMessage = (data as { error?: { message?: string } })?.error?.message;
        if (apiMessage) message = apiMessage;
      } catch {
        // keep fallback message
      }
      throw new ApiError(message, response.status, data);
    }

    return (await response.json()) as T;
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw new ApiError('请求超时，请稍后重试', 408, null);
    }
    throw cause;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function translateAuthError(message: string): string {
  if (/Invalid identifier or password/i.test(message)) return '邮箱或密码错误';
  if (/Email is already taken|Email or Username are already taken/i.test(message))
    return '该邮箱或用户名已注册';
  if (/Username is already taken/i.test(message)) return '该用户名已被占用';
  if (/password/i.test(message) && /length|short|characters/i.test(message))
    return '密码格式不符合要求';
  if (/email/i.test(message) && /invalid/i.test(message)) return '邮箱格式不正确';
  return message;
}

export async function restoreAuthSession(): Promise<AuthSession> {
  const { jwt } = await apiRequest<{ jwt: string }>('/api/auth/refresh', { method: 'POST' });
  const user = await apiRequest<AuthUser>('/api/users/me', {}, jwt);
  return { jwt, user };
}

export async function loginRequest(email: string, password: string): Promise<AuthSession> {
  return apiRequest<AuthSession>('/api/auth/local', {
    method: 'POST',
    body: JSON.stringify({ identifier: email, password }),
  });
}

async function solveRegisterProof(challenge: string, difficulty: number): Promise<string> {
  const prefix = '0'.repeat(difficulty);
  const encoder = new TextEncoder();
  for (let counter = 0; counter < 2000000; counter += 1) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`${challenge}:${counter}`));
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    if (hex.startsWith(prefix)) return String(counter);
  }
  throw new Error('验证失败，请重试');
}

export async function registerRequest(
  username: string,
  email: string,
  password: string
): Promise<AuthSession> {
  const { challenge, difficulty } = await apiRequest<{ challenge: string; difficulty: number }>(
    '/site-admin/public/auth/register-challenge'
  );
  const proof = await solveRegisterProof(challenge, difficulty);
  await apiRequest('/site-admin/public/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, email, password, challenge, proof, website: '' }),
  });
  return loginRequest(email, password);
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/users/me', {}, token);
}

export async function updateProfileRequest(token: string, nickname: string): Promise<AuthUser> {
  return apiRequest<AuthUser>(
    '/site-admin/public/auth/profile',
    { method: 'PUT', body: JSON.stringify({ nickname }) },
    token
  );
}

export async function logoutRequest(token: string): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' }, token);
  } catch {
    // clear local session regardless
  }
}

export async function fetchOAuthProviders(): Promise<OAuthProviders> {
  return apiRequest<OAuthProviders>('/site-admin/public/auth/providers');
}

export async function exchangeOAuthCode(code: string): Promise<AuthSession> {
  return apiRequest<AuthSession>('/site-admin/public/auth/oauth/exchange', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

const OAUTH_RETURN_KEY = 'wenlong_home_oauth_return_v1';

export function saveOAuthReturnUrl(): string {
  const returnTo = window.location.href.split('?')[0].split('#')[0];
  try {
    window.sessionStorage.setItem(OAUTH_RETURN_KEY, returnTo);
  } catch {
    // ignore storage failures
  }
  return returnTo;
}

export function consumeOAuthReturnUrl(): string | null {
  try {
    const value = window.sessionStorage.getItem(OAUTH_RETURN_KEY);
    window.sessionStorage.removeItem(OAUTH_RETURN_KEY);
    return value;
  } catch {
    return null;
  }
}

const EXTENSION_ORIGIN = /^(chrome-extension|extension|moz-extension|safari-web-extension):\/\//;
const OAUTH_LANDING_URL =
  (import.meta.env.VITE_OAUTH_LANDING_URL as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:13241/' : 'https://mx2d.cn/home-page/app/');

export function startOAuth(provider: OAuthProvider): void {
  const isExtension = EXTENSION_ORIGIN.test(window.location.href);
  const returnTo = isExtension
    ? `${OAUTH_LANDING_URL}?ext=${encodeURIComponent(chrome.runtime.id)}`
    : saveOAuthReturnUrl();
  const callback = new URL(`/site-admin/public/auth/oauth/callback/${provider}`, STRAPI_ORIGIN);
  callback.searchParams.set('returnTo', returnTo);
  const connect = new URL(`/api/connect/${provider}`, STRAPI_ORIGIN);
  connect.searchParams.set('callback', callback.toString());
  window.location.assign(connect.toString());
}
