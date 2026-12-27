'use client';

import { Download } from 'lucide-react';
import type { CtaContent } from '@/types/content';

interface BottomCtaProps {
  content: CtaContent;
  onNavigate?: (href: string) => void;
}

export function BottomCta({ content, onNavigate }: BottomCtaProps) {
  const handlePrimary = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!content.primaryAction.href.startsWith('#')) return;
    event.preventDefault();
    if (content.primaryAction.href !== '#') onNavigate?.(content.primaryAction.href);
  };

  return (
    <section className="work-bottom-cta" id="download">
      <h2>{content.title}</h2>
      <p>{content.description}</p>
      <a className="work-bottom-download" href={content.primaryAction.href} onClick={handlePrimary}>
        <Download aria-hidden />
        <span>{content.primaryAction.label}</span>
      </a>
    </section>
  );
}
