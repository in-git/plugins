import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_PROMPTS } from './seed';
import type { PromptCard, CreatePromptPayload } from '../src/types/prompt';
import { countTitleChars, truncateTitle } from '../src/constants/limits';

const PORT = Number(process.env.API_PORT) || 3031;
const TITLE_MAX_LENGTH = 64;
// 封面图片以 WebP data URL（base64）存库，需低于单张卡片的图片长度上限
const MAX_COVER_IMAGE_LENGTH = 1_500_000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = process.env.PROMPTNOTE_DB_PATH
  ? path.resolve(process.env.PROMPTNOTE_DB_PATH)
  : path.join(DATA_DIR, 'promptnote.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS prompts (
    id              TEXT PRIMARY KEY,
    title           TEXT NOT NULL,
    description     TEXT NOT NULL,
    cover_quote     TEXT NOT NULL,
    highlight_text  TEXT,
    prompt_content  TEXT NOT NULL,
    categories      TEXT NOT NULL,
    style_id        TEXT NOT NULL,
    height_preset   TEXT NOT NULL,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER,
    is_visible      INTEGER NOT NULL DEFAULT 1,
    is_custom       INTEGER NOT NULL DEFAULT 0,
    owner_id        TEXT,
    style_config    TEXT,
    variable_defaults TEXT,
    cover_image     TEXT,
    cover_tone      TEXT,
    is_recommended  INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS favorites (
    user_id     TEXT NOT NULL,
    prompt_id   TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (user_id, prompt_id)
  );

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_presence (
    user_id      TEXT PRIMARY KEY,
    last_seen_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_tokens (
    token_hash TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_categories (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    user_id     TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    UNIQUE (user_id, name)
  );

  CREATE TABLE IF NOT EXISTS github_accounts (
    github_id  TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS home_sections (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    categories  TEXT NOT NULL DEFAULT '[]',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
  );
`);

// 兼容已有数据库：收藏改为按用户隔离（旧表只有全局卡片 ID，无法迁移归属，直接丢弃）
const favoriteColumns = db.prepare('PRAGMA table_info(favorites)').all() as unknown as { name: string }[];
if (favoriteColumns.some((c) => c.name === 'id') && !favoriteColumns.some((c) => c.name === 'user_id')) {
  db.exec(`
    DROP TABLE favorites;
    CREATE TABLE favorites (
      user_id    TEXT NOT NULL,
      prompt_id  TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, prompt_id)
    );
  `);
  console.log('[migrate] 已重建 favorites 表，收藏改为按用户隔离');
}

// 兼容已有数据库：补充 updated_at / is_visible / owner_id 列并回填
const promptColumns = db.prepare('PRAGMA table_info(prompts)').all() as unknown as { name: string }[];
const columnNames = new Set(promptColumns.map((c) => c.name));
if (!columnNames.has('updated_at')) {
  db.exec('ALTER TABLE prompts ADD COLUMN updated_at INTEGER');
  console.log('[migrate] 已添加 updated_at 列');
}
if (!columnNames.has('is_visible')) {
  db.exec('ALTER TABLE prompts ADD COLUMN is_visible INTEGER NOT NULL DEFAULT 1');
  console.log('[migrate] 已添加 is_visible 列');
}
if (!columnNames.has('style_config')) {
  db.exec('ALTER TABLE prompts ADD COLUMN style_config TEXT');
  console.log('[migrate] 已添加 style_config 列');
}
if (!columnNames.has('variable_defaults')) {
  db.exec('ALTER TABLE prompts ADD COLUMN variable_defaults TEXT');
  console.log('[migrate] 已添加 variable_defaults 列');
}
if (!columnNames.has('cover_image')) {
  db.exec('ALTER TABLE prompts ADD COLUMN cover_image TEXT');
  console.log('[migrate] 已添加 cover_image 列');
}
if (!columnNames.has('cover_tone')) {
  db.exec('ALTER TABLE prompts ADD COLUMN cover_tone TEXT');
  console.log('[migrate] 已添加 cover_tone 列');
}
if (!columnNames.has('owner_id')) {
  db.exec('ALTER TABLE prompts ADD COLUMN owner_id TEXT');
  console.log('[migrate] 已添加 owner_id 列，存量卡片归管理员所有');
}
if (!columnNames.has('is_recommended')) {
  db.exec('ALTER TABLE prompts ADD COLUMN is_recommended INTEGER NOT NULL DEFAULT 0');
  console.log('[migrate] 已添加 is_recommended 列');
}
db.exec('UPDATE prompts SET updated_at = created_at WHERE updated_at IS NULL');

// 历史数据中云端发布卡片被误标为 is_custom=1，统一归零：
// isCustom 只保留给浏览器本地卡片使用，数据库里的卡片一律不是“用户本地创建”
const legacyCustomCards = db.prepare('UPDATE prompts SET is_custom = 0 WHERE is_custom = 1').run();
if (legacyCustomCards.changes > 0) {
  console.log(`[migrate] 已将 ${legacyCustomCards.changes} 张云端卡片标记为非用户创建`);
}

// 存量标题超过 64 字时截断；若封面内容与原标题一致则同步截断，避免色块里重复出现旧长标题
const overlongTitles = db
  .prepare('SELECT id, title, cover_quote FROM prompts WHERE LENGTH(TRIM(title)) > ?')
  .all(TITLE_MAX_LENGTH) as { id: string; title: string; cover_quote: string | null }[];
if (overlongTitles.length) {
  const updateTitle = db.prepare('UPDATE prompts SET title = ?, cover_quote = ? WHERE id = ?');
  for (const row of overlongTitles) {
    const nextTitle = truncateTitle(row.title.trim());
    const nextCover = row.cover_quote?.trim() === row.title?.trim() ? nextTitle : row.cover_quote;
    updateTitle.run(nextTitle, nextCover, row.id);
  }
  console.log(`[migrate] 已将 ${overlongTitles.length} 个超长标题截断到 ${TITLE_MAX_LENGTH} 字`);
}

// 首页栏目：一个栏目可绑定多个标签（categories 为标签名 JSON 数组）
// category 字段保留为数组首元素，供尚未升级的旧版前端继续读取
const SECTION_CATEGORY_MAPPING: { id: string; name: string; tags: string[] }[] = [
  { id: 'section-design', name: '设计素材', tags: ['字体', '图标', '背景图'] },
  { id: 'section-dev', name: '电商海报', tags: ['海报/电商', '照片转换'] },
  { id: 'section-life', name: '人物IP', tags: ['人物/IP'] },
  { id: 'section-dev-tools', name: '开发工具', tags: ['编程开发'] },
  { id: 'section-visual', name: '视觉创作', tags: ['设计/AIGC', '视觉绘画'] },
  { id: 'section-life-guide', name: '生活百科', tags: ['生活科普', '医疔健康', '娱乐/其它'] },
];

// 解析栏目标签数组：兼容 JSON 字符串、字符串数组与单标签字符串
function parseSectionCategories(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseSectionCategories(parsed);
    } catch {
      // 非 JSON 内容按单个标签名处理
    }
    return [raw.trim()];
  }
  return [];
}

const sectionColumns = db.prepare('PRAGMA table_info(home_sections)').all() as unknown as {
  name: string;
}[];
const isFirstSectionMigration = !sectionColumns.some((column) => column.name === 'categories');
if (isFirstSectionMigration) {
  db.exec("ALTER TABLE home_sections ADD COLUMN categories TEXT NOT NULL DEFAULT '[]'");
  // 旧数据只有单个 category，转成单元素数组
  const legacySections = db
    .prepare('SELECT id, category FROM home_sections')
    .all() as unknown as { id: string; category: string }[];
  const updateLegacy = db.prepare('UPDATE home_sections SET categories = ? WHERE id = ?');
  for (const row of legacySections) {
    const legacyTag = row.category?.trim();
    updateLegacy.run(JSON.stringify(legacyTag ? [legacyTag] : []), row.id);
  }
  console.log(`[migrate] 已为首页栏目增加多标签字段，转换 ${legacySections.length} 个旧栏目`);
}

// 默认分类（与前端内置列表一致），首次启动时写入
const DEFAULT_CATEGORIES = [
  '写作创作',
  '编程开发',
  '效率办公',
  '产品设计',
  '视觉绘画',
  '学习研究',
];
const UNCATEGORIZED = '未分类';

const categoryCount = db.prepare('SELECT COUNT(*) AS count FROM categories').get() as {
  count: number;
};
if (categoryCount.count === 0) {
  const insertCategory = db.prepare(
    'INSERT INTO categories (id, name, sort_order, created_at) VALUES (?, ?, ?, ?)'
  );
  DEFAULT_CATEGORIES.forEach((name, index) => {
    insertCategory.run(`cat-${index + 1}`, name, index, Date.now());
  });
  console.log(`[seed] 已写入 ${DEFAULT_CATEGORIES.length} 个默认分类`);
}

// 一次性补全栏目与标签的归属关系（仅首次迁移时执行，之后完全由后台配置）
if (isFirstSectionMigration) {
  const knownTags = new Set(
    (db.prepare('SELECT name FROM categories').all() as unknown as { name: string }[]).map(
      (row) => row.name
    )
  );
  const existingSections = db
    .prepare(
      'SELECT id, name, categories, sort_order, created_at FROM home_sections ORDER BY sort_order, created_at'
    )
    .all() as unknown as {
    id: string;
    name: string;
    categories: string;
    sort_order: number;
    created_at: number;
  }[];
  const byId = new Map(existingSections.map((row) => [row.id, row]));
  const byName = new Map(existingSections.map((row) => [row.name, row]));
  const assigned = new Set<string>();
  for (const row of existingSections) {
    parseSectionCategories(row.categories).forEach((tag) => assigned.add(tag));
  }

  const updateSection = db.prepare(
    'UPDATE home_sections SET name = ?, category = ?, categories = ? WHERE id = ?'
  );
  const insertSection = db.prepare(
    'INSERT INTO home_sections (id, name, category, categories, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  let maxOrder = existingSections.reduce((max, row) => Math.max(max, row.sort_order), -1);
  let created = 0;
  let updated = 0;

  for (const mapping of SECTION_CATEGORY_MAPPING) {
    const tags = mapping.tags.filter((tag) => knownTags.has(tag));
    if (!tags.length) continue;
    const existing = byId.get(mapping.id) ?? byName.get(mapping.name);
    if (existing) {
      const current = parseSectionCategories(existing.categories);
      const merged = Array.from(new Set([...current, ...tags]));
      // 已有栏目已覆盖全部标签时不做改动
      if (merged.length === current.length) continue;
      updateSection.run(existing.name, merged[0], JSON.stringify(merged), existing.id);
      merged.forEach((tag) => assigned.add(tag));
      updated += 1;
    } else {
      maxOrder += 1;
      insertSection.run(mapping.id, mapping.name, tags[0], JSON.stringify(tags), maxOrder, Date.now());
      tags.forEach((tag) => assigned.add(tag));
      created += 1;
    }
  }
  console.log(
    `[migrate] 栏目标签补全完成：共 ${existingSections.length + created} 个栏目（新建 ${created} / 扩充 ${updated}）/ ${assigned.size} 个标签`
  );
}

// 首页栏目默认配置：全新数据库时按内置分类生成初始栏目
const DEFAULT_HOME_SECTIONS = [
  { id: 'section-writing', name: '写作办公', categories: ['写作创作', '效率办公'] },
  { id: 'section-dev', name: '编程开发', categories: ['编程开发'] },
  { id: 'section-product', name: '产品设计', categories: ['产品设计', '视觉绘画'] },
  { id: 'section-study', name: '学习研究', categories: ['学习研究'] },
];
const homeSectionCount = db.prepare('SELECT COUNT(*) AS count FROM home_sections').get() as {
  count: number;
};
if (homeSectionCount.count === 0) {
  const existingTagNames = new Set(
    (db.prepare('SELECT name FROM categories').all() as unknown as { name: string }[]).map(
      (row) => row.name
    )
  );
  const insertSection = db.prepare(
    'INSERT INTO home_sections (id, name, category, categories, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  let seeded = 0;
  DEFAULT_HOME_SECTIONS.forEach((section) => {
    const tags = section.categories.filter((tag) => existingTagNames.has(tag));
    if (!tags.length) return;
    insertSection.run(
      section.id,
      section.name,
      tags[0],
      JSON.stringify(tags),
      seeded,
      Date.now()
    );
    seeded += 1;
  });
  console.log(`[seed] 已写入 ${seeded} 个默认首页栏目`);
}

// 始终把兼容字段 category 同步为标签数组的首元素
const syncLegacySectionRows = db
  .prepare('SELECT id, category, categories FROM home_sections')
  .all() as unknown as { id: string; category: string; categories: string }[];
for (const row of syncLegacySectionRows) {
  const tags = parseSectionCategories(row.categories);
  const legacy = tags[0] ?? '';
  if (legacy !== row.category) {
    db.prepare('UPDATE home_sections SET category = ? WHERE id = ?').run(legacy, row.id);
  }
}

// 规范化卡片分类：去除空白与重复；存在真实分类时剔除「未分类」，无任何真实分类时保留一个「未分类」
function normalizeCardCategories(input: unknown): string[] {
  const raw = Array.isArray(input) ? input : [];
  const cleaned = Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
  const real = cleaned.filter((name) => name !== UNCATEGORIZED);
  return real.length > 0 ? real : [UNCATEGORIZED];
}

// 把卡片中某个分类名换成新名字（去重并规范化），供分类改名时同步卡片数据
// ownerId 传入时只同步该用户的卡片；不传则同步全部（后台分类改名）
function replaceCategoryInCards(oldName: string, newName: string, ownerId?: string): number {
  const rows = (
    ownerId
      ? db.prepare('SELECT id, categories FROM prompts WHERE owner_id = ?').all(ownerId)
      : db.prepare('SELECT id, categories FROM prompts').all()
  ) as { id: string; categories: string }[];
  const update = db.prepare('UPDATE prompts SET categories = ? WHERE id = ?');
  let affected = 0;
  for (const row of rows) {
    const cats = JSON.parse(row.categories) as string[];
    if (!cats.includes(oldName)) continue;
    const next = normalizeCardCategories(cats.map((c) => (c === oldName ? newName : c)));
    update.run(JSON.stringify(next), row.id);
    affected += 1;
  }
  return affected;
}

// 从卡片中移除某个分类：只有移除后没有任何分类时才保留「未分类」
function removeCategoryFromCards(oldName: string, ownerId?: string): number {
  const rows = (
    ownerId
      ? db.prepare('SELECT id, categories FROM prompts WHERE owner_id = ?').all(ownerId)
      : db.prepare('SELECT id, categories FROM prompts').all()
  ) as { id: string; categories: string }[];
  const update = db.prepare('UPDATE prompts SET categories = ? WHERE id = ?');
  let affected = 0;
  for (const row of rows) {
    const cats = JSON.parse(row.categories) as string[];
    if (!cats.includes(oldName)) continue;
    const next = normalizeCardCategories(cats.filter((c) => c !== oldName));
    update.run(JSON.stringify(next), row.id);
    affected += 1;
  }
  return affected;
}

// 同步首页栏目的标签绑定：分类改名 / 删除时，栏目里的标签也要跟着变
// transform 接收当前标签数组，返回新的标签数组；无变化则不写库
function updateSectionCategoryBinding(transform: (tags: string[]) => string[]): number {
  const rows = db
    .prepare('SELECT id, categories FROM home_sections')
    .all() as { id: string; categories: string }[];
  const update = db.prepare(
    'UPDATE home_sections SET category = ?, categories = ? WHERE id = ?'
  );
  let affected = 0;
  for (const row of rows) {
    const current = parseSectionCategories(row.categories);
    const next = Array.from(new Set(transform(current)));
    if (next.length === current.length && next.every((tag, index) => tag === current[index])) continue;
    update.run(next[0] ?? '', JSON.stringify(next), row.id);
    affected += 1;
  }
  return affected;
}

// 标签 → 栏目 的归属映射：一个标签只归属一个栏目，先出现的栏目的归属优先
function categorySectionMap(): Map<string, { id: string; name: string }> {
  const rows = db
    .prepare('SELECT id, name, categories FROM home_sections ORDER BY sort_order, created_at')
    .all() as { id: string; name: string; categories: string }[];
  const map = new Map<string, { id: string; name: string }>();
  for (const row of rows) {
    for (const tag of parseSectionCategories(row.categories)) {
      if (!map.has(tag)) map.set(tag, { id: row.id, name: row.name });
    }
  }
  return map;
}

// 把标签绑定到指定栏目：目标栏目追加该标签，其它栏目移除该标签（一个标签只属一个栏目）
function bindCategoryToSection(tag: string, sectionId: string): void {
  const rows = db
    .prepare('SELECT id, categories FROM home_sections')
    .all() as { id: string; categories: string }[];
  const update = db.prepare(
    'UPDATE home_sections SET category = ?, categories = ? WHERE id = ?'
  );
  for (const row of rows) {
    const current = parseSectionCategories(row.categories);
    const next =
      row.id === sectionId
        ? Array.from(new Set([...current, tag]))
        : current.filter((item) => item !== tag);
    if (next.length === current.length && next.every((item, index) => item === current[index])) continue;
    update.run(next[0] ?? '', JSON.stringify(next), row.id);
  }
}

// 首次启动：把内置 12 张卡片写入数据库（已存在则跳过，不覆盖用户数据）
const countRow = db.prepare('SELECT COUNT(*) AS count FROM prompts').get() as { count: number };
if (countRow.count === 0) {
  const insert = db.prepare(`
    INSERT INTO prompts
      (id, title, description, cover_quote, highlight_text, prompt_content,
       categories, style_id, height_preset, created_at, updated_at, is_visible, is_custom)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)
  `);
  for (const p of INITIAL_PROMPTS) {
    insert.run(
      p.id,
      p.title,
      p.description,
      p.coverQuote,
      p.highlightText ?? null,
      p.promptContent,
      JSON.stringify(p.categories),
      p.styleId,
      p.heightPreset,
      p.createdAt,
      p.createdAt
    );
  }
  console.log(`[seed] 已写入 ${INITIAL_PROMPTS.length} 张内置卡片`);
}

interface PromptRow {
  id: string;
  title: string;
  description: string;
  cover_quote: string;
  highlight_text: string | null;
  prompt_content: string;
  categories: string;
  style_id: string;
  height_preset: string;
  created_at: number;
  updated_at: number | null;
  is_visible: number;
  is_custom: number;
  owner_id: string | null;
  style_config: string | null;
  variable_defaults: string | null;
  cover_image: string | null;
  cover_tone: string | null;
  is_recommended: number;
}

function parseJsonOrNull<T>(value: string | null): T | undefined {
  if (!value) return undefined;
  try {
    return JSON.parse(value) as T;
  } catch {
    return undefined;
  }
}

function rowToCard(row: PromptRow, favoriteIds: Set<string>): PromptCard & { isFavorite: boolean } {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    coverQuote: row.cover_quote,
    highlightText: row.highlight_text ?? undefined,
    promptContent: row.prompt_content,
    categories: normalizeCardCategories(JSON.parse(row.categories)),
    styleId: row.style_id as PromptCard['styleId'],
    heightPreset: row.height_preset as PromptCard['heightPreset'],
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
    isVisible: Boolean(row.is_visible),
    isCustom: Boolean(row.is_custom),
    ownerId: row.owner_id,
    styleConfig: parseJsonOrNull<PromptCard['styleConfig']>(row.style_config),
    variableDefaults: parseJsonOrNull<Record<string, string>>(row.variable_defaults),
    coverImage: row.cover_image ?? undefined,
    coverTone: row.cover_tone === 'light' || row.cover_tone === 'dark' ? row.cover_tone : undefined,
    isRecommended: Boolean(row.is_recommended),
    isFavorite: favoriteIds.has(row.id),
  };
}

// ===== 鉴权（管理员 + 普通用户） =====
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 管理员 12 小时
const USER_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 普通用户 30 天
const ADMIN_USERNAME = process.env.ADMIN_USERNAME?.trim() || 'admin0614';
const ADMIN_PASSWORD = process.env.ADMIN_PASSCODE?.trim() || '123456';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHash] = stored.split(':');
  if (!salt || !expectedHash) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

interface AuthUser {
  id: string;
  username: string;
}

type UserRequest = express.Request & { user?: AuthUser };

function checkAdminCredentials(username: string, password: string): boolean {
  const usernameOk = safeEqual(username, ADMIN_USERNAME);
  const passwordOk = safeEqual(password, ADMIN_PASSWORD);
  return usernameOk && passwordOk;
}

function issueAdminToken(): string {
  const token = generateToken();
  const now = Date.now();
  db.prepare(
    'INSERT INTO admin_tokens (token_hash, created_at, expires_at) VALUES (?, ?, ?)'
  ).run(hashToken(token), now, now + TOKEN_TTL_MS);
  return token;
}

function isAdminTokenValid(token: string | null): boolean {
  if (!token) return false;
  const row = db
    .prepare('SELECT expires_at FROM admin_tokens WHERE token_hash = ?')
    .get(hashToken(token)) as { expires_at: number } | undefined;
  if (!row) return false;
  if (row.expires_at <= Date.now()) {
    db.prepare('DELETE FROM admin_tokens WHERE token_hash = ?').run(hashToken(token));
    return false;
  }
  return true;
}

function issueUserToken(userId: string): string {
  const token = generateToken();
  const now = Date.now();
  db.prepare(
    'INSERT INTO user_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(hashToken(token), userId, now, now + USER_TOKEN_TTL_MS);
  return token;
}

function getUserByToken(token: string | null): AuthUser | null {
  if (!token) return null;
  const row = db
    .prepare(`
      SELECT u.id AS id, u.username AS username
      FROM user_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = ? AND t.expires_at > ?
    `)
    .get(hashToken(token), Date.now()) as AuthUser | undefined;
  return row ?? null;
}

function extractToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const fromHeader = header.slice(7).trim();
    if (fromHeader) return fromHeader;
  }
  // 发布网关会覆盖 Authorization 头；前端同时把 token 放进 query，这里作为兜底
  const fromQuery = req.query?.token;
  if (typeof fromQuery === 'string' && fromQuery.trim()) return fromQuery.trim();
  return null;
}

/** 记录用户最近活跃时间；在线统计用它判断“最近 2 分钟有活动” */
const ONLINE_WINDOW_MS = 2 * 60 * 1000;
function touchPresence(userId: string): void {
  db.prepare(`
    INSERT INTO user_presence (user_id, last_seen_at) VALUES (?, ?)
    ON CONFLICT(user_id) DO UPDATE SET last_seen_at = excluded.last_seen_at
  `).run(userId, Date.now());
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!isAdminTokenValid(extractToken(req))) {
    res.status(401).json({ error: '需要管理员登录，请先登录后台。' });
    return;
  }
  next();
}

function requireUser(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const user = getUserByToken(extractToken(req));
  if (!user) {
    res.status(401).json({ error: '登录已失效，请重新登录。' });
    return;
  }
  (req as UserRequest).user = user;
  touchPresence(user.id);
  next();
}

const app = express();

// ===== 本机 / 局域网地址识别 =====
// 局域网测试时前端可能直接访问本机 API（如 http://192.168.31.156:3031），
// 这些来源要按“本地开发”处理，否则会被误判成线上环境（回调地址、鉴权配置都会走错分支）。
/** 从 host 头或 URL 中取出主机名（去掉端口，支持 IPv6 方括号写法） */
function hostnameOf(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end === -1 ? trimmed.slice(1) : trimmed.slice(1, end);
  }
  const colon = trimmed.indexOf(':');
  return colon === -1 ? trimmed : trimmed.slice(0, colon);
}

/** 是否为内网地址：10.x / 172.16-31.x / 192.168.x / 169.254.x 以及 .local 主机名 */
function isPrivateHostname(hostname: string): boolean {
  const host = hostnameOf(hostname);
  if (!host) return false;
  if (host.endsWith('.local')) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  const second = /^172\.(\d{1,3})\./.exec(host);
  return second ? Number(second[1]) >= 16 && Number(second[1]) <= 31 : false;
}

/** 是否为本机地址：localhost / 127.0.0.1 / ::1 */
function isLoopbackHostname(hostname: string): boolean {
  const host = hostnameOf(hostname);
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

/** 是否为本地来源（本机或局域网） */
function isLocalHostOrPrivate(hostname: string): boolean {
  return isLoopbackHostname(hostname) || isPrivateHostname(hostname);
}

/** 解析浏览器来源（Origin 头）的主机名 */
function originHostname(req: express.Request): string {
  const origin = req.headers.origin || '';
  if (!origin) return '';
  try {
    return hostnameOf(new URL(origin).hostname);
  } catch {
    return '';
  }
}

/**
 * 判定请求落在哪个环境时，以 Host 头（API 自身地址）为准、Origin 兜底：
 * 本机 API 被局域网 IP 直连时 Host 是内网 IP → 本地环境；
 * 线上网关转发时 Host 是线上域名 → 线上环境（哪怕调用方在局域网内）。
 */
function requestHostname(req: express.Request): string {
  const host = hostnameOf(req.headers.host || '');
  return host || originHostname(req);
}

// 浏览器扩展的 iframe 来自 chrome-extension:// 源，局域网测试的前端来自内网 IP，均需允许跨源访问
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedLocalOrigin = origin ? isLocalHostOrPrivate(originHostname(req)) : false;
  if (origin && (allowedLocalOrigin || origin.startsWith('chrome-extension://'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// 备份导入会一次性提交全部卡片（含 base64 封面），上限需高于前端 20MB 备份文件限制
app.use(express.json({ limit: '25mb' }));

// 清理过期会话（启动 + 每小时）
const cleanExpiredTokens = () => {
  const now = Date.now();
  db.prepare('DELETE FROM admin_tokens WHERE expires_at <= ?').run(now);
  db.prepare('DELETE FROM user_tokens WHERE expires_at <= ?').run(now);
};
cleanExpiredTokens();
setInterval(cleanExpiredTokens, 60 * 60 * 1000).unref();

// 后台鉴权状态（管理员账号固定，不再需要首次初始化）
app.get('/api/admin/status', (req, res) => {
  res.json({ authenticated: isAdminTokenValid(extractToken(req)) });
});

// 管理员登录：用户名 + 密码
app.post('/api/admin/login', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: '请输入管理员账号和密码。' });
    return;
  }
  if (!checkAdminCredentials(username, password)) {
    res.status(401).json({ error: '管理员账号或密码不正确。' });
    return;
  }
  res.json({ token: issueAdminToken() });
});

// 管理员登出
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = extractToken(req);
  if (token) db.prepare('DELETE FROM admin_tokens WHERE token_hash = ?').run(hashToken(token));
  res.json({ ok: true });
});

// ===== 普通用户注册 / 登录 =====
const USERNAME_PATTERN = /^[A-Za-z0-9]{3,12}$/;

function normalizeUsername(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

// 注册成功即签发 token，前端直接视为登录
app.post('/api/auth/register', (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!USERNAME_PATTERN.test(username)) {
    res.status(400).json({ error: '用户名需为 3–12 位字母或数字。' });
    return;
  }
  if (password.length < 4) {
    res.status(400).json({ error: '密码至少需要 4 位。' });
    return;
  }
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    res.status(409).json({ error: '该用户名已被注册。' });
    return;
  }
  const id = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  db.prepare(
    'INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'
  ).run(id, username, hashPassword(password), Date.now());
  res.status(201).json({ token: issueUserToken(id), user: { id, username } });
});

app.post('/api/auth/login', (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: '请输入用户名和密码。' });
    return;
  }
  const row = db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(username) as { id: string; username: string; password_hash: string } | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: '用户名或密码不正确。' });
    return;
  }
  res.json({ token: issueUserToken(row.id), user: { id: row.id, username: row.username } });
});

app.get('/api/auth/me', requireUser, (req, res) => {
  res.json({ user: (req as UserRequest).user });
});

app.post('/api/auth/logout', requireUser, (req, res) => {
  const token = extractToken(req);
  if (token) db.prepare('DELETE FROM user_tokens WHERE token_hash = ?').run(hashToken(token));
  res.json({ ok: true });
});

// ===== GitHub OAuth 登录（Authorization Code Flow） =====
// GitHub OAuth App 的回调地址只能精确匹配一个，故线上与本地开发各自使用一套应用配置。
interface GithubOAuthConfig {
  clientId: string;
  clientSecret: string;
  callbackUrl: string;
}

const GITHUB_PROD_CONFIG: GithubOAuthConfig = {
  clientId: process.env.GITHUB_CLIENT_ID?.trim() || '',
  clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() || '',
  callbackUrl: process.env.GITHUB_CALLBACK_URL?.trim() || 'https://mx2d.cn/prompt-note/',
};
// 本地开发用单独的 OAuth App（Authorization callback URL 填 http://localhost:3030/）
const GITHUB_DEV_CONFIG: GithubOAuthConfig = {
  clientId: process.env.GITHUB_DEV_CLIENT_ID?.trim() || '',
  clientSecret: process.env.GITHUB_DEV_CLIENT_SECRET?.trim() || '',
  callbackUrl: process.env.GITHUB_DEV_CALLBACK_URL?.trim() || 'http://localhost:3030/',
};
const GITHUB_STATE_TTL_MS = 10 * 60 * 1000;
const GITHUB_API_TIMEOUT_MS = 10_000;

function githubEnabled(config: GithubOAuthConfig): boolean {
  return Boolean(config.clientId && config.clientSecret);
}

function isLocalGithubRequest(req: express.Request): boolean {
  // 本机（localhost/127.0.0.1）与局域网 IP 都属于本地开发环境，
  // 否则局域网访问会误用线上配置，回调被指向线上站点导致登录失败。
  return isLocalHostOrPrivate(requestHostname(req));
}

function githubConfigFor(req: express.Request): GithubOAuthConfig {
  return isLocalGithubRequest(req) ? GITHUB_DEV_CONFIG : GITHUB_PROD_CONFIG;
}

function sanitizeRedirect(value: string): string {
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '';
}

/** state 使用对应配置的 clientSecret 做 HMAC 签名，防 CSRF，并绑定 client_id 与 callback_url */
function signGithubState(
  config: GithubOAuthConfig,
  payload: { nonce: string; exp: number; redirect: string }
): string {
  const body = Buffer.from(
    JSON.stringify({ ...payload, cid: config.clientId, cb: config.callbackUrl })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', config.clientSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyGithubState(state: string, config: GithubOAuthConfig): { redirect: string } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.clientSecret)
    .update(body)
    .digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      exp?: unknown;
      redirect?: unknown;
      cid?: unknown;
      cb?: unknown;
    };
    if (
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      parsed.cid !== config.clientId ||
      parsed.cb !== config.callbackUrl
    ) {
      return null;
    }
    return {
      redirect:
        typeof parsed.redirect === 'string' && sanitizeRedirect(parsed.redirect)
          ? parsed.redirect
          : '/myprompts',
    };
  } catch {
    return null;
  }
}

function createGithubUser(login: string): AuthUser {
  const base = login.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'github';
  let username = base;
  let suffix = 1;
  while (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    const tail = `-${suffix++}`;
    username = `${base.slice(0, 24 - tail.length)}${tail}`;
  }
  const id = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  // password_hash 使用不可通过 verifyPassword 校验的标记，GitHub 用户只能用 OAuth 登录
  db.prepare(
    'INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'
  ).run(id, username, 'github-oauth', Date.now());
  return { id, username };
}

// 生成 GitHub 授权地址
app.get('/api/auth/github/url', (req, res) => {
  const config = githubConfigFor(req);
  if (!githubEnabled(config)) {
    res.status(503).json({ error: 'GitHub 登录暂未配置，请联系管理员。' });
    return;
  }
  const redirect =
    sanitizeRedirect(typeof req.query.redirect === 'string' ? req.query.redirect : '') ||
    '/';
  const state = signGithubState(config, {
    nonce: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + GITHUB_STATE_TTL_MS,
    redirect,
  });
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.callbackUrl);
  url.searchParams.set('scope', 'read:user');
  // 强制 GitHub 显示账号选择页：浏览器同时登录多个 GitHub 账号时，
  // 避免默认用错账号授权（换账号登录时尤其是局域网多设备场景）。
  url.searchParams.set('prompt', 'select_account');
  url.searchParams.set('state', state);
  res.json({ url: url.toString() });
});

// 用 GitHub 回调的 code 换取 access_token，映射到本地用户并签发本项目 token
app.post('/api/auth/github/exchange', async (req, res) => {
  const config = githubConfigFor(req);
  if (!githubEnabled(config)) {
    res.status(503).json({ error: 'GitHub 登录暂未配置，请联系管理员。' });
    return;
  }
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
  const verified = verifyGithubState(state, config);
  if (!code || !verified) {
    res.status(400).json({ error: 'GitHub 授权已失效，请重新登录。' });
    return;
  }
  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'prompt-note',
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.callbackUrl,
      }),
      signal: AbortSignal.timeout(GITHUB_API_TIMEOUT_MS),
    });
    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!tokenResponse.ok || !tokenData.access_token) {
      res.status(401).json({ error: tokenData.error_description || 'GitHub 授权失败，请重新登录。' });
      return;
    }

    const profileResponse = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'prompt-note',
      },
      signal: AbortSignal.timeout(GITHUB_API_TIMEOUT_MS),
    });
    if (!profileResponse.ok) {
      res.status(502).json({ error: '获取 GitHub 用户信息失败，请稍后重试。' });
      return;
    }
    const profile = (await profileResponse.json()) as { id?: number; login?: string };
    if (typeof profile.id !== 'number' || typeof profile.login !== 'string' || !profile.login) {
      res.status(502).json({ error: 'GitHub 用户信息不完整，请稍后重试。' });
      return;
    }
    const githubId = String(profile.id);

    let user = db
      .prepare(`
        SELECT u.id AS id, u.username AS username
        FROM github_accounts g JOIN users u ON u.id = g.user_id
        WHERE g.github_id = ?
      `)
      .get(githubId) as AuthUser | undefined;

    if (!user) {
      user = createGithubUser(profile.login);
      db.prepare(
        'INSERT INTO github_accounts (github_id, user_id, created_at) VALUES (?, ?, ?)'
      ).run(githubId, user.id, Date.now());
    }

    res.json({ token: issueUserToken(user.id), user, redirect: verified.redirect });
  } catch (err) {
    console.error('[github-oauth]', err);
    res.status(502).json({ error: 'GitHub 登录服务暂时不可用，请稍后重试。' });
  }
});

// 心跳：前端定时调用以刷新在线状态；requireUser 会自动刷新活跃时间
app.post('/api/ping', requireUser, (_req, res) => {
  res.json({ ok: true });
});

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// ===== 用户统计（管理员） =====
interface TrendPoint {
  date: string;
  newUsers: number;
  activeUsers: number;
  favorites: number;
  userCards: number;
}

interface StatsUserRow {
  id: string;
  username: string;
  online: boolean;
  lastSeenAt: number | null;
  favoriteCount: number;
  cardCount: number;
}

/** 把按天分组的 SQL 结果收敛成 date -> count 映射 */
function countByDay(rows: { d: string; c: number }[]): Map<string, number> {
  return new Map(rows.map((row) => [row.d, row.c]));
}

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const days = req.query.days === '30' ? 30 : 7;
  const now = Date.now();

  // 以本地零点为基准，覆盖今天在内的最近 N 天
  const localMidnight = new Date(now);
  localMidnight.setHours(0, 0, 0, 0);
  const start = localMidnight.getTime() - (days - 1) * 24 * 60 * 60 * 1000;

  const dayKeys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(localMidnight.getTime() - i * 24 * 60 * 60 * 1000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dayKeys.push(`${yyyy}-${mm}-${dd}`);
  }

  const onlineRow = db
    .prepare(`
      SELECT COUNT(*) AS c FROM user_presence p
      WHERE p.last_seen_at > ?
        AND EXISTS (
          SELECT 1 FROM user_tokens t
          WHERE t.user_id = p.user_id AND t.expires_at > ?
        )
    `)
    .get(now - ONLINE_WINDOW_MS, now) as { c: number };

  const totalUsersRow = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
  const newUsersRow = db
    .prepare('SELECT COUNT(*) AS c FROM users WHERE created_at >= ?')
    .get(start) as { c: number };
  const activeUsersRow = db
    .prepare('SELECT COUNT(DISTINCT user_id) AS c FROM user_tokens WHERE created_at >= ?')
    .get(start) as { c: number };
  const favoritesRow = db
    .prepare('SELECT COUNT(*) AS c FROM favorites WHERE created_at >= ? AND user_id != ?')
    .get(start, ADMIN_FAVORITE_USER_ID) as { c: number };
  const userCardsRow = db
    .prepare('SELECT COUNT(*) AS c FROM prompts WHERE owner_id IS NOT NULL AND created_at >= ?')
    .get(start) as { c: number };

  const newUsersByDay = countByDay(
    db
      .prepare(
        `SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS d, COUNT(*) AS c
         FROM users WHERE created_at >= ? GROUP BY d`
      )
      .all(start) as { d: string; c: number }[]
  );
  const activeByDay = countByDay(
    db
      .prepare(
        `SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS d, COUNT(DISTINCT user_id) AS c
         FROM user_tokens WHERE created_at >= ? GROUP BY d`
      )
      .all(start) as { d: string; c: number }[]
  );
  const favoritesByDay = countByDay(
    db
      .prepare(
        `SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS d, COUNT(*) AS c
         FROM favorites WHERE created_at >= ? AND user_id != ? GROUP BY d`
      )
      .all(start, ADMIN_FAVORITE_USER_ID) as { d: string; c: number }[]
  );
  const userCardsByDay = countByDay(
    db
      .prepare(
        `SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS d, COUNT(*) AS c
         FROM prompts WHERE owner_id IS NOT NULL AND created_at >= ? GROUP BY d`
      )
      .all(start) as { d: string; c: number }[]
  );

  const trend: TrendPoint[] = dayKeys.map((date) => ({
    date,
    newUsers: newUsersByDay.get(date) ?? 0,
    activeUsers: activeByDay.get(date) ?? 0,
    favorites: favoritesByDay.get(date) ?? 0,
    userCards: userCardsByDay.get(date) ?? 0,
  }));

  const userRows = db
    .prepare(`
      SELECT u.id AS id, u.username AS username, p.last_seen_at AS last_seen_at,
        (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count,
        (SELECT COUNT(*) FROM prompts pr WHERE pr.owner_id = u.id) AS card_count
      FROM users u
      LEFT JOIN user_presence p ON p.user_id = u.id
      ORDER BY p.last_seen_at IS NULL, p.last_seen_at DESC
    `)
    .all() as {
    id: string;
    username: string;
    last_seen_at: number | null;
    favorite_count: number;
    card_count: number;
  }[];

  const users: StatsUserRow[] = userRows.map((row) => ({
    id: row.id,
    username: row.username,
    online: row.last_seen_at !== null && row.last_seen_at > now - ONLINE_WINDOW_MS,
    lastSeenAt: row.last_seen_at,
    favoriteCount: row.favorite_count,
    cardCount: row.card_count,
  }));

  res.json({
    days,
    online: onlineRow.c,
    totalUsers: totalUsersRow.c,
    newUsers: newUsersRow.c,
    activeUsers: activeUsersRow.c,
    favorites: favoritesRow.c,
    userCards: userCardsRow.c,
    trend,
    users,
  });
});

// ===== 分类管理 =====

interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
  created_at: number;
}

interface UserCategoryRow extends CategoryRow {
  user_id: string;
}

function categoryUsage(name: string): number {
  // 后台列表只显示管理员卡片，统计口径需与之一致，不能把用户自建卡片算进来
  const rows = db
    .prepare('SELECT categories FROM prompts WHERE owner_id IS NULL')
    .all() as { categories: string }[];
  return rows.filter((row) => (JSON.parse(row.categories) as string[]).includes(name)).length;
}

function normalizeCategoryName(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

// 读取分类（含使用数量与所属栏目），公开可读
app.get('/api/categories', (_req, res) => {
  const rows = db
    .prepare('SELECT id, name, sort_order, created_at FROM categories ORDER BY sort_order, created_at')
    .all() as unknown as CategoryRow[];
  const sectionMap = categorySectionMap();
  res.json(
    rows.map((row) => {
      const section = sectionMap.get(row.name);
      return {
        id: row.id,
        name: row.name,
        sortOrder: row.sort_order,
        createdAt: row.created_at,
        usageCount: categoryUsage(row.name),
        // 该标签归属的首页栏目（一个标签只属一个栏目）
        sectionId: section?.id ?? null,
        sectionName: section?.name ?? null,
      };
    })
  );
});

// 新增分类：可选同时把新标签绑定到某个首页栏目
app.post('/api/categories', requireAdmin, (req, res) => {
  const name = normalizeCategoryName(req.body?.name);
  if (!name) {
    res.status(400).json({ error: '分类名称不能为空。' });
    return;
  }
  if (name.length > 20) {
    res.status(400).json({ error: '分类名称不能超过 20 个字符。' });
    return;
  }
  if (db.prepare('SELECT id FROM categories WHERE name = ?').get(name)) {
    res.status(409).json({ error: '该分类已存在。' });
    return;
  }
  // 可选：新增时直接指定归属的首页栏目
  const sectionId =
    typeof req.body?.sectionId === 'string' ? req.body.sectionId.trim() : '';
  let sectionRow: HomeSectionRow | undefined;
  if (sectionId) {
    sectionRow = db.prepare('SELECT * FROM home_sections WHERE id = ?').get(sectionId) as
      | HomeSectionRow
      | undefined;
    if (!sectionRow) {
      res.status(400).json({ error: '所选栏目不存在，请刷新后重试。' });
      return;
    }
  }
  const maxOrder = (db.prepare('SELECT MAX(sort_order) AS max FROM categories').get() as {
    max: number | null;
  }).max ?? -1;
  const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO categories (id, name, sort_order, created_at) VALUES (?, ?, ?, ?)').run(
      id,
      name,
      maxOrder + 1,
      Date.now()
    );
    if (sectionRow) {
      // 新标签加入目标栏目；若它此前挂在别的栏目下则从原栏目移除
      bindCategoryToSection(name, sectionRow.id);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: error instanceof Error ? error.message : '添加失败' });
    return;
  }
  res.status(201).json({
    id,
    name,
    sortOrder: maxOrder + 1,
    usageCount: 0,
    sectionId: sectionRow?.id ?? null,
    sectionName: sectionRow?.name ?? null,
  });
});

// 调整分类标签顺序：接收完整 id 顺序，持久化到 sort_order
app.put('/api/categories/reorder', requireAdmin, (req, res) => {
  const ids: string[] = Array.isArray(req.body?.ids)
    ? (req.body.ids as unknown[]).filter((id): id is string => typeof id === 'string')
    : [];
  const existingIds = (db.prepare('SELECT id FROM categories').all() as { id: string }[]).map(
    (row) => row.id
  );
  const existingSet = new Set(existingIds);
  if (
    ids.length !== existingIds.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => existingSet.has(id))
  ) {
    res.status(400).json({ error: '分类标签顺序参数无效。' });
    return;
  }

  const update = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
  db.exec('BEGIN');
  try {
    ids.forEach((id, index) => update.run(index, id));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  res.json({ ok: true });
});

// 重命名分类：同步更新所有卡片上的标签
app.put('/api/categories/:id', requireAdmin, (req, res) => {
  const name = normalizeCategoryName(req.body?.name);
  if (!name) {
    res.status(400).json({ error: '分类名称不能为空。' });
    return;
  }
  if (name.length > 20) {
    res.status(400).json({ error: '分类名称不能超过 20 个字符。' });
    return;
  }
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id) as
    | CategoryRow
    | undefined;
  if (!row) {
    res.status(404).json({ error: '分类不存在。' });
    return;
  }
  const duplicate = db.prepare('SELECT id FROM categories WHERE name = ? AND id <> ?').get(name, row.id);
  if (duplicate) {
    res.status(409).json({ error: '该分类已存在。' });
    return;
  }
  if (row.name === name) {
    res.json({ ...row, usageCount: categoryUsage(name) });
    return;
  }
  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, row.id);
  const affected = replaceCategoryInCards(row.name, name);
  // 首页栏目里绑定的标签同步改名
  updateSectionCategoryBinding((tags) => tags.map((tag) => (tag === row.name ? name : tag)));
  res.json({ ...row, name, usageCount: affected });
});

// 删除分类：从卡片移除该标签，仅当卡片不再有任何分类时才保留「未分类」
app.delete('/api/categories/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id) as
    | CategoryRow
    | undefined;
  if (!row) {
    res.status(404).json({ error: '分类不存在。' });
    return;
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(row.id);
  const affected = removeCategoryFromCards(row.name);
  // 首页栏目里绑定的标签同步移除
  updateSectionCategoryBinding((tags) => tags.filter((tag) => tag !== row.name));
  res.json({ ok: true, affectedCards: affected });
});

// ===== 用户自定义分类（仅当前用户可见，互不影响） =====

function userCategoryUsage(userId: string, name: string): number {
  const rows = db
    .prepare('SELECT categories FROM prompts WHERE owner_id = ?')
    .all(userId) as { categories: string }[];
  return rows.filter((row) => (JSON.parse(row.categories) as string[]).includes(name)).length;
}

// 禁止同名：既不能与全局分类重名，也不能与本人已有分类重名（重命名时允许保持原名）
function isUserCategoryNameTaken(userId: string, name: string, excludeId?: string): boolean {
  if (db.prepare('SELECT id FROM categories WHERE name = ?').get(name)) return true;
  const own = excludeId
    ? db
        .prepare('SELECT id FROM user_categories WHERE user_id = ? AND name = ? AND id <> ?')
        .get(userId, name, excludeId)
    : db.prepare('SELECT id FROM user_categories WHERE user_id = ? AND name = ?').get(userId, name);
  return Boolean(own);
}

function serializeUserCategory(row: UserCategoryRow) {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    usageCount: userCategoryUsage(row.user_id, row.name),
  };
}

app.get('/api/user/categories', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const rows = db
    .prepare('SELECT * FROM user_categories WHERE user_id = ? ORDER BY sort_order, created_at')
    .all(user.id) as unknown as UserCategoryRow[];
  res.json(rows.map(serializeUserCategory));
});

app.post('/api/user/categories', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const name = normalizeCategoryName(req.body?.name);
  if (!name) {
    res.status(400).json({ error: '分类名称不能为空。' });
    return;
  }
  if (name.length > 20) {
    res.status(400).json({ error: '分类名称不能超过 20 个字符。' });
    return;
  }
  if (name === UNCATEGORIZED) {
    res.status(400).json({ error: '该名称不可用作分类。' });
    return;
  }
  if (isUserCategoryNameTaken(user.id, name)) {
    res.status(409).json({ error: '该分类已存在。' });
    return;
  }
  const maxOrder = (db.prepare('SELECT MAX(sort_order) AS max FROM user_categories WHERE user_id = ?').get(user.id) as {
    max: number | null;
  }).max ?? -1;
  const id = `user-cat-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const sortOrder = maxOrder + 1;
  db.prepare(
    'INSERT INTO user_categories (id, name, user_id, sort_order, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, name, user.id, sortOrder, Date.now());
  res.status(201).json({ id, name, sortOrder, usageCount: 0 });
});

// 调整本人分类顺序：接收完整 id 顺序，持久化到 sort_order
app.put('/api/user/categories/reorder', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const ids: string[] = Array.isArray(req.body?.ids)
    ? (req.body.ids as unknown[]).filter((id): id is string => typeof id === 'string')
    : [];
  const existingIds = (
    db.prepare('SELECT id FROM user_categories WHERE user_id = ?').all(user.id) as { id: string }[]
  ).map((row) => row.id);
  const existingSet = new Set(existingIds);
  if (
    ids.length !== existingIds.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => existingSet.has(id))
  ) {
    res.status(400).json({ error: '分类顺序参数无效。' });
    return;
  }

  const update = db.prepare('UPDATE user_categories SET sort_order = ? WHERE id = ? AND user_id = ?');
  db.exec('BEGIN');
  try {
    ids.forEach((id, index) => update.run(index, id, user.id));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  res.json({ ok: true });
});

app.put('/api/user/categories/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const name = normalizeCategoryName(req.body?.name);
  if (!name) {
    res.status(400).json({ error: '分类名称不能为空。' });
    return;
  }
  if (name.length > 20) {
    res.status(400).json({ error: '分类名称不能超过 20 个字符。' });
    return;
  }
  if (name === UNCATEGORIZED) {
    res.status(400).json({ error: '该名称不可用作分类。' });
    return;
  }
  const row = db
    .prepare('SELECT * FROM user_categories WHERE id = ? AND user_id = ?')
    .get(req.params.id, user.id) as UserCategoryRow | undefined;
  if (!row) {
    res.status(404).json({ error: '分类不存在。' });
    return;
  }
  if (isUserCategoryNameTaken(user.id, name, row.id)) {
    res.status(409).json({ error: '该分类已存在。' });
    return;
  }
  if (row.name === name) {
    res.json(serializeUserCategory(row));
    return;
  }
  db.prepare('UPDATE user_categories SET name = ? WHERE id = ?').run(name, row.id);
  replaceCategoryInCards(row.name, name, user.id);
  res.json(serializeUserCategory({ ...row, name }));
});

