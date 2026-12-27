import type { SiteInfo } from '@/types/content';

export function buildJsonLd(site: SiteInfo) {
  const base = site.url.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${base}#person`,
        name: site.author,
        alternateName: ['文龙'],
        url: base,
        jobTitle: '独立开发者',
        sameAs: [site.bilibiliUrl, site.githubUrl],
      },
      {
        '@type': 'WebSite',
        '@id': `${base}#website`,
        url: base,
        name: site.name,
        description: site.description,
        inLanguage: 'zh-CN',
        publisher: { '@id': `${base}#person` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${base}#app`,
        name: site.name,
        url: base,
        description: site.description,
        applicationCategory: 'BrowserApplication',
        operatingSystem: 'Microsoft Edge',
        softwareVersion: site.version,
        inLanguage: 'zh-CN',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CNY' },
        author: { '@id': `${base}#person` },
        publisher: { '@id': `${base}#person` },
      },
    ],
  };
}
