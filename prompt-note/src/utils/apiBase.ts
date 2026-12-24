import { getCachedToken } from './auth';

declare global {
  interface Window {
    __PROMPTNOTE_API_BASE__?: string;
  }
}

const PATCHED_FLAG = Symbol.for('promptnote.apiBaseFetch');

/** 非本地环境默认后端：部署在 WorkBuddy 的 API 入口（含 sharecode） */
const DEFAULT_API_BASE =
  'https://a2eb76d3263cbb385.app.workbuddy.host/api?sharecode=AMYNFESSRT';

/** 本机 API 服务端口（server/index.ts 的 API_PORT 默认值） */
const LOCAL_API_PORT = '3031';

/** 是否为内网地址：10.x / 172.16-31.x / 192.168.x / 169.254.x 以及 .local 主机名 */
function isPrivateHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return false;
  if (host.endsWith('.local')) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  const second = /^172\.(\d{1,3})\./.exec(host);
  return second ? Number(second[1]) >= 16 && Number(second[1]) <= 31 : false;
}

/** 本地开发（含局域网 IP 访问 dev server）走相对路径，交给 Vite 代理到本机 API */
function resolveDefaultApiBase(): string {
  const { hostname, port } = window.location;
  // dev server(3030) / API server(3031) 自身：相对路径交给 Vite 代理转发
  if (port === '3030' || port === '3031') return '';
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
  // 局域网内访问前端构建产物（含 localhost 的其它端口）：直连本机 API，
  // 否则相对路径会打到静态服务器上变成 404，线上旧接口也缺少 GitHub 登录路由
  if (isLocalhost || isPrivateHostname(hostname)) {
    const host = hostname.includes(':') ? `[${hostname}]` : hostname || 'localhost';
    // 必须带上 /api 前缀：buildApiUrl 会把相对路径里的 /api 段替换成基址
    return `http://${host}:${LOCAL_API_PORT}/api`;
  }
  return DEFAULT_API_BASE;
}

/**
 * 把相对 /api/... 请求拼到基址上。
 * 基址带 query（如 sharecode）时，额外路径插入到 query 之前：
 * /api/prompts -> https://host/api/prompts?sharecode=...
 */
function buildApiUrl(base: string, input: string): string {
  // 本地开发 base 为空：保持原始相对路径，交给 Vite 代理转发到本机 API
  if (!base) return input;

  const baseQueryIndex = base.indexOf('?');
  const basePath = baseQueryIndex < 0 ? base : base.slice(0, baseQueryIndex);
  const baseQuery = baseQueryIndex < 0 ? '' : base.slice(baseQueryIndex + 1);

  const inputQueryIndex = input.indexOf('?');
  const inputPath = inputQueryIndex < 0 ? input : input.slice(0, inputQueryIndex);
  const inputQuery = inputQueryIndex < 0 ? '' : input.slice(inputQueryIndex + 1);
  const suffix = inputPath.startsWith('/api') ? inputPath.slice('/api'.length) : inputPath;

  const query = [baseQuery, inputQuery].filter(Boolean).join('&');
  return `${basePath}${suffix}${query ? `?${query}` : ''}`;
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
      const token = getCachedToken();
      const headers = new Headers(init?.headers);
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      // 发布网关会用自己的 Authorization 头覆盖浏览器的 Bearer token，
      // 因此把 token 同时放进 query 参数（网关原样透传，服务端已支持从 query 读取）。
      let url = buildApiUrl(base, input);
      if (token && !url.includes('token=')) {
        url += `${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
      }
      return nativeFetch(url, {
        ...init,
        headers: token ? headers : init?.headers,
      });
    }
    return nativeFetch(input, init);
  }) as typeof window.fetch;

  (window as unknown as Record<symbol, boolean>)[PATCHED_FLAG] = true;
}
