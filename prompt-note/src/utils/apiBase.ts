declare global {
  interface Window {
    __PROMPTNOTE_API_BASE__?: string;
  }
}

const PATCHED_FLAG = Symbol.for('promptnote.apiBaseFetch');

/**
 * 浏览器扩展内的页面并非 localhost 同源，/api/... 会被解析到 chrome-extension:// 下。
 * 通过 URL 参数或全局变量注入后端基址后，把前端所有相对 /api/ 请求改写为绝对地址。
 * 普通网页不传基址时完全不改写，保持原有 Vite 代理行为。
 */
export function configureApiBase(): void {
  const fromGlobal = window.__PROMPTNOTE_API_BASE__?.trim();
  const fromQuery = new URLSearchParams(window.location.search).get('apiBase')?.trim();
  const base = (fromQuery || fromGlobal || '').replace(/\/$/, '');

  if (!base || (window as unknown as Record<symbol, boolean>)[PATCHED_FLAG]) return;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(`${base}${input}`, init);
    }
    return nativeFetch(input, init);
  }) as typeof window.fetch;

  (window as unknown as Record<symbol, boolean>)[PATCHED_FLAG] = true;
}
