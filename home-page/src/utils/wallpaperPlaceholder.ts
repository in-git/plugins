import type { SurfaceMode } from '../data/themePresets';

type Rgb = [number, number, number];

const DEFAULT_ACCENT: Rgb = [59, 130, 246];
const DEFAULT_SECONDARY: Rgb = [56, 189, 248];
const MAX_CACHE_SIZE = 200;
const cache = new Map<string, string>();

const clamp = (value: number) => Math.min(255, Math.max(0, value));

const parseColor = (value: string, fallback: Rgb): Rgb => {
  const text = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const raw = hex[1];
    if (raw.length === 3) {
      return [
        parseInt(raw[0] + raw[0], 16),
        parseInt(raw[1] + raw[1], 16),
        parseInt(raw[2] + raw[2], 16),
      ];
    }
    return [
      parseInt(raw.slice(0, 2), 16),
      parseInt(raw.slice(2, 4), 16),
      parseInt(raw.slice(4, 6), 16),
    ];
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(text);
  if (rgb) return [clamp(Number(rgb[1])), clamp(Number(rgb[2])), clamp(Number(rgb[3]))];
  return fallback;
};

const mix = (a: Rgb, b: Rgb, ratio: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * ratio),
  Math.round(a[1] + (b[1] - a[1]) * ratio),
  Math.round(a[2] + (b[2] - a[2]) * ratio),
];

const toHex = (color: Rgb) =>
  `#${color.map((value) => value.toString(16).padStart(2, '0')).join('')}`;

const hashSeed = (seed: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const createRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

export interface WallpaperPlaceholderOptions {
  seed: string;
  accentColor?: string;
  secondaryColor?: string;
  surfaceMode?: SurfaceMode;
}

export function createWallpaperPlaceholderSvg({
  seed,
  accentColor = '',
  secondaryColor = '',
  surfaceMode = 'dark',
}: WallpaperPlaceholderOptions): string {
  const key = `${seed}|${accentColor}|${secondaryColor}|${surfaceMode}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const accent = parseColor(accentColor, DEFAULT_ACCENT);
  const secondary = parseColor(secondaryColor, DEFAULT_SECONDARY);
  const light = surfaceMode === 'light';
  const baseStart = toHex(
    light ? mix(accent, [255, 255, 255], 0.84) : mix(accent, [8, 12, 24], 0.84)
  );
  const baseEnd = toHex(
    light ? mix(secondary, [248, 250, 252], 0.84) : mix(secondary, [6, 10, 20], 0.86)
  );
  const glowA = toHex(light ? mix(accent, [255, 255, 255], 0.15) : accent);
  const glowB = toHex(light ? mix(secondary, [255, 255, 255], 0.15) : secondary);

  const rand = createRandom(hashSeed(seed));
  const ax = Math.round(250 + rand() * 1100);
  const ay = Math.round(120 + rand() * 660);
  const arx = Math.round(460 + rand() * 320);
  const ary = Math.round(320 + rand() * 260);
  const arot = Math.round(-40 + rand() * 80);
  const bx = Math.round(250 + rand() * 1100);
  const by = Math.round(120 + rand() * 660);
  const brx = Math.round(400 + rand() * 340);
  const bry = Math.round(280 + rand() * 260);
  const brot = Math.round(-40 + rand() * 80);
  const opacityA = (light ? 0.34 : 0.48 + rand() * 0.18).toFixed(2);
  const opacityB = (light ? 0.28 : 0.36 + rand() * 0.18).toFixed(2);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${baseStart}"/><stop offset="1" stop-color="${baseEnd}"/></linearGradient><radialGradient id="ga"><stop offset="0" stop-color="${glowA}" stop-opacity="${opacityA}"/><stop offset="1" stop-color="${glowA}" stop-opacity="0"/></radialGradient><radialGradient id="gb"><stop offset="0" stop-color="${glowB}" stop-opacity="${opacityB}"/><stop offset="1" stop-color="${glowB}" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="900" fill="url(#bg)"/><ellipse cx="${ax}" cy="${ay}" rx="${arx}" ry="${ary}" fill="url(#ga)" transform="rotate(${arot} ${ax} ${ay})"/><ellipse cx="${bx}" cy="${by}" rx="${brx}" ry="${bry}" fill="url(#gb)" transform="rotate(${brot} ${bx} ${by})"/></svg>`;

  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  if (cache.size >= MAX_CACHE_SIZE) cache.clear();
  cache.set(key, dataUri);
  return dataUri;
}

export function createWallpaperPlaceholderBackground(
  options: WallpaperPlaceholderOptions
): string {
  return `url("${createWallpaperPlaceholderSvg(options)}") center / cover no-repeat`;
}
