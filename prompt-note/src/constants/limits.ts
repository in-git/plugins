export const TITLE_MAX_LENGTH = 64;

/** 按 Unicode 字符计数，Emoji 算 1 个字，而不是 UTF-16 的 2 个码元 */
export function countTitleChars(value: string): number {
  return Array.from(value ?? '').length;
}

/** 按 Unicode 字符截断，避免把 Emoji 的代理对截成半个字符 */
export function truncateTitle(value: string, max = TITLE_MAX_LENGTH): string {
  return Array.from(value ?? '').slice(0, max).join('');
}
