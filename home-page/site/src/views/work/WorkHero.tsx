'use client';

import Image from 'next/image';
import { Download } from 'lucide-react';
import { asset } from '@/lib/paths';
import type { HeroContent } from '@/types/content';

interface WorkHeroProps {
  content: HeroContent;
  logo: string;
  onNavigate?: (href: string) => void;
}

export function WorkHero({ content, logo, onNavigate }: WorkHeroProps) {
  const handlePrimary = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || !content.primaryAction.href.startsWith('#')) return;
    event.preventDefault();
    onNavigate(content.primaryAction.href);
  };

  return (
    <section className="work-hero" id="top">
      <div className="work-hero-mark" role="img" aria-label={content.markLabel}>
        <span className="work-hero-mark-inner">
          <Image src={asset(logo)} alt="" fill priority sizes="133px" className="work-hero-mark-image" />
        </span>
      </div>
      <div className="work-hero-copy">
        <h1>
          <span>{content.title1}</span>
          <span>{content.title2}</span>
        </h1>
        <p>{content.description}</p>
      </div>
      <div className="work-hero-download-wrap">
        <a className="work-hero-download" href={content.primaryAction.href} onClick={handlePrimary}>
          <Download aria-hidden />
          <span>{content.primaryAction.label}</span>
        </a>
      </div>
      <div className="work-hero-app">
        <Image
          src={asset('/page1.webp')}
          alt={content.previewLabel}
          fill
          priority
          sizes="(max-width: 761px) 100vw, 1000px"
          className="work-hero-app-image"
        />
      </div>
    </section>
  );
}
