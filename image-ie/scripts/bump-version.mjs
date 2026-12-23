// 每次打包前自动叠加 patch 版本号，同步更新 package.json 与 src/manifest.json
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkgPath = resolve(root, 'package.json');
const manifestPath = resolve(root, 'src/manifest.json');

function bumpPatch(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-[\w.]+)?$/.exec(v);
  if (!m) throw new Error(`无法解析版本号: ${v}`);
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
}

const pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
const oldVer = pkg.version;
const newVer = bumpPatch(oldVer);
pkg.version = newVer;
await writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const manifestText = await readFile(manifestPath, 'utf8');
await writeFile(
  manifestPath,
  manifestText.replace(/"version"\s*:\s*"\d+\.\d+\.\d+(-[\w.]+)?"/, `"version": "${newVer}"`)
);

console.log(`[bump] ${oldVer} → ${newVer}`);
