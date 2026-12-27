import Image from 'next/image';
import { asset } from '@/lib/paths';
import type { SiteInfo } from '@/types/content';

export function WorkFooter({ site }: { site: SiteInfo }) {
  return (
    <div className="work-footer-wrap">
      <footer className="work-footer">
        <div className="work-copyright-footer">
          <div className="work-copyright">{site.copyright}</div>
          <div className="work-footer-links">
            <a href={site.icpUrl} target="_blank" rel="noopener noreferrer">
              <Image src={asset(site.icpIcon)} alt="" width={15} height={15} />
              <span>备案号：{site.icp}</span>
            </a>
            <a href={site.bilibiliUrl} target="_blank" rel="noopener noreferrer">
              <Image src={asset(site.bilibiliIcon)} alt="" width={15} height={15} />
              <span>B站账号</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
