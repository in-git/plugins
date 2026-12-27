import { homeContent } from '@/data/home';
import type { HomeContent } from '@/types/content';
import { fetchRemote } from './client';

export async function getHomeContent(): Promise<HomeContent> {
  const remote = await fetchRemote<Partial<HomeContent>>('/home');
  return remote ? { ...homeContent, ...remote } : homeContent;
}
