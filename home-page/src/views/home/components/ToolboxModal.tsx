import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  SearchX,
  Wrench,
  X,
} from 'lucide-react';
import { AppModal } from '../../../components';
import { Button, HintTooltip } from '../../../components/ui';
import { fetchOfficialSites, type OfficialSite } from '../../../services/officialSitesApi';
import { extractDomain, getDeterministicColor, getInitialLabel } from '../../../utils/url';
import { cn } from '@/lib/utils';

interface ToolboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ToolLogo: React.FC<{ site: OfficialSite }> = ({ site }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [site.logo]);

  if (site.logo && !failed) {
    return (
      <img
        src={site.logo}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-1.5 shadow-lg ring-1 ring-slate-900/5"
      />
    );
  }

  return (
    <div
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-semibold text-white shadow-lg ring-1 ring-black/5"
      style={{ backgroundColor: getDeterministicColor(extractDomain(site.link) || site.name) }}
    >
      {getInitialLabel(site.name, site.link)}
    </div>
  );
};

const ToolCard: React.FC<{ site: OfficialSite }> = ({ site }) => {
  const [coverFailed, setCoverFailed] = useState(false);
  const domain = extractDomain(site.link);

  useEffect(() => {
    setCoverFailed(false);
  }, [site.cover]);

  return (
    <a
      href={site.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/60 hover:shadow-[0_16px_32px_-16px_rgba(15,23,42,0.25)] dark:border-[var(--app-dark-border)] dark:bg-[var(--app-dark-surface-soft)] dark:hover:border-blue-400/50 dark:hover:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.6)]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-950/40">
        {site.cover && !coverFailed ? (
          <img
            src={site.cover}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-500/15 via-slate-400/10 to-slate-500/20 text-slate-400/70 dark:text-slate-500">
            <Wrench className="h-8 w-8" />
          </div>
        )}
        <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-slate-950/40 text-white opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
          <ExternalLink className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="relative flex flex-1 flex-col gap-1 px-4 pb-4">
        <div className="-mt-6 mb-1.5">
          <ToolLogo site={site} />
        </div>
        <span className="truncate text-sm font-semibold">{site.name}</span>
        {domain && (
          <span className="truncate text-[11px] text-slate-400 dark:text-slate-500">{domain}</span>
        )}
        <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-slate-500 dark:text-[var(--app-dark-muted)]">
          {site.des || ''}
        </p>
      </div>
    </a>
  );
};

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose }) => {
  const [sites, setSites] = useState<OfficialSite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchOfficialSites(controller.signal)
      .then((data) => {
        setSites(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setSites([]);
        setError(err instanceof Error ? err.message : '加载失败');
        setLoading(false);
      });
    return () => controller.abort();
  }, [isOpen, reloadKey]);

  const visibleSites = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return sites;
    return sites.filter((site) =>
      [site.name, site.des, site.link].some((field) => field.toLowerCase().includes(keyword))
    );
  }, [sites, query]);

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="文龙工具箱"
      icon={<Wrench className="w-4 h-4" />}
      size="lg"
      dialogClassName="w-[min(92vw,1000px)] h-[min(82vh,740px)] sm:max-w-none"
      body={
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 dark:border-[var(--app-dark-border)] dark:bg-slate-950/30">
            <div className="relative flex h-10 min-w-0 flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索工具"
                aria-label="搜索工具"
                className="h-10 w-full rounded-xl border border-slate-200/80 bg-white pl-9 pr-9 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-[var(--app-dark-border)] dark:bg-[var(--app-dark-surface-soft)] dark:placeholder:text-slate-500"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                  className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <HintTooltip label="刷新" side="bottom">
              <button
                type="button"
                aria-label="刷新"
                onClick={() => setReloadKey((prev) => prev + 1)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-blue-400/60 hover:text-blue-500 dark:border-[var(--app-dark-border)] dark:bg-[var(--app-dark-surface-soft)] dark:text-[var(--app-dark-muted)] dark:hover:text-slate-200"
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </button>
            </HintTooltip>
          </div>

          <div className="desk-scroll flex-1 overflow-y-auto p-5 sm:p-6">
            {loading && sites.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                </span>
                加载中
              </div>
            ) : error ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
                  <AlertCircle className="h-5 w-5" />
                </span>
                <div className="text-xs text-red-500">{error}</div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setReloadKey((prev) => prev + 1)}
                >
                  重试
                </Button>
              </div>
            ) : visibleSites.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[var(--app-dark-surface-soft)] dark:text-slate-500">
                  {query ? <SearchX className="h-5 w-5" /> : <Inbox className="h-5 w-5" />}
                </span>
                {query ? '没有匹配的工具' : '暂无工具'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleSites.map((site) => (
                  <ToolCard key={site.id} site={site} />
                ))}
              </div>
            )}
          </div>
        </div>
      }
    />
  );
};
