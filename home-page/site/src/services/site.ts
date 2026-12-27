import { siteInfo } from '@/data/site';
import type { SiteInfo } from '@/types/content';
import { fetchRemote } from './client';

export async function getSiteInfo(): Promise<SiteInfo> {
  const remote = await fetchRemote<Partial<SiteInfo>>('/site');
  return remote ? { ...siteInfo, ...remote } : siteInfo;
}
