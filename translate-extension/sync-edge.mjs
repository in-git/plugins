import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 构建完成后把 dist 同步到 Edge 实际加载的扩展目录。
// 当前 Edge 直接加载 dist 时不需要复制，脚本会直接跳过。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const userData = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Edge', 'User Data')
  : '';

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function readManifest(dir) {
  if (!dir) return null;
  return readJson(path.join(dir, 'manifest.json'));
}

function findLoadedTarget() {
  if (!userData || !fs.existsSync(userData)) return null;

  let profiles = [];
  try {
    profiles = fs
      .readdirSync(userData, { withFileTypes: true })
      .filter((item) => item.isDirectory() && (item.name === 'Default' || item.name.startsWith('Profile')));
  } catch {
    return null;
  }

  for (const profile of profiles) {
    const profileDir = path.join(userData, profile.name);
    for (const fileName of ['Preferences', 'Secure Preferences']) {
      const prefs = readJson(path.join(profileDir, fileName));
      const settings = prefs && prefs.extensions && prefs.extensions.settings;
      if (!settings) continue;

      for (const entry of Object.values(settings)) {
        if (!entry || typeof entry.path !== 'string' || !entry.path) continue;
        const candidates = path.isAbsolute(entry.path)
          ? [entry.path]
          : [path.join(profileDir, 'Extensions', entry.path), path.join(profileDir, entry.path)];
        const hit = candidates.find((dir) => {
          const manifest = readManifest(dir);
          return manifest && manifest.name === '文龙翻译';
        });
        if (hit) return path.resolve(hit);
      }
    }
  }
  return null;
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, item.name);
    const to = path.join(dest, item.name);
    if (item.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

if (!fs.existsSync(dist)) {
  console.log('[sync] 未找到 dist，跳过同步');
  process.exit(0);
}

const target = findLoadedTarget();

if (!target) {
  console.log('[sync] 未在 Edge 中找到已加载的「文龙翻译」，跳过同步');
} else if (path.resolve(target) === path.resolve(dist)) {
  console.log('[sync] Edge 当前直接加载 dist，构建产物已同步');
} else {
  try {
    copyDir(dist, target);
    console.log(`[sync] 已同步到 Edge 扩展目录：${target}`);
  } catch (error) {
    console.warn(`[sync] 同步失败：${error.message}`);
  }
}
