import { getHomeContent } from '@/services/home';
import { getSiteInfo } from '@/services/site';
import { WorkLanding } from '@/views/work/WorkLanding';
import './work.css';

export const revalidate = 300;

export default async function Page() {
  const [site, content] = await Promise.all([getSiteInfo(), getHomeContent()]);

  return <WorkLanding site={site} content={content} />;
}
