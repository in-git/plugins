import { FORMAT_OPTIONS } from '@/src/constants/editorPresets';
import { ExportFormat } from '@/src/types/editor';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatSavings(
  originalBytes: number,
  currentBytes: number
): { label: string; percent: number; isSmaller: boolean } {
  if (originalBytes <= 0 || currentBytes <= 0) {
    return { label: '0%', percent: 0, isSmaller: true };
  }
  const diff = originalBytes - currentBytes;
  const percent = (Math.abs(diff) / originalBytes) * 100;
  if (diff >= 0) {
    return {
      label: `-${percent.toFixed(percent >= 10 ? 0 : 1)}%`,
      percent,
      isSmaller: true,
    };
  }
  return {
    label: `+${percent.toFixed(percent >= 10 ? 0 : 1)}%`,
    percent,
    isSmaller: false,
  };
}

export function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'edited-image';
}

export function getExtensionForFormat(format: ExportFormat): string {
  return FORMAT_OPTIONS.find((opt) => opt.value === format)?.extension ?? 'jpg';
}
