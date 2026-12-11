import { useMemo } from 'react';
import { renderMarkdown } from '../../utils/markdown';

interface MarkdownContentProps {
  content: string;
  className?: string;
}

/** 渲染已净化的 Markdown HTML */
export function MarkdownContent({ content, className = '' }: MarkdownContentProps) {
  const html = useMemo(() => renderMarkdown(content), [content]);
  if (!html) return null;
  return (
    <div
      className={`markdown-body ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
