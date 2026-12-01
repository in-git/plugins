import { CardStyleConfig } from '../types/prompt';

/** 十六进制颜色转 HSL（H:0-360, S/L:0-100） */
export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / delta + 2) * 60;
        break;
      default:
        h = ((r - g) / delta + 4) * 60;
    }
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** WCAG 相对亮度（sRGB 线性化） */
function relativeLuminance(hex: string): number {
  const parse = (part: string) => {
    const v = parseInt(part, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return (
    0.2126 * parse(full.slice(0, 2)) +
    0.7152 * parse(full.slice(2, 4)) +
    0.0722 * parse(full.slice(4, 6))
  );
}

/** WCAG 对比度，值域 1–21 */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** hsl() 字符串转十六进制（用于对比度计算与持久化） */
function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function ensureContrast(
  bgHex: string,
  textHex: string,
  h: number,
  s: number,
  isDark: boolean
): string {
  let candidate = textHex;
  let lightness = isDark ? 95 : 18;
  let guard = 0;
  while (contrastRatio(candidate, bgHex) < 4.5 && guard < 30) {
    lightness += isDark ? 2 : -2;
    if (lightness < 0 || lightness > 100) break;
    candidate = hslToHex(h, isDark ? 15 : 25, lightness);
    guard += 1;
  }
  return candidate;
}

/** 由主色推导一套完整配色（文档第 8 节算法），并校验正文对比度 */
export function buildStyleFromColor(seedColor: string, isDark = false): CardStyleConfig {
  const { h } = hexToHsl(seedColor);
  const bgColor = hslToHex(h, isDark ? 22 : 55, isDark ? 13 : 94);
  const borderColor = hslToHex(h, isDark ? 18 : 40, isDark ? 20 : 86);
  const textColor = ensureContrast(
    bgColor,
    hslToHex(h, isDark ? 15 : 25, isDark ? 95 : 18),
    h,
    isDark ? 15 : 25,
    isDark
  );
  const accentColor = hslToHex(h, isDark ? 45 : 50, isDark ? 55 : 72);
  const highlightColor = hslToHex((h + 180) % 360, isDark ? 70 : 75, isDark ? 55 : 78);
  return {
    id: `custom-${h}-${isDark ? 'dark' : 'light'}`,
    name: isDark ? '自定义深色' : '自定义浅色',
    subtitle: `主色 ${seedColor.toUpperCase()}`,
    bgColor,
    borderColor,
    textColor,
    accentColor,
    highlightColor,
    isDark,
    source: 'custom',
    seedColor: seedColor.toUpperCase(),
  };
}

const RANDOM_HUES = [15, 50, 150, 200, 265, 320];

/** 随机配色：从预设色相池取色，随机浅/深色，可指定色相实现「换一个」 */
export function randomStyleConfig(forceDifferentFrom?: string): CardStyleConfig {
  let h = RANDOM_HUES[Math.floor(Math.random() * RANDOM_HUES.length)];
  if (forceDifferentFrom) {
    const current = hexToHsl(forceDifferentFrom).h;
    const candidates = RANDOM_HUES.filter((candidate) => Math.abs(candidate - current) > 25);
    if (candidates.length) h = candidates[Math.floor(Math.random() * candidates.length)];
  }
  const isDark = Math.random() < 0.25;
  const seed = hslToHex(h, 62, 52);
  const config = buildStyleFromColor(seed, isDark);
  return { ...config, id: `random-${Date.now().toString(36)}`, name: '随机配色', source: 'random' };
}
