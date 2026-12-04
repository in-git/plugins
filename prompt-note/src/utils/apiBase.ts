declare global {
  interface Window {
    __PROMPTNOTE_API_BASE__?: string;
  }
}

const PATCHED_FLAG = Symbol.for('promptnote.apiBaseFetch');

/** 非本地环境默认后端：部署在 WorkBuddy 的 API 入口（含 sharecode） */
const DEFAULT_API_BASE =
  'https://a2eb76d3263cbb385.app.workbuddy.host/api?sharecode=AMYNFESSRT';

/** 本地开发时保持相对路径，交给 Vite 代理到本机 API，避免误连远程后端 */
function resolveDefaultApiBase(): string {
  const hostname = window.location.hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? '' : DEFAULT_API_BASE;
}

/**
 * 把相对 /api/... 请求拼到基址上。
 * 基址带 query（如 sharecode）时，额外路径插入到 query 之前：
 * /api/prompts -> https://host/api/prompts?sharecode=...
 */
function buildApiUrl(base: string, input: string): string {
  const queryIndex = base.indexOf('?');
  if (queryIndex < 0) return `${base}${input}`;
  const path = base.slice(0, queryIndex);
  const query = base.slice(queryIndex);
  const suffix = input.startsWith('/api') ? input.slice('/api'.length) : input;
  return `${path}${suffix}${query}`;
}

/**
 * 浏览器扩展内的页面并非 localhost 同源，/api/... 会被解析到 chrome-extension:// 下。
 * 通过 URL 参数或全局变量注入后端基址后，把前端所有相对 /api/ 请求改写为绝对地址。
 * 未显式指定时默认使用部署在 WorkBuddy 的后端地址。
 */
export function configureApiBase(): void {
  const fromGlobal = window.__PROMPTNOTE_API_BASE__?.trim();
  const fromQuery = new URLSearchParams(window.location.search).get('apiBase')?.trim();
  const base = (fromQuery || fromGlobal || resolveDefaultApiBase()).replace(/\/$/, '');

  if ((window as unknown as Record<symbol, boolean>)[PATCHED_FLAG]) return;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(buildApiUrl(base, input), init);
    }
    return nativeFetch(input, init);
  }) as typeof window.fetch;

  (window as unknown as Record<symbol, boolean>)[PATCHED_FLAG] = true;
}
