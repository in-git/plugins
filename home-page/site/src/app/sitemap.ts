import type { MetadataRoute } from 'next';
import { getSiteInfo } from '@/services/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteInfo();

  return [
    {
      url: site.url,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
  ];
}
