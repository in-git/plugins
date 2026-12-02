/** 兼容历史数据：把标题与旧封面内容合并成色块中的同一段文字 */
export function mergeCardText(title?: string, coverQuote?: string): string {
  const cleanTitle = (title ?? '').trim();
  const cleanCover = (coverQuote ?? '').trim();

  if (!cleanTitle) return cleanCover;
  if (!cleanCover || cleanCover === cleanTitle) return cleanTitle;
  return `${cleanTitle}\n${cleanCover}`;
}
