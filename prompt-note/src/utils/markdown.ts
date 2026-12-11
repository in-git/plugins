import DOMPurify from 'dompurify';
import { marked } from 'marked';

marked.setOptions({
  gfm: true,
  breaks: true,
});

/**
 * 把 Markdown 源码渲染成安全的 HTML。
 * 先用 marked 解析，再用 DOMPurify 净化，避免用户内容里的脚本注入。
 */
export function renderMarkdown(source: string): string {
  if (!source.trim()) return '';
  const html = marked.parse(source, { async: false });
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  });
}

/**
 * 判断内容是否含有 Markdown 结构特征。
 * 用于决定详情页默认展示渲染视图还是源码视图：
 * 纯文本提示词保持源码展示，避免 <div> 这类字面量被当作 HTML 解析。
 */
export function looksLikeMarkdown(source: string): boolean {
  return /(^|\n)[ \t]{0,3}(#{1,6}[ \t]|[-*+][ \t]|\d+[.)][ \t]|>[ \t]|\|.*\||```|~~)|(\*\*|__)[^*_]+(\*\*|__)/.test(
    source
  );
}
