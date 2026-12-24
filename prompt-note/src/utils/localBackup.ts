import { CARD_STYLES, HEIGHT_PRESET_LABELS } from '../constants/cardStyles';
import { truncateTitle } from '../constants/limits';
import {
  CardHeightPreset,
  CardStyleConfig,
  CardStyleId,
  PromptCard,
  PromptCategory,
} from '../types/prompt';

export const LOCAL_BACKUP_TYPE = 'local-cards-backup';
export const LOCAL_BACKUP_VERSION = 1;
const MAX_BACKUP_TEXT_LENGTH = 5 * 1024 * 1024;

export interface LocalCardsBackup {
  app: 'prompt-note';
  type: typeof LOCAL_BACKUP_TYPE;
  version: typeof LOCAL_BACKUP_VERSION;
  exportedAt: string;
  cards: PromptCard[];
  favoriteIds: string[];
}

export type LocalBackupImportMode = 'merge' | 'replace';

export interface LocalBackupApplyResult {
  imported: number;
  skipped: number;
  conflicts: number;
  favorites: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStyleId(value: unknown): value is CardStyleId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CARD_STYLES, value);
}

function isHeightPreset(value: unknown): value is CardHeightPreset {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(HEIGHT_PRESET_LABELS, value)
  );
}

function normalizeCategories(value: unknown): PromptCategory[] {
  if (!Array.isArray(value)) return [];
  const result = new Set<string>();
  value.forEach((item) => {
    if (typeof item !== 'string') return;
    const name = item.trim();
    if (name) result.add(name);
  });
  return Array.from(result);
}

function normalizeVariableDefaults(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const result: Record<string, string> = {};
  Object.entries(value).forEach(([key, item]) => {
    if (typeof item === 'string') result[key] = item;
  });
  return Object.keys(result).length ? result : undefined;
}

function normalizeBackupCard(value: unknown, index: number): PromptCard {
  if (!isRecord(value)) {
    throw new Error(`第 ${index + 1} 张卡片格式不正确`);
  }

  const id = typeof value.id === 'string' ? value.id.trim() : '';
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const promptContent =
    typeof value.promptContent === 'string' ? value.promptContent.trim() : '';
  if (!id) throw new Error(`第 ${index + 1} 张卡片缺少 ID`);
  if (!title) throw new Error(`第 ${index + 1} 张卡片缺少标题`);
  if (!promptContent) throw new Error(`第 ${index + 1} 张卡片缺少提示词内容`);

  const now = Date.now();
  const createdAt = typeof value.createdAt === 'number' ? value.createdAt : now;
  const updatedAt = typeof value.updatedAt === 'number' ? value.updatedAt : createdAt;

  return {
    id,
    title: truncateTitle(title),
    description: typeof value.description === 'string' ? value.description.trim() : '',
    coverQuote:
      typeof value.coverQuote === 'string'
        ? value.coverQuote.trim()
        : truncateTitle(title),
    highlightText: typeof value.highlightText === 'string' ? value.highlightText : undefined,
    promptContent,
    categories: normalizeCategories(value.categories),
    styleId: isStyleId(value.styleId) ? value.styleId : 'lemon-note',
    heightPreset: isHeightPreset(value.heightPreset) ? value.heightPreset : 'standard',
    createdAt,
    updatedAt,
    isVisible: typeof value.isVisible === 'boolean' ? value.isVisible : true,
    isCustom: true,
    styleConfig: isRecord(value.styleConfig)
      ? (value.styleConfig as unknown as CardStyleConfig)
      : undefined,
    variableDefaults: normalizeVariableDefaults(value.variableDefaults),
    coverImage:
      typeof value.coverImage === 'string' &&
      /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(value.coverImage)
        ? value.coverImage
        : undefined,
    coverTone: value.coverTone === 'light' || value.coverTone === 'dark' ? value.coverTone : undefined,
    isRecommended: value.isRecommended === true,
  };
}

