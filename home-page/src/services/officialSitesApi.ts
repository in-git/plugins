import { normalizeUrl } from '../utils/url';

const STRAPI_ORIGIN = 'http://127.0.0.1:1337';
const PUBLIC_SITES_PATH = '/site-admin/public/sites';
const OFFICIAL_CATEGORY = 'official';
const PAGE_SIZE = 100;
const MINIO_HOST = 'a75a497797d64d90f.app.workbuddy.host';
const MINIO_SHARE_CODE = '267RZL5VS3';

export interface OfficialSite {
  id: string;
  name: string;
  link: string;
  logo: string;
  des: string;
  cover: string;
  module: string;
  orderNum: number;
  isRecommend: boolean;
}

interface BackendSite {
  documentId?: string | null;
  name?: string | null;
  link?: string | null;
  logo?: string | null;
  des?: string | null;
  cover?: string | null;
  module?: string | null;
  visible?: string | null;
  orderNum?: number | null;
  isRecommend?: string | null;
}

interface PublicSitesResponse {
  results?: BackendSite[];
  pagination?: {
    pageCount?: number;
  };
}

const cleanText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const resolveMediaUrl = (value: string): string => {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.hostname === MINIO_HOST && !url.searchParams.has('sharecode')) {
      url.searchParams.set('sharecode', MINIO_SHARE_CODE);
      return url.toString();
    }
  } catch {
    return value;
  }
  return value;
};

const toOfficialSite = (raw: BackendSite): OfficialSite | null => {
  const name = cleanText(raw.name);
  const link = cleanText(raw.link);
  if (!name || !link) return null;

  return {
    id: cleanText(raw.documentId) || link,
    name,
    link: normalizeUrl(link),
    logo: resolveMediaUrl(cleanText(raw.logo)),
    des: cleanText(raw.des),
    cover: resolveMediaUrl(cleanText(raw.cover)),
    module: cleanText(raw.module),
    orderNum: Number(raw.orderNum) || 1000,
    isRecommend: raw.isRecommend === 'Y',
  };
};

export async function fetchOfficialSites(signal?: AbortSignal): Promise<OfficialSite[]> {
  const base = import.meta.env.DEV ? PUBLIC_SITES_PATH : `${STRAPI_ORIGIN}${PUBLIC_SITES_PATH}`;
  const items: OfficialSite[] = [];
  let page = 1;
  let pageCount = 1;

  do {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
      category: OFFICIAL_CATEGORY,
    });
    const response = await fetch(`${base}?${params.toString()}`, { signal });
    if (!response.ok) throw new Error(`接口请求失败（${response.status}）`);

    const payload = (await response.json()) as PublicSitesResponse;
    const results = Array.isArray(payload.results) ? payload.results : [];
    for (const raw of results) {
      if (raw.visible !== 'Y') continue;
      const site = toOfficialSite(raw);
      if (site) items.push(site);
    }

    pageCount = Math.max(1, Number(payload.pagination?.pageCount) || 1);
    page += 1;
  } while (page <= pageCount);

  return items.sort((a, b) => a.orderNum - b.orderNum || a.name.localeCompare(b.name, 'zh-CN'));
}
