import { build } from 'vite';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

// 统一构建入口：对齐仓库其它扩展的 build.mjs 约定（根目录单文件、npm run build 一条命令）。
// 内部仍用 Vite 分别构建 popup / options / content / service-worker，再复制静态资源。
const root = process.cwd();
const dist = resolve(root, 'dist');
const targets = ['popup', 'options', 'content', 'sw'];

await rmSync(dist, { recursive: true, force: true });
await mkdirSync(dist, { recursive: true });

// 静态资源：manifest + icons 从 src/ 复制到 dist/。
// 不复制 src/_locales：Edge 会把下划线开头的目录判为系统保留名而拒绝加载。
cpSync(resolve(root, 'src/manifest.json'), resolve(dist, 'manifest.json'));
cpSync(resolve(root, 'src/icons'), resolve(dist, 'icons'), { recursive: true });

for (const target of targets) {
  process.env.BUILD_TARGET = target;
  await build({ configFile: resolve(root, 'vite.config.mjs'), mode: 'production' });
  console.log(`[build] ${target} 完成`);
}

// HTML 入口位于 src/ 下，Vite 会原样输出成 dist/src/*.html。
// manifest 引用根目录的 popup.html / options.html，这里把 HTML 归位到 dist 根目录，
// 并把资源引用从 ../ 改为 ./（JS/CSS 产物都在 dist 根目录）。
for (const name of ['popup', 'options']) {
  const nested = resolve(dist, 'src', `${name}.html`);
  const dest = resolve(dist, `${name}.html`);
  const html = readFileSync(nested, 'utf8').replace(/(src|href)="\.\.\//g, '$1="./');
  writeFileSync(dest, html);
}
rmSync(resolve(dist, 'src'), { recursive: true, force: true });

console.log('[build] dist/ 已生成');