app.delete('/api/user/categories/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const row = db
    .prepare('SELECT * FROM user_categories WHERE id = ? AND user_id = ?')
    .get(req.params.id, user.id) as UserCategoryRow | undefined;
  if (!row) {
    res.status(404).json({ error: '分类不存在。' });
    return;
  }
  db.prepare('DELETE FROM user_categories WHERE id = ?').run(row.id);
  const affected = removeCategoryFromCards(row.name, user.id);
  res.json({ ok: true, affectedCards: affected });
});

// 读取卡片：scope=discover 前台广场（仅可见的管理员卡片）；scope=admin 后台全部管理员卡片；scope=mine 当前用户卡片
app.get('/api/prompts', (req, res) => {
  const user = getUserByToken(extractToken(req));
  const favRows = user
    ? (db.prepare('SELECT prompt_id FROM favorites WHERE user_id = ?').all(user.id) as { prompt_id: string }[])
    : [];
  const favoriteIds = new Set(favRows.map((r) => r.prompt_id));

  const scope = typeof req.query.scope === 'string' ? req.query.scope : 'discover';
  if (scope === 'admin') {
    // 后台需要看到隐藏卡片并能重新操作，统计口径也与此一致
    if (!isAdminTokenValid(extractToken(req))) {
      res.status(401).json({ error: '需要管理员登录。' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM prompts WHERE owner_id IS NULL ORDER BY created_at DESC')
      .all() as unknown as PromptRow[];
    res.json(rows.map((row) => rowToCard(row, favoriteIds)));
    return;
  }
  if (scope === 'mine') {
    if (!user) {
      res.status(401).json({ error: '请先登录查看我的卡片。' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM prompts WHERE owner_id = ? ORDER BY created_at DESC')
      .all(user.id) as unknown as PromptRow[];
    res.json(rows.map((row) => rowToCard(row, favoriteIds)));
    return;
  }

  const rows = db
    .prepare('SELECT * FROM prompts WHERE owner_id IS NULL AND is_visible = 1 ORDER BY created_at DESC')
    .all() as unknown as PromptRow[];
  res.json(rows.map((row) => rowToCard(row, favoriteIds)));
});

// 卡片字段校验（新建/编辑共用）
function validatePromptBody(body: CreatePromptPayload): string | null {
  const required: (keyof CreatePromptPayload)[] = [
    'title',
    'coverQuote',
    'promptContent',
  ];
  for (const field of required) {
    if (typeof body[field] !== 'string' || !(body[field] as string).trim()) {
      return `字段 ${field} 不能为空`;
    }
  }
  if (countTitleChars(body.title.trim()) > TITLE_MAX_LENGTH) {
    return `标题不能超过 ${TITLE_MAX_LENGTH} 个字符`;
  }
  const coverImage = body.coverImage;
  if (coverImage !== undefined && coverImage !== null && coverImage !== '') {
    if (typeof coverImage !== 'string' || !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(coverImage)) {
      return '封面图片格式无效，请重新上传';
    }
    if (coverImage.length > MAX_COVER_IMAGE_LENGTH) {
      return '封面图片过大，请压缩后重试';
    }
  }
  if (body.coverTone !== undefined && body.coverTone !== 'light' && body.coverTone !== 'dark') {
    return '封面明暗参数无效';
  }
  return null;
}

// 新建卡片：仅管理员可发布到发现广场
app.post('/api/prompts', requireAdmin, (req, res) => {
  const body = req.body as CreatePromptPayload;
  const invalid = validatePromptBody(body);
  if (invalid) {
    res.status(400).json({ error: invalid });
    return;
  }

  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = Date.now();

  db.prepare(`
    INSERT INTO prompts
      (id, title, description, cover_quote, highlight_text, prompt_content,
       categories, style_id, height_preset, created_at, updated_at, is_visible, is_custom,
       style_config, variable_defaults, cover_image, cover_tone, is_recommended)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.title.trim(),
    body.description?.trim() ?? '',
    body.coverQuote.trim(),
    body.highlightText?.trim() || null,
    body.promptContent.trim(),
    JSON.stringify(normalizeCardCategories(body.categories)),
    body.styleId ?? 'lemon-note',
    body.heightPreset ?? 'standard',
    createdAt,
    createdAt,
    body.isVisible === false ? 0 : 1,
    body.styleConfig ? JSON.stringify(body.styleConfig) : null,
    body.variableDefaults && Object.keys(body.variableDefaults).length
      ? JSON.stringify(body.variableDefaults)
      : null,
    body.coverImage || null,
    body.coverTone || null,
    body.isRecommended ? 1 : 0
  );

  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  res.status(201).json(rowToCard(row, new Set()));
});

// 普通用户新建卡片：卡片绑定到当前用户，不进入发现广场
app.post('/api/user/prompts', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const body = req.body as CreatePromptPayload;
  const invalid = validatePromptBody(body);
  if (invalid) {
    res.status(400).json({ error: invalid });
    return;
  }

  const id = `user-card-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = Date.now();
  db.prepare(`
    INSERT INTO prompts
      (id, title, description, cover_quote, highlight_text, prompt_content,
       categories, style_id, height_preset, created_at, updated_at, is_visible, is_custom,
       owner_id, style_config, variable_defaults, cover_image, cover_tone, is_recommended)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.title.trim(),
    body.description?.trim() ?? '',
    body.coverQuote.trim(),
    body.highlightText?.trim() || null,
    body.promptContent.trim(),
    JSON.stringify(normalizeCardCategories(body.categories)),
    body.styleId ?? 'lemon-note',
    body.heightPreset ?? 'standard',
    createdAt,
    createdAt,
    user.id,
    body.styleConfig ? JSON.stringify(body.styleConfig) : null,
    body.variableDefaults && Object.keys(body.variableDefaults).length
      ? JSON.stringify(body.variableDefaults)
      : null,
    body.coverImage || null,
    body.coverTone || null,
    body.isRecommended ? 1 : 0
  );

  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  res.status(201).json(rowToCard(row, new Set()));
});

// 普通用户编辑自己的卡片
app.put('/api/user/prompts/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const { id } = req.params;
  const body = req.body as CreatePromptPayload;
  const invalid = validatePromptBody(body);
  if (invalid) {
    res.status(400).json({ error: invalid });
    return;
  }
  const existing = db.prepare('SELECT owner_id FROM prompts WHERE id = ?').get(id) as
    | { owner_id: string | null }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  if (existing.owner_id !== user.id) {
    res.status(403).json({ error: '只能编辑自己创建的卡片' });
    return;
  }

  db.prepare(`
    UPDATE prompts SET
      title = ?, description = ?, cover_quote = ?, highlight_text = ?,
      prompt_content = ?, categories = ?, style_id = ?, height_preset = ?,
      style_config = ?, variable_defaults = ?, cover_image = ?, cover_tone = ?,
      is_recommended = ?, updated_at = ?
    WHERE id = ?
  `).run(
    body.title.trim(),
    body.description?.trim() ?? '',
    body.coverQuote.trim(),
    body.highlightText?.trim() || null,
    body.promptContent.trim(),
    JSON.stringify(normalizeCardCategories(body.categories)),
    body.styleId ?? 'lemon-note',
    body.heightPreset ?? 'standard',
    body.styleConfig ? JSON.stringify(body.styleConfig) : null,
    body.variableDefaults && Object.keys(body.variableDefaults).length
      ? JSON.stringify(body.variableDefaults)
      : null,
    body.coverImage || null,
    body.coverTone || null,
    body.isRecommended ? 1 : 0,
    Date.now(),
    id
  );

  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  const favIds = new Set(
    (db.prepare('SELECT prompt_id FROM favorites WHERE user_id = ?').all(user.id) as { prompt_id: string }[]).map(
      (r) => r.prompt_id
    )
  );
  res.json(rowToCard(row, favIds));
});

// 普通用户删除自己的卡片
app.delete('/api/user/prompts/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const { id } = req.params;
  const existing = db.prepare('SELECT owner_id FROM prompts WHERE id = ?').get(id) as
    | { owner_id: string | null }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  if (existing.owner_id !== user.id) {
    res.status(403).json({ error: '只能删除自己创建的卡片' });
    return;
  }
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND prompt_id = ?').run(user.id, id);
  db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  res.json({ ok: true });
});

// 编辑卡片（管理后台用）
app.put('/api/prompts/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const body = req.body as CreatePromptPayload;
  const invalid = validatePromptBody(body);
  if (invalid) {
    res.status(400).json({ error: invalid });
    return;
  }

  const exists = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }

  db.prepare(`
    UPDATE prompts SET
      title = ?, description = ?, cover_quote = ?, highlight_text = ?,
      prompt_content = ?, categories = ?, style_id = ?, height_preset = ?,
      style_config = ?, variable_defaults = ?, cover_image = ?, cover_tone = ?,
      is_recommended = ?, updated_at = ?
    WHERE id = ?
  `).run(
    body.title.trim(),
    body.description?.trim() ?? '',
    body.coverQuote.trim(),
    body.highlightText?.trim() || null,
    body.promptContent.trim(),
    JSON.stringify(normalizeCardCategories(body.categories)),
    body.styleId ?? 'lemon-note',
    body.heightPreset ?? 'standard',
    body.styleConfig ? JSON.stringify(body.styleConfig) : null,
    body.variableDefaults && Object.keys(body.variableDefaults).length
      ? JSON.stringify(body.variableDefaults)
      : null,
    body.coverImage || null,
    body.coverTone || null,
    body.isRecommended ? 1 : 0,
    Date.now(),
    id
  );

  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  const favIds = new Set<string>();
  res.json(rowToCard(row, favIds));
});

// 删除卡片（含其收藏记录）：数据库卡片一律仅管理员可删，本地卡片不经过此接口
app.delete('/api/prompts/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const row = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!row) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  db.prepare('DELETE FROM favorites WHERE prompt_id = ?').run(id);
  db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  res.json({ ok: true });
});

// 切换单张卡片在前台的显示状态
app.patch('/api/prompts/:id/visibility', requireAdmin, (req, res) => {
  const { id } = req.params;
  const visible = (req.body as { visible?: unknown })?.visible;
  if (typeof visible !== 'boolean') {
    res.status(400).json({ error: 'visible 必须为布尔值' });
    return;
  }
  const exists = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  db.prepare('UPDATE prompts SET is_visible = ?, updated_at = ? WHERE id = ?').run(
    visible ? 1 : 0,
    Date.now(),
    id
  );
  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  const favIds = new Set<string>();
  res.json(rowToCard(row, favIds));
});

// 切换单张卡片的首页推荐状态
app.patch('/api/prompts/:id/recommended', requireAdmin, (req, res) => {
  const { id } = req.params;
  const recommended = (req.body as { recommended?: unknown })?.recommended;
  if (typeof recommended !== 'boolean') {
    res.status(400).json({ error: 'recommended 必须为布尔值' });
    return;
  }
  const exists = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  db.prepare('UPDATE prompts SET is_recommended = ?, updated_at = ? WHERE id = ?').run(
    recommended ? 1 : 0,
    Date.now(),
    id
  );
  const row = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id) as unknown as PromptRow;
  res.json(rowToCard(row, new Set<string>()));
});

// 批量编辑：标签增删 / 显隐 / 推荐 / 删除
app.post('/api/prompts/bulk', requireAdmin, (req, res) => {
  const { ids, action, value } = req.body as {
    ids?: unknown;
    action?: unknown;
    value?: unknown;
  };
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every((id) => typeof id === 'string')) {
    res.status(400).json({ error: 'ids 必须为非空字符串数组' });
    return;
  }
  const now = Date.now();
  const idList = ids as string[];

  if (action === 'addCategories' || action === 'removeCategories') {
    if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) {
      res.status(400).json({ error: 'value 必须为字符串数组' });
      return;
    }
    const target = value as string[];
    const select = db.prepare('SELECT id, categories FROM prompts WHERE id = ?');
    const update = db.prepare('UPDATE prompts SET categories = ?, updated_at = ? WHERE id = ?');
    let affected = 0;
    for (const id of idList) {
      const row = select.get(id) as { id: string; categories: string } | undefined;
      if (!row) continue;
      const cats = JSON.parse(row.categories) as string[];
      const next =
        action === 'addCategories'
          ? Array.from(new Set([...cats, ...target]))
          : cats.filter((c) => !target.includes(c));
      update.run(JSON.stringify(normalizeCardCategories(next)), now, id);
      affected += 1;
    }
    res.json({ ok: true, affected });
    return;
  }

  if (action === 'setVisible' || action === 'setRecommended') {
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'value 必须为布尔值' });
      return;
    }
    const column = action === 'setVisible' ? 'is_visible' : 'is_recommended';
    const update = db.prepare(`UPDATE prompts SET ${column} = ?, updated_at = ? WHERE id = ?`);
    let affected = 0;
    for (const id of idList) {
      const result = update.run(value ? 1 : 0, now, id);
      affected += Number(result.changes);
    }
    res.json({ ok: true, affected });
    return;
  }

  if (action === 'delete') {
    const deleteFav = db.prepare('DELETE FROM favorites WHERE prompt_id = ?');
    const deletePrompt = db.prepare('DELETE FROM prompts WHERE id = ?');
    let affected = 0;
    for (const id of idList) {
      deleteFav.run(id);
      affected += Number(deletePrompt.run(id).changes);
    }
    res.json({ ok: true, affected });
    return;
  }

  res.status(400).json({ error: '不支持的 action' });
});

interface HomeSectionRow {
  id: string;
  name: string;
  category: string;
  categories: string;
  sort_order: number;
  created_at: number;
}

function rowToHomeSection(row: HomeSectionRow) {
  const categories = parseSectionCategories(row.categories);
  return {
    id: row.id,
    name: row.name,
    // 兼容字段：始终等于标签数组首元素，供旧版前端读取
    category: categories[0] ?? row.category ?? '',
    categories,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

// 首页栏目：公开读
app.get('/api/home-sections', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM home_sections ORDER BY sort_order, created_at')
    .all() as unknown as HomeSectionRow[];
  res.json(rows.map(rowToHomeSection));
});

// 首页栏目：管理员写入完整列表（改名 / 改绑定标签 / 排序 / 增删）
app.put('/api/home-sections', requireAdmin, (req, res) => {
  const { sections } = req.body as { sections?: unknown };
  if (!Array.isArray(sections) || sections.length > 12) {
    res.status(400).json({ error: 'sections 必须为不超过 12 项的数组' });
    return;
  }
  const cleaned: (HomeSectionRow & { tags: string[] })[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  // 一个标签只能归属一个栏目
  const tagOwner = new Map<string, string>();
  for (let i = 0; i < sections.length; i++) {
    const item = sections[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      res.status(400).json({ error: `第 ${i + 1} 个栏目格式不正确` });
      return;
    }
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `section-${Date.now()}-${i}`;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    // 兼容旧载荷：只传 category 字符串时按单元素标签数组处理
    const rawTags = Array.isArray(item.categories)
      ? item.categories
      : typeof item.category === 'string' && item.category.trim()
        ? [item.category]
        : [];
    const tags = parseSectionCategories(rawTags);
    if (!name || name.length > 20) {
      res.status(400).json({ error: `第 ${i + 1} 个栏目名称不能为空且不能超过 20 字` });
      return;
    }
    if (!tags.length) {
      res.status(400).json({ error: `第 ${i + 1} 个栏目需绑定至少一个标签` });
      return;
    }
    for (const tag of tags) {
      // 「未分类」允许绑定到栏目，便于把无归属卡片收进指定专题
      if (tag.length > 20) {
        res.status(400).json({ error: `第 ${i + 1} 个栏目绑定的标签无效：${tag}` });
        return;
      }
      const owner = tagOwner.get(tag);
      if (owner) {
        res.status(400).json({ error: `标签「${tag}」已属于栏目「${owner}」，一个标签只能归属一个栏目` });
        return;
      }
    }
    if (seenIds.has(id)) {
      res.status(400).json({ error: `栏目 ID 重复：${id}` });
      return;
    }
    if (seenNames.has(name)) {
      res.status(400).json({ error: `栏目名称重复：${name}` });
      return;
    }
    seenIds.add(id);
    seenNames.add(name);
    tags.forEach((tag) => tagOwner.set(tag, name));
    const createdAt = typeof item.createdAt === 'number' ? item.createdAt : Date.now();
    cleaned.push({
      id,
      name,
      category: tags[0],
      categories: JSON.stringify(tags),
      tags,
      sort_order: i,
      created_at: createdAt,
    });
  }
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM home_sections');
    const insert = db.prepare(
      'INSERT INTO home_sections (id, name, category, categories, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const section of cleaned) {
      insert.run(
        section.id,
        section.name,
        section.category,
        section.categories,
        section.sort_order,
        section.created_at
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: error instanceof Error ? error.message : '保存栏目失败' });
    return;
  }
  res.json({ ok: true, sections: cleaned.map(rowToHomeSection) });
});

// 收藏按用户隔离，均需登录
app.get('/api/favorites', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const rows = db
    .prepare('SELECT prompt_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC')
    .all(user.id) as { prompt_id: string }[];
  res.json(rows.map((r) => r.prompt_id));
});

// 添加收藏（幂等）
app.post('/api/favorites/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const { id } = req.params;
  const exists = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: '卡片不存在' });
    return;
  }
  db.prepare(`
    INSERT OR IGNORE INTO favorites (user_id, prompt_id, created_at) VALUES (?, ?, ?)
  `).run(user.id, id, Date.now());
  res.json({ ok: true });
});

// 取消收藏
app.delete('/api/favorites/:id', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND prompt_id = ?').run(user.id, req.params.id);
  res.json({ ok: true });
});

// ===== 云端卡片备份（管理后台导出/导入） =====
const CLOUD_BACKUP_TYPE = 'cloud-cards-backup';
const CLOUD_BACKUP_VERSION = 1;
// 备份文件里的收藏归属于管理员的收藏桶，与用户收藏完全隔离
const ADMIN_FAVORITE_USER_ID = '__admin__';

function normalizeBackupCard(value: unknown, index: number): PromptCard {
  if (!value || typeof value !== 'object') {
    throw new Error(`第 ${index + 1} 张卡片格式不正确`);
  }
  const c = value as Record<string, unknown>;
  const id = typeof c.id === 'string' ? c.id.trim() : '';
  const title = typeof c.title === 'string' ? c.title.trim() : '';
  const promptContent = typeof c.promptContent === 'string' ? c.promptContent.trim() : '';
  if (!id) throw new Error(`第 ${index + 1} 张卡片缺少 ID`);
  if (!title) throw new Error(`第 ${index + 1} 张卡片缺少标题`);
  if (!promptContent) throw new Error(`第 ${index + 1} 张卡片缺少提示词内容`);
  if (countTitleChars(title) > TITLE_MAX_LENGTH) {
    throw new Error(`第 ${index + 1} 张卡片标题超过 ${TITLE_MAX_LENGTH} 字`);
  }
  const now = Date.now();
  const createdAt = typeof c.createdAt === 'number' ? c.createdAt : now;
  const validHeights = ['compact', 'standard', 'tall'];
  return {
    id,
    title,
    description: typeof c.description === 'string' ? c.description.trim() : '',
    coverQuote:
      typeof c.coverQuote === 'string' && c.coverQuote.trim() ? c.coverQuote.trim() : title,
    highlightText:
      typeof c.highlightText === 'string' ? c.highlightText.trim() || undefined : undefined,
    promptContent,
    categories: normalizeCardCategories(c.categories),
    styleId: (typeof c.styleId === 'string' ? c.styleId : 'lemon-note') as PromptCard['styleId'],
    heightPreset: (validHeights.includes(String(c.heightPreset))
      ? String(c.heightPreset)
      : 'standard') as PromptCard['heightPreset'],
    createdAt,
    updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : createdAt,
    isVisible: typeof c.isVisible === 'boolean' ? c.isVisible : true,
    isCustom: typeof c.isCustom === 'boolean' ? c.isCustom : false,
    styleConfig:
      c.styleConfig && typeof c.styleConfig === 'object'
        ? (c.styleConfig as PromptCard['styleConfig'])
        : undefined,
    variableDefaults:
      c.variableDefaults && typeof c.variableDefaults === 'object'
        ? (c.variableDefaults as Record<string, string>)
        : undefined,
    coverImage:
      typeof c.coverImage === 'string' &&
      /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(c.coverImage) &&
      c.coverImage.length <= MAX_COVER_IMAGE_LENGTH
        ? c.coverImage
        : undefined,
    coverTone: c.coverTone === 'light' || c.coverTone === 'dark' ? c.coverTone : undefined,
    isRecommended: c.isRecommended === true,
  };
}

function insertPromptCard(card: PromptCard, id: string, ownerId: string | null = null): void {
  db.prepare(`
    INSERT INTO prompts
      (id, title, description, cover_quote, highlight_text, prompt_content,
       categories, style_id, height_preset, created_at, updated_at, is_visible, is_custom,
       owner_id, style_config, variable_defaults, cover_image, cover_tone, is_recommended)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    card.title,
    card.description,
    card.coverQuote,
    card.highlightText ?? null,
    card.promptContent,
    JSON.stringify(card.categories),
    card.styleId,
    card.heightPreset,
    card.createdAt,
    card.updatedAt,
    card.isVisible ? 1 : 0,
    card.isCustom ? 1 : 0,
    ownerId,
    card.styleConfig ? JSON.stringify(card.styleConfig) : null,
    card.variableDefaults && Object.keys(card.variableDefaults).length
      ? JSON.stringify(card.variableDefaults)
      : null,
    card.coverImage || null,
    card.coverTone || null,
    card.isRecommended ? 1 : 0
  );
}

// 前台个人导出：仅当前用户收藏与创建的卡片，不含全站公开卡片
app.get('/api/my-cards/export', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const favoriteIds = (
    db
      .prepare('SELECT prompt_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC')
      .all(user.id) as { prompt_id: string }[]
  ).map((r) => r.prompt_id);
  const rows = db
    .prepare(
      `SELECT DISTINCT p.* FROM prompts p
       WHERE p.owner_id = ?
          OR p.id IN (SELECT prompt_id FROM favorites WHERE user_id = ?)
       ORDER BY p.created_at DESC`
    )
    .all(user.id, user.id) as unknown as PromptRow[];
  const cardIds = new Set(rows.map((row) => row.id));
  const categoryRows = db
    .prepare(
      'SELECT id, name, sort_order, created_at FROM categories ORDER BY sort_order, created_at'
    )
    .all() as { id: string; name: string; sort_order: number; created_at: number }[];
  res.json({
    app: 'prompt-note',
    type: CLOUD_BACKUP_TYPE,
    version: CLOUD_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cards: rows.map((row) => rowToCard(row, new Set(favoriteIds))),
    categories: categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sort_order,
      createdAt: c.created_at,
    })),
    favoriteIds: favoriteIds.filter((id) => cardIds.has(id)),
  });
});

// 前台个人导入：将备份卡片恢复为当前用户自己的卡片，并恢复其收藏关系，不改动全站/他人数据
app.post('/api/my-cards/import', requireUser, (req, res) => {
  const user = (req as UserRequest).user!;
  const { backup, mode } = (req.body ?? {}) as { backup?: unknown; mode?: unknown };
  if (!backup || typeof backup !== 'object') {
    res.status(400).json({ error: '备份文件内容不正确' });
    return;
  }
  const b = backup as Record<string, unknown>;
  if (
    b.app !== 'prompt-note' ||
    b.type !== CLOUD_BACKUP_TYPE ||
    b.version !== CLOUD_BACKUP_VERSION ||
    !Array.isArray(b.cards)
  ) {
    res.status(400).json({ error: '不是有效的云端卡片备份文件' });
    return;
  }
  const importMode = mode === 'replace' ? 'replace' : 'merge';
  let cards: PromptCard[];
  try {
    cards = b.cards.map((c, i) => normalizeBackupCard(c, i));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : '卡片数据不正确' });
    return;
  }
  const ids = new Set<string>();
  for (const card of cards) {
    if (ids.has(card.id)) {
      res.status(400).json({ error: `备份文件存在重复卡片 ID：${card.id}` });
      return;
    }
    ids.add(card.id);
  }
  const favoriteIds = Array.isArray(b.favoriteIds)
    ? b.favoriteIds.filter((v): v is string => typeof v === 'string')
    : [];

  const result = { added: 0, skipped: 0, favoritesAdded: 0 };
  db.exec('BEGIN');
  try {
    if (importMode === 'replace') {
      // 仅清空当前用户自己的卡片与收藏，全站卡片、分类和其他用户数据不受影响
      db.prepare('DELETE FROM favorites WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM prompts WHERE owner_id = ?').run(user.id);
    }
    const selectRow = db.prepare('SELECT id, owner_id FROM prompts WHERE id = ?');
    const insertFavorite = db.prepare(
      'INSERT OR IGNORE INTO favorites (user_id, prompt_id, created_at) VALUES (?, ?, ?)'
    );
    // 备份中属于他人的卡片 ID 无法直接复用，复制为当前用户的卡片并映射收藏 ID
    const remappedIds = new Map<string, string>();
    for (const card of cards) {
      const existing = selectRow.get(card.id) as { id: string; owner_id: string | null } | undefined;
      if (!existing) {
        insertPromptCard(card, card.id, user.id);
        result.added += 1;
      } else if (existing.owner_id && existing.owner_id !== user.id) {
        const newId = `user-card-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        insertPromptCard(card, newId, user.id);
        remappedIds.set(card.id, newId);
        result.added += 1;
      } else {
        result.skipped += 1;
      }
    }
    const existingPromptIds = new Set(
      (db.prepare('SELECT id FROM prompts').all() as { id: string }[]).map((r) => r.id)
    );
    for (const fav of favoriteIds) {
      const targetId = remappedIds.get(fav) ?? fav;
      if (!existingPromptIds.has(targetId)) continue;
      const changes = insertFavorite.run(user.id, targetId, Date.now()).changes;
      result.favoritesAdded += changes;
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: error instanceof Error ? error.message : '导入失败' });
    return;
  }
  res.json({ ok: true, ...result });
});

app.get('/api/admin/backup', requireAdmin, (_req, res) => {
  const favoriteIds = (
    db
      .prepare('SELECT prompt_id FROM favorites WHERE user_id = ?')
      .all(ADMIN_FAVORITE_USER_ID) as { prompt_id: string }[]
  ).map((r) => r.prompt_id);
  const rows = db
    .prepare('SELECT * FROM prompts ORDER BY created_at DESC')
    .all() as unknown as PromptRow[];
  const categoryRows = db
    .prepare(
      'SELECT id, name, sort_order, created_at FROM categories ORDER BY sort_order, created_at'
    )
    .all() as { id: string; name: string; sort_order: number; created_at: number }[];
  const sectionRows = db
    .prepare('SELECT * FROM home_sections ORDER BY sort_order, created_at')
    .all() as unknown as HomeSectionRow[];
  res.json({
    app: 'prompt-note',
    type: CLOUD_BACKUP_TYPE,
    version: CLOUD_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    cards: rows.map((row) => rowToCard(row, new Set(favoriteIds))),
    categories: categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sort_order,
      createdAt: c.created_at,
    })),
    homeSections: sectionRows.map(rowToHomeSection),
    favoriteIds,
  });
});

app.post('/api/admin/backup/import', requireAdmin, (req, res) => {
  const { backup, mode } = req.body as { backup?: unknown; mode?: unknown };
  if (!backup || typeof backup !== 'object') {
    res.status(400).json({ error: '备份文件内容不正确' });
    return;
  }
  const b = backup as Record<string, unknown>;
  if (
    b.app !== 'prompt-note' ||
    b.type !== CLOUD_BACKUP_TYPE ||
    b.version !== CLOUD_BACKUP_VERSION ||
    !Array.isArray(b.cards)
  ) {
    res.status(400).json({ error: '不是有效的云端卡片备份文件' });
    return;
  }
  const importMode = mode === 'replace' ? 'replace' : 'merge';
  let cards: PromptCard[];
  try {
    cards = b.cards.map((c, i) => normalizeBackupCard(c, i));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : '卡片数据不正确' });
    return;
  }
  const ids = new Set<string>();
  for (const card of cards) {
    if (ids.has(card.id)) {
      res.status(400).json({ error: `备份文件存在重复卡片 ID：${card.id}` });
      return;
    }
    ids.add(card.id);
  }

  const categories = Array.isArray(b.categories)
    ? (b.categories as Record<string, unknown>[])
        .filter((c) => c && typeof c.name === 'string')
        .map((c, i) => ({
          id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `backup-cat-${Date.now()}-${i}`,
          name: (c.name as string).trim(),
          sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : i,
          createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        }))
    : [];
  const favoriteIds = Array.isArray(b.favoriteIds)
    ? b.favoriteIds.filter((v): v is string => typeof v === 'string')
    : [];
  const homeSections = Array.isArray(b.homeSections)
    ? (b.homeSections as Record<string, unknown>[])
        .filter((s) => s && typeof s.name === 'string')
        .map((s, i) => {
          // 兼容旧备份：只有 category 字符串时按单元素标签数组处理
          const rawTags = Array.isArray(s.categories)
            ? s.categories
            : typeof s.category === 'string' && s.category.trim()
              ? [s.category]
              : [];
          const tags = parseSectionCategories(rawTags);
          return {
            id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `section-${Date.now()}-${i}`,
            name: (s.name as string).trim(),
            category: tags[0] ?? '',
            categories: tags,
            sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : i,
            createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now(),
          };
        })
        .filter((s) => s.name && s.categories.length)
    : [];

  const result = {
    added: 0,
    skipped: 0,
    conflicted: 0,
    categoriesAdded: 0,
    favoritesAdded: 0,
  };
  db.exec('BEGIN');
  try {
    if (importMode === 'replace') {
      db.exec('DELETE FROM favorites; DELETE FROM prompts; DELETE FROM categories;');
      for (const card of cards) insertPromptCard(card, card.id);
      result.added = cards.length;
      for (const cat of categories) {
        db.prepare(
          'INSERT INTO categories (id, name, sort_order, created_at) VALUES (?, ?, ?, ?)'
        ).run(cat.id, cat.name, cat.sortOrder, cat.createdAt);
      }
      result.categoriesAdded = categories.length;
      if (homeSections.length > 0) {
        db.exec('DELETE FROM home_sections');
        const insertSection = db.prepare(
          'INSERT INTO home_sections (id, name, category, categories, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        );
        homeSections.forEach((s, i) =>
          insertSection.run(
            s.id,
            s.name,
            s.category,
            JSON.stringify(s.categories),
            i,
            s.createdAt
          )
        );
      }
      for (const fav of favoriteIds) {
        if (!ids.has(fav)) continue;
        db.prepare('INSERT INTO favorites (user_id, prompt_id, created_at) VALUES (?, ?, ?)').run(
          ADMIN_FAVORITE_USER_ID,
          fav,
          Date.now()
        );
        result.favoritesAdded += 1;
      }
    } else {
      const selectRow = db.prepare('SELECT * FROM prompts WHERE id = ?');
      for (const card of cards) {
        const existing = selectRow.get(card.id) as PromptRow | undefined;
        if (!existing) {
          insertPromptCard(card, card.id);
          result.added += 1;
          continue;
        }
        const existingCard = rowToCard(existing, new Set());
        const left = { ...existingCard } as Record<string, unknown>;
        const right = { ...card } as Record<string, unknown>;
        for (const key of ['isFavorite', 'createdAt', 'updatedAt', 'ownerId']) {
          delete left[key];
          delete right[key];
        }
        if (JSON.stringify(left) === JSON.stringify(right)) {
          result.skipped += 1;
          continue;
        }
        const newId = `backup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        insertPromptCard(card, newId);
        result.conflicted += 1;
      }
      const existingNames = new Set(
        (db.prepare('SELECT name FROM categories').all() as { name: string }[]).map((r) => r.name)
      );
      for (const cat of categories) {
        if (existingNames.has(cat.name)) continue;
        db.prepare(
          'INSERT INTO categories (id, name, sort_order, created_at) VALUES (?, ?, ?, ?)'
        ).run(cat.id, cat.name, cat.sortOrder, cat.createdAt);
        result.categoriesAdded += 1;
      }
      const existingFavs = new Set(
        (
          db
            .prepare('SELECT prompt_id FROM favorites WHERE user_id = ?')
            .all(ADMIN_FAVORITE_USER_ID) as { prompt_id: string }[]
        ).map((r) => r.prompt_id)
      );
      const existingPromptIds = new Set(
        (db.prepare('SELECT id FROM prompts').all() as { id: string }[]).map((r) => r.id)
      );
      for (const fav of favoriteIds) {
        if (existingFavs.has(fav) || !existingPromptIds.has(fav)) continue;
        db.prepare('INSERT INTO favorites (user_id, prompt_id, created_at) VALUES (?, ?, ?)').run(
          ADMIN_FAVORITE_USER_ID,
          fav,
          Date.now()
        );
        result.favoritesAdded += 1;
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: error instanceof Error ? error.message : '导入失败' });
    return;
  }
  res.json({ ok: true, ...result });
});

// 统一处理请求体解析等中间件异常（如 413 请求体过大、400 JSON 格式错误），始终返回 JSON
app.use(
  (
    error: Error & { status?: number; type?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 500;
    const message =
      status === 413 || error.type === 'entity.too.large'
        ? '导入内容过大，请选择不超过 20MB 的备份文件'
        : status === 400
          ? '请求数据格式不正确'
          : '服务器处理失败，请稍后重试';
    if (status >= 500) console.error('[api] unhandled error:', error);
    res.status(status).json({ error: message });
  }
);

app.listen(PORT, () => {
  console.log(`[api] 文龙AI提示词便签 API running at http://localhost:${PORT}`);
});
