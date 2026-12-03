/** 当前页面是否运行在浏览器扩展（含 Edge）环境中 */
export function isExtensionPage(): boolean {
  if (typeof window === 'undefined') return false;
  const protocol = window.location.protocol;
  return (
    protocol === 'chrome-extension:' ||
    protocol === 'moz-extension:' ||
    protocol === 'ms-browser-extension:'
  );
}
