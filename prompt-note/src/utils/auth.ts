export interface AuthUser {
  id: string;
  username: string;
}

const TOKEN_KEY = 'promptnote:auth_token';
const MESSAGE_SOURCE = 'promptnote-auth';

interface ChromeStorageLike {
  local: {
    get(keys: string[]): Promise<Record<string, unknown>>;
    set(items: Record<string, unknown>): Promise<void>;
    remove(keys: string[]): Promise<void>;
  };
  onChanged?: {
    addListener(cb: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void;
    removeListener(
      cb: (changes: Record<string, { newValue?: unknown }>, area: string) => void
    ): void;
  };
}

let cachedToken: string | null = null;
const listeners = new Set<(token: string | null) => void>();

function isExtensionPage(): boolean {
  return window.location.protocol === 'chrome-extension:';
}

function getChrome(): ChromeStorageLike | undefined {
  return (window as unknown as { chrome?: ChromeStorageLike }).chrome;
}

/** 供 fetch 补丁同步读取当前 token，避免每次请求都读存储 */
export function getCachedToken(): string | null {
  return cachedToken;
}

function emit(token: string | null): void {
  cachedToken = token;
  listeners.forEach((listener) => listener(token));
}

async function persistToken(token: string | null): Promise<void> {
  if (isExtensionPage()) {
    const chrome = getChrome();
    if (chrome) {
      if (token) await chrome.local.set({ [TOKEN_KEY]: token });
      else await chrome.local.remove([TOKEN_KEY]);
      emit(token);
      // 扩展里登录/退出时，把登录态回传给宿主网页
      if (window.parent !== window) {
        window.parent.postMessage(
          { source: MESSAGE_SOURCE, type: token ? 'set' : 'clear', token, fromExtension: true },
          '*'
        );
      }
      return;
    }
  }
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // 隐私模式下存储不可用时，当前页面仍可通过缓存 token 使用
  }
  emit(token);
  // 通知浏览器扩展同步登录态
  try {
    const origin = window.location.origin;
    window.postMessage(
      { source: MESSAGE_SOURCE, type: token ? 'set' : 'clear', token },
      origin === 'null' ? '*' : origin
    );
  } catch {
    // 广播失败不影响网页自身登录
  }
}

/** 扩展 iframe 的 chrome.storage 在 service worker 重启/上下文失效时可能永不回调，加超时避免登录态初始化卡死 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, timeoutMs);
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      }
    );
  });
}

export async function readAuthToken(): Promise<string | null> {
  if (isExtensionPage()) {
    const chrome = getChrome();
    if (chrome) {
      const data = await withTimeout(
        chrome.local.get([TOKEN_KEY]),
        2500,
        null as Record<string, unknown> | null
      );
      cachedToken = data && typeof data[TOKEN_KEY] === 'string' ? (data[TOKEN_KEY] as string) : null;
      return cachedToken;
    }
  }
  try {
    cachedToken = localStorage.getItem(TOKEN_KEY);
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function writeAuthToken(token: string): Promise<void> {
  await persistToken(token);
}

export async function clearAuthToken(): Promise<void> {
  await persistToken(null);
}

/** 监听其他标签页 / 扩展 / 宿主网页带来的登录态变化 */
export function subscribeAuthTokenChange(cb: (token: string | null) => void): () => void {
  listeners.add(cb);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== TOKEN_KEY) return;
    emit(event.newValue);
  };
  window.addEventListener('storage', onStorage);

  // 内容脚本转发来的扩展登录态变化
  const onMessage = (event: MessageEvent) => {
    const data = event.data as { source?: string; type?: string; token?: string; fromExtension?: boolean } | null;
    if (!data || data.source !== MESSAGE_SOURCE || !data.fromExtension) return;
    emit(data.type === 'set' && typeof data.token === 'string' ? data.token : null);
  };
  window.addEventListener('message', onMessage);

  const chrome = isExtensionPage() ? getChrome() : undefined;
  const onChromeChanged = (
    changes: Record<string, { newValue?: unknown }>,
    area: string
  ) => {
    if (area !== 'local' || !changes[TOKEN_KEY]) return;
    const value = changes[TOKEN_KEY].newValue;
    emit(typeof value === 'string' ? value : null);
  };
  chrome?.onChanged?.addListener(onChromeChanged);

  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('message', onMessage);
    chrome?.onChanged?.removeListener(onChromeChanged);
  };
}
