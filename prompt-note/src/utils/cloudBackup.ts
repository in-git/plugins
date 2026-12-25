import { HomeSection, PromptCard } from '../types/prompt';

export const CLOUD_BACKUP_TYPE = 'cloud-cards-backup';
export const CLOUD_BACKUP_VERSION = 1;
const MAX_BACKUP_TEXT_LENGTH = 20 * 1024 * 1024;

export interface CloudBackupCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: number;
}

export interface CloudCardsBackup {
  app: 'prompt-note';
  type: typeof CLOUD_BACKUP_TYPE;
  version: typeof CLOUD_BACKUP_VERSION;
  exportedAt: string;
  cards: PromptCard[];
  categories: CloudBackupCategory[];
  homeSections?: HomeSection[];
  favoriteIds: string[];
}

export type CloudBackupImportMode = 'merge' | 'replace';

export interface CloudBackupApplyResult {
  ok: boolean;
  added: number;
  skipped: number;
  conflicted: number;
  categoriesAdded: number;
  favoritesAdded: number;
}

export interface MyCardsImportResult {
  ok: boolean;
  added: number;
  skipped: number;
  favoritesAdded: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseCloudBackup(text: string): CloudCardsBackup {
  if (typeof text !== 'string' || text.length > MAX_BACKUP_TEXT_LENGTH) {
    throw new Error('备份文件为空或超过 20MB');
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('备份文件不是有效的 JSON');
  }
  if (!isRecord(value)) throw new Error('备份文件格式不正确');
  if (value.app !== 'prompt-note') throw new Error('不是文龙AI提示词便签备份文件');
  if (value.type !== CLOUD_BACKUP_TYPE) throw new Error('不是云端卡片备份文件');
  if (value.version !== CLOUD_BACKUP_VERSION) {
    throw new Error(`不支持的备份版本：${String(value.version ?? '')}`);
  }
  if (!Array.isArray(value.cards)) throw new Error('备份文件缺少卡片列表');

  const categories = Array.isArray(value.categories)
    ? (value.categories as unknown[])
        .filter(isRecord)
        .map((c) => ({
          id: typeof c.id === 'string' ? c.id : '',
          name: typeof c.name === 'string' ? c.name : '',
          sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : 0,
          createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        }))
        .filter((c) => c.name)
    : [];
  const favoriteIds = Array.isArray(value.favoriteIds)
    ? value.favoriteIds.filter((v): v is string => typeof v === 'string')
    : [];
  const homeSections: HomeSection[] | undefined = Array.isArray(value.homeSections)
    ? (value.homeSections as unknown[])
        .filter(isRecord)
        .filter((s) => typeof s.name === 'string')
        .map((s, i) => {
          // 兼容旧备份：只有 category 字符串时按单元素标签数组处理
          const rawTags = Array.isArray(s.categories)
            ? s.categories
            : typeof s.category === 'string' && s.category.trim()
              ? [s.category]
              : [];
          const categories = Array.from(
            new Set(
              rawTags
                .filter((tag): tag is string => typeof tag === 'string')
                .map((tag) => tag.trim())
                .filter(Boolean)
            )
          );
          return {
            id: typeof s.id === 'string' ? s.id : `section-${i}`,
            name: s.name as string,
            category: categories[0] ?? '',
            categories,
            sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : i,
            createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now(),
          };
        })
        .filter((s) => s.name && s.categories.length)
    : undefined;

  return {
    app: 'prompt-note',
    type: CLOUD_BACKUP_TYPE,
    version: CLOUD_BACKUP_VERSION,
    exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : '',
    cards: value.cards as PromptCard[],
    categories,
    ...(homeSections ? { homeSections } : {}),
    favoriteIds,
  };
}
