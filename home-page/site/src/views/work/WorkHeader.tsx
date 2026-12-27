'use client';

import Image from 'next/image';
import { asset } from '@/lib/paths';
import { cn } from '@/lib/utils';
import type { ActionLink, SiteInfo } from '@/types/content';

interface WorkHeaderProps {
  site: SiteInfo;
  secondaryAction: ActionLink;
  activeHash?: string;
  onNavigate?: (href: string) => void;
}

export function WorkHeader({ site, secondaryAction, activeHash, onNavigate }: WorkHeaderProps) {
  const handleNav = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!onNavigate || !href.startsWith('#') || href === '#') return;
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <>
      <header className="work-header">
        <div className="work-header-inner">
          <a className="work-brand" href="#top" onClick={(event) => handleNav(event, '#top')} aria-label={site.name}>
            <Image src={asset(site.logo)} alt="" width={32} height={32} priority className="work-brand-logo" />
            <span className="work-brand-name">{site.name}</span>
          </a>
          <nav className="work-header-tabs" aria-label="页面导航">
            {site.nav.map((item) => (
              <a
                key={item.href}
                className={cn('work-header-tab', activeHash === item.href && 'is-active')}
                href={item.href}
                aria-current={activeHash === item.href ? 'page' : undefined}
                onClick={(event) => handleNav(event, item.href)}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="work-header-buttons">
            <a
              className="work-header-secondary"
              href={secondaryAction.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {secondaryAction.label}
            </a>
            <a
              className="work-header-download"
              href={site.navCta.href}
              onClick={(event) => handleNav(event, site.navCta.href)}
            >
              {site.navCta.label}
            </a>
          </div>
        </div>
      </header>
      <nav className="work-mobile-nav" aria-label="页面导航">
        {site.nav.map((item) => (
          <a
            key={item.href}
            className={cn('work-mobile-nav-item', activeHash === item.href && 'is-active')}
            href={item.href}
            onClick={(event) => handleNav(event, item.href)}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </>
  );
}
