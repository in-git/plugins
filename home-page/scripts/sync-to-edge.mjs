import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  statSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'dist');
const target =
  process.env.EDGE_EXTENSION_DIR ||
  'C:\\Users\\44489\\AppData\\Local\\Microsoft\\Edge\\User Data\\Profile 3\\UnpackedExtensions\\wenlong-home-page_26280_225921441';

if (!existsSync(join(source, 'manifest.json'))) {
  console.error('[sync] dist/manifest.json 不存在，请先执行 npm run build');
  process.exit(1);
}

if (!existsSync(target)) {
  console.error(`[sync] 目标目录不存在: ${target}`);
  process.exit(1);
}

const toPosix = (value) => value.split('\\').join('/');

function walk(dir, base = dir) {
  const files = [];
  const dirs = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = toPosix(relative(base, abs));
    if (entry.isDirectory()) {
      dirs.push(rel);
      const nested = walk(abs, base);
      files.push(...nested.files);
      dirs.push(...nested.dirs);
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return { files, dirs };
}

const sourceEntries = walk(source);
const sourceFiles = new Set(sourceEntries.files);
const sourceDirs = new Set(sourceEntries.dirs);

function cleanStale(dir, base = dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = toPosix(relative(base, abs));
    if (entry.isDirectory()) {
      cleanStale(abs, base);
      if (!sourceDirs.has(rel) && readdirSync(abs).length === 0) {
        rmdirSync(abs);
      }
    } else if (entry.isFile() && !sourceFiles.has(rel)) {
      unlinkSync(abs);
    }
  }
}

cleanStale(target);

function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      cpSync(srcPath, destPath);
    }
  }
}

copyDir(source, target);

const manifest = JSON.parse(readFileSync(join(target, 'manifest.json'), 'utf8'));
console.log(`[sync] target   : ${target}`);
console.log(`[sync] version  : ${manifest.version}`);
console.log(`[sync] files    : ${sourceFiles.size}`);
console.log('[sync] 同步完成，请在 edge://extensions 中点击「重新加载」');
