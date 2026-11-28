export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractDomain(rawUrl: string): string {
  try {
    const u = new URL(normalizeUrl(rawUrl));
    return u.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function looksLikeUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#].*)?$/.test(trimmed);
}

const MUTED_ICON_COLORS = [
  '#1e293b',
  '#0f766e',
  '#1d4ed8',
  '#4338ca',
  '#334155',
  '#0369a1',
  '#374151',
  '#b45309',
  '#9f1239',
  '#166534',
];

export function getDeterministicColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return MUTED_ICON_COLORS[Math.abs(hash) % MUTED_ICON_COLORS.length];
}

export function getInitialLabel(title: string, url: string): string {
  const cleaned = title.trim();
  if (cleaned) {
    return cleaned.slice(0, 1).toUpperCase();
  }
  const domain = extractDomain(url);
  return (domain.slice(0, 1) || 'W').toUpperCase();
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
