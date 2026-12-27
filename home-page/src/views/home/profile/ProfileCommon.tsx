import React from 'react';
import { Apple, Bookmark, Chrome, Cloud, Compass, Globe, Loader2, Monitor, Smartphone, Tablet, UserRound } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import type { ProfileTab } from './types';

export const PROFILE_TABS: { id: ProfileTab; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: '个人中心', icon: <UserRound className="w-4 h-4 shrink-0" /> },
  { id: 'cloud', label: '云端记录', icon: <Cloud className="w-4 h-4 shrink-0" /> },
];

export function formatVersionTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ClientMetaIcons({
  osType,
  browserType,
  hasBookmarks,
}: {
  osType?: string | null;
  browserType?: string | null;
  hasBookmarks?: boolean;
}) {
  const OsIcon =
    osType === 'Windows'
      ? WindowsIcon
      : osType === 'macOS'
        ? Apple
        : osType === 'iOS' || osType === 'Android'
          ? Smartphone
          : osType === 'iPadOS'
            ? Tablet
            : Monitor;
  const BrowserIcon =
    browserType === 'Edge'
      ? EdgeIcon
      : browserType === 'Chrome'
        ? Chrome
        : browserType === 'Safari'
          ? Compass
          : Globe;
  return (
    <span className="flex items-center gap-1.5 text-slate-400 dark:text-[var(--app-dark-muted)]">
      {osType && <OsIcon className="w-3.5 h-3.5" />}
      {browserType && <BrowserIcon className="w-3.5 h-3.5" />}
      {hasBookmarks && <Bookmark className="w-3.5 h-3.5" />}
    </span>
  );
}

export function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-6 h-6">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function GitHubIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.02c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.12 3.06.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.78 1.05.78 2.12v3.14c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

export function SubmittingOverlay({
  loadingText,
  onCancel,
}: {
  loadingText: string | null;
  onCancel: () => void;
}) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-white/90 dark:bg-[var(--app-dark-surface-strong)]/90 backdrop-blur-[2px]">
      <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      <span className="text-xs text-slate-500 dark:text-[var(--app-dark-muted)]">{loadingText}</span>
      <Button type="button" variant="outline" size="sm" onClick={onCancel}>
        取消
      </Button>
    </div>
  );
}

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3 5.5 11 4.4v7.1H3V5.5Zm9-1.2L21 3v8.5h-9V4.3ZM3 12.5h8v7.1l-8-1.1v-6Zm9 0h9V21l-9-1.2v-7.3Z" />
    </svg>
  );
}

function EdgeIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2.5c-4.8 0-8.8 3.7-9.3 8.5-.3 2.6.7 5.1 2.7 6.9 1.5 1.4 3.5 2.1 5.5 2.1 3.6 0 6.8-2.2 8-5.5.3-.9.4-1.8.3-2.7-.7 1.3-2 2.1-3.5 2.1-2.3 0-4.1-1.8-4.1-4.1 0-1.8 1.1-3.3 2.7-3.9-1-.6-2.2-.9-3.5-.9-1.8 0-3.4.7-4.6 1.9.3-2.7 2.6-4.8 5.4-4.9 1.9-.1 3.7.7 5 2.1 1-1.1 2.3-1.8 3.7-2-1.5-1.9-3.8-3.1-6.3-3.1Z" />
    </svg>
  );
}