export function buildLocalBackup(cards: PromptCard[], favoriteIds: string[]): LocalCardsBackup {
  const normalizedCards = cards.map((card, index) => normalizeBackupCard(card, index));
  const ids = new Set(normalizedCards.map((card) => card.id));
  return {
    app: 'prompt-note',
    type: LOCAL_BACKUP_TYPE,
    version: LOCAL_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cards: normalizedCards,
    favoriteIds: Array.from(new Set(favoriteIds)).filter((id) => ids.has(id)),
  };
}

export function parseLocalBackup(text: string): LocalCardsBackup {
  if (!text || text.length > MAX_BACKUP_TEXT_LENGTH) {
    throw new Error('文件过大或为空，请选择小于 5MB 的备份文件');
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('不是有效的 JSON 文件');
  }

  if (!isRecord(data)) throw new Error('备份文件格式不正确');
  if (data.app !== 'prompt-note' || data.type !== LOCAL_BACKUP_TYPE) {
    throw new Error('这不是文龙AI提示词便签本地卡片备份文件');
  }
  if (data.version !== LOCAL_BACKUP_VERSION) {
    throw new Error(`不支持的备份版本：${String(data.version)}`);
  }
  if (!Array.isArray(data.cards) || !Array.isArray(data.favoriteIds)) {
    throw new Error('备份文件缺少 cards 或 favoriteIds');
  }

  const cards = data.cards.map((card, index) => normalizeBackupCard(card, index));
  const seenIds = new Set<string>();
  for (const card of cards) {
    if (seenIds.has(card.id)) throw new Error(`备份文件包含重复卡片 ID：${card.id}`);
    seenIds.add(card.id);
  }

  const favoriteIds = Array.from(
    new Set(data.favoriteIds.filter((id): id is string => typeof id === 'string'))
  ).filter((id) => seenIds.has(id));

  return {
    app: 'prompt-note',
    type: LOCAL_BACKUP_TYPE,
    version: LOCAL_BACKUP_VERSION,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    cards,
    favoriteIds,
  };
}

function createUniqueId(existing: Set<string>): string {
  let id = '';
  do {
    id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  } while (existing.has(id));
  return id;
}

export function applyLocalBackup(
  currentCards: PromptCard[],
  currentFavoriteIds: string[],
  backup: LocalCardsBackup,
  mode: LocalBackupImportMode
): {
  cards: PromptCard[];
  favoriteIds: string[];
  result: LocalBackupApplyResult;
} {
  if (mode === 'replace') {
    const ids = new Set(backup.cards.map((card) => card.id));
    return {
      cards: backup.cards,
      favoriteIds: backup.favoriteIds.filter((id) => ids.has(id)),
      result: {
        imported: backup.cards.length,
        skipped: 0,
        conflicts: 0,
        favorites: backup.favoriteIds.filter((id) => ids.has(id)).length,
      },
    };
  }

  const cards = [...currentCards];
  const existingIds = new Set(cards.map((card) => card.id));
  const idMap = new Map<string, string>();
  let imported = 0;
  let skipped = 0;
  let conflicts = 0;

  backup.cards.forEach((backupCard) => {
    if (!existingIds.has(backupCard.id)) {
      cards.push(backupCard);
      existingIds.add(backupCard.id);
      idMap.set(backupCard.id, backupCard.id);
      imported += 1;
      return;
    }

    const existing = cards.find((card) => card.id === backupCard.id)!;
    const same = JSON.stringify(normalizeBackupCard(existing, 0)) === JSON.stringify(backupCard);
    if (same) {
      idMap.set(backupCard.id, backupCard.id);
      skipped += 1;
      return;
    }

    const newId = createUniqueId(existingIds);
    cards.push({ ...backupCard, id: newId, createdAt: Date.now(), updatedAt: Date.now() });
    existingIds.add(newId);
    idMap.set(backupCard.id, newId);
    conflicts += 1;
    imported += 1;
  });

  const validIds = new Set(cards.map((card) => card.id));
  const favoriteIds = Array.from(
    new Set([
      ...currentFavoriteIds,
      ...backup.favoriteIds.map((id) => idMap.get(id) ?? id),
    ])
  ).filter((id) => validIds.has(id));

  return {
    cards,
    favoriteIds,
    result: {
      imported,
      skipped,
      conflicts,
      favorites: favoriteIds.length,
    },
  };
}
