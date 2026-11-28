// 一键打包：递增版本号 → 构建 → 生成正斜杠路径的 zip
// 用法：npm run package      （patch 版本 +1，如 0.1.2 → 0.1.3）
//       npm run package -- 1.2.0   （显式指定版本号）
import { readFileSync, writeFileSync, existsSync, unlinkSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const pkgPath = join(root, 'package.json');
const manifestPath = join(root, 'public/manifest.json');

function readVersion(file) {
  const raw = readFileSync(file, 'utf8');
  const match = raw.match(/"version"\s*:\s*"(\d+\.\d+\.\d+)"/);
  if (!match) throw new Error(`未找到 version 字段: ${file}`);
  return match[1];
}

function writeVersion(file, version) {
  const raw = readFileSync(file, 'utf8');
  const updated = raw.replace(/("version"\s*:\s*")\d+\.\d+\.\d+(")/, `$1${version}$2`);
  writeFileSync(file, updated);
}

const explicit = process.argv[2];
const current = readVersion(pkgPath);
let version;
if (explicit && /^\d+\.\d+\.\d+$/.test(explicit)) {
  version = explicit;
} else {
  const [major, minor, patch] = current.split('.').map(Number);
  version = `${major}.${minor}.${patch + 1}`;
}

writeVersion(pkgPath, version);
writeVersion(manifestPath, version);
console.log(`[package] 版本: ${current} -> ${version}`);

// 构建（postbuild 会同步到 Edge）
execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });

// 打包：用 Python zipfile 保证条目路径为正斜杠
const zipName = `极简翻译-${version}.zip`;
const zipPath = join(root, zipName);
if (existsSync(zipPath)) unlinkSync(zipPath);
execFileSync('python3', [join(root, 'scripts/zip_dist.py'), join(root, 'dist'), zipPath], {
  cwd: root,
  stdio: 'inherit',
});

// 清理旧版本 zip，避免误用旧包
for (const file of readdirSync(root)) {
  if (/^极简翻译-\d+\.\d+\.\d+\.zip$/.test(file) && file !== zipName) {
    unlinkSync(join(root, file));
    console.log(`[package] 已删除旧包: ${file}`);
  }
}

console.log(`[package] 完成: ${zipName}`);
