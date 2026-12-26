import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Inbox,
  Loader2,
  RefreshCw,
  Wrench,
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
        className="h-7 w-7 shrink-0 rounded-lg bg-white object-contain p-1 shadow-lg ring-1 ring-slate-900/5"
      />
    );
  }

  return (
    <div
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white shadow-lg ring-1 ring-black/5"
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
      className="group relative aspect-video overflow-hidden rounded-2xl border border-slate-200 dark:border-[var(--app-dark-border)] transition-all hover:border-slate-400 dark:hover:border-[var(--app-dark-border-strong)]"
    >
      {site.cover && !coverFailed ? (
        <img
          src={site.cover}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setCoverFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-500/15 via-slate-400/10 to-slate-500/20 text-slate-400/70 dark:text-slate-500">
          <Wrench className="h-8 w-8" />
        </div>
      )}
      <span className="pointer-events-none absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-slate-950/40 text-white opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
        <ExternalLink className="h-3.5 w-3.5" />
      </span>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent px-3 pb-3 pt-8">
        <div className="flex items-center gap-2 min-w-0">
          <ToolLogo site={site} />
          <span className="truncate text-sm font-semibold text-white drop-shadow">{site.name}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80 drop-shadow">
          {site.des || domain}
        </p>
      </div>
    </a>
  );
};

export const ToolboxModal: React.FC<ToolboxModalProps> = ({ isOpen, onClose }) => {
  const [sites, setSites] = useState<OfficialSite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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
          <div className="flex shrink-0 items-center justify-end border-b border-slate-200/80 bg-slate-50/70 px-5 py-3 dark:border-[var(--app-dark-border)] dark:bg-slate-950/30">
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
            ) : sites.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-[var(--app-dark-surface-soft)] dark:text-slate-500">
                  <Inbox className="h-5 w-5" />
                </span>
                暂无工具
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sites.map((site) => (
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
