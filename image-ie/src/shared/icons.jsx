export function ModeIcon({ mode, className }) {
  if (mode === 'local') {
    return (
      <svg className={className} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 17a4 4 0 0 1 4-4h7l3 4h14a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V17Z" />
        <circle cx="18" cy="25" r="2.5" />
        <path d="m12 34 7-7 5 5 5-6 7 8" />
      </svg>
    );
  }
  if (mode === 'browser') {
    return (
      <svg className={className} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="7" y="10" width="34" height="28" rx="4" />
        <path d="M7 18h34" />
        <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="16" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="18" cy="25" r="2.5" />
        <path d="m12 33 7-7 5 5 5-6 7 8" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 18v-4a4 4 0 0 1 4-4h4M32 10h4a4 4 0 0 1 4 4v4M40 30v4a4 4 0 0 1-4 4h-4M16 38h-4a4 4 0 0 1-4-4v-4" />
      <circle cx="24" cy="24" r="6" />
      <path d="M24 14v-2M24 36v-2M14 24h-2M36 24h-2" />
    </svg>
  );
}

export function ActionIcon({ action, className }) {
  if (action === 'history') {
    return (
      <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3.2 9.2a6.8 6.8 0 1 1 1.3 4.9" />
        <path d="M3 4.8v4.6h4.6" />
        <path d="M10 6.4v3.8l2.4 1.5" />
      </svg>
    );
  }
  if (action === 'help') {
    return (
      <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M7.8 7.6a2.3 2.3 0 1 1 3.6 1.9c-.9.6-1.4 1-1.4 2" />
        <circle cx="10" cy="14.2" r=".7" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9v4.5" />
      <circle cx="10" cy="6.4" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ChevronIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}

export function CloseIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="m4 4 8 8M12 4l-8 8" />
    </svg>
  );
}

export function TrashIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
      <path d="M5.5 5.5 6.2 16a1 1 0 0 0 1 .9h5.6a1 1 0 0 0 1-.9l.7-10.5" />
      <path d="M8.5 8.5v5M11.5 8.5v5" />
    </svg>
  );
}

export function ImagePlaceholderIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="10" width="34" height="28" rx="4" />
      <circle cx="17" cy="20" r="3" />
      <path d="m7 33 10-9 7 6 7-8 10 11" />
    </svg>
  );
}

export function FolderIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M1.5 4A1.5 1.5 0 0 1 3 2.5h3.2l1.4 1.6h5.4A1.5 1.5 0 0 1 14.5 5.6V12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V4Z" fill="#F0B43C" />
      <path d="M1.5 6.2h13V12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12V6.2Z" fill="#FFD56B" />
    </svg>
  );
}

export function RefreshIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 1 1-1.4-3.5" />
      <path d="M13 2.8V5.5h-2.7" />
    </svg>
  );
}
