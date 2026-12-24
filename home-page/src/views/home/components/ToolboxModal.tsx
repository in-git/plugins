import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, RefreshCw, Search, Wrench, X } from 'lucide-react';
import { AppModal } from '../../../components';
import { Button, HintTooltip } from '../../../components/ui';
import { fetchOfficialSites, type OfficialSite } from '../../../services/officialSitesApi';
import { extractDomain, getDeterministicColor, getInitialLabel } from '../../../utils/url';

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
        className="w-12 h-12 rounded-xl bg-white/90 p-1.5 object-contain shrink-0"
      />
    );
  }

  return (
    <div
      className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-semibold text-white shrink-0"
      style={{ backgroundColor: getDeterministicColor(extractDomain(site.link) || site.name) }}
    >
      {getInitialLabel(site.name, site.link)}
    </div>
  );
};

const ToolCard: React.FC<{ site: OfficialSite }> = ({ site }) => {
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [site.cover]);

  return (
    <a
      href={site.link}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[var(--app-dark-border)] bg-white/80 dark:bg-[var(--app-dark-surface-soft)] hover:border-blue-400/70 hover:shadow-md transition-all"
    >
      <div className="relative h-44 w-full overflow-hidden bg-slate-100 dark:bg-[var(--app-dark-surface-soft)]">
        {site.cover && !coverFailed ? (
          <img
            src={site.cover}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-500/15 via-slate-300/20 to-slate-500/20" />
        )}
      </div>
      <div className="flex flex-col gap-1.5 px-4 pb-4">
        <div className="relative z-10 -mt-6 mb-1 flex items-end justify-between gap-2">
          <ToolLogo site={site} />
          <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
        </div>
        <div className="text-sm font-semibold truncate">{site.name}</div>
        {site.des && (
          <p className="text-xs leading-relaxed text-slate-500 dark:text-[var(--app-dark-muted)] line-clamp-2">
            {site.des}
          </p>
        )}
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
      size="lg"
      dialogClassName="w-[min(90vw,86.8vh)] h-[min(62vh,64.3vw)] sm:max-w-none"
      header={
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--app-dark-surface-soft)] text-slate-700 dark:text-[var(--app-dark-text)] flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <h2 className="text-base font-semibold tracking-tight truncate">文龙工具箱</h2>
        </div>
      }
      body={
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center gap-2 p-4 border-b border-slate-200/80 dark:border-[var(--app-dark-border)] shrink-0">
            <div className="relative flex-1 min-w-0 flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索工具"
                className="w-full h-10 pl-10 pr-9 rounded-xl border border-slate-200 dark:border-[var(--app-dark-border)] bg-slate-50 dark:bg-[var(--app-dark-surface-soft)] text-xs outline-none focus:border-blue-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              {query && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                  className="absolute right-2 text-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
            <HintTooltip label="刷新" side="bottom">
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="刷新"
                onClick={() => setReloadKey((prev) => prev + 1)}
                className="text-slate-500 dark:text-[var(--app-dark-muted)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </HintTooltip>
          </div>

          <div className="flex-1 overflow-y-auto desk-scroll p-5">
            {loading && sites.length === 0 ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                加载中
              </div>
            ) : error ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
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
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                {query ? '没有匹配的工具' : '暂无工具'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
