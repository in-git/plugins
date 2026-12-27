import type { MetadataRoute } from 'next';
import { getSiteInfo } from '@/services/site';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSiteInfo();

  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
