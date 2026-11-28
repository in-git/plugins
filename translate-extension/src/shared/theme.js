import { MSG_TYPE } from './messages.js';

// service worker 里没有 matchMedia，工具栏图标的明暗切换由页面侧上报
export function reportColorScheme() {
  const query = window.matchMedia('(prefers-color-scheme: dark)');

  const report = () => {
    try {
      const result = chrome.runtime.sendMessage({ type: MSG_TYPE.THEME_CHANGED, dark: query.matches });
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch (error) {
      // 扩展重载后旧上下文失效，忽略
    }
  };

  report();
  query.addEventListener('change', report);
}
