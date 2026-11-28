import { build } from 'vite';
import { resolve } from 'node:path';
import { cpSync } from 'node:fs';

// 用 BUILD_TARGET 选择构建目标，同时强制 production 模式
// （直接 `vite build --mode xxx` 会把 NODE_ENV 改成 xxx，导致 React 走开发版）
const TARGETS = ['popup', 'options', 'content', 'sw'];
const target = process.argv[2];

if (!TARGETS.includes(target)) {
  console.error(`用法: node scripts/build.mjs <${TARGETS.join('|')}>`);
  process.exit(1);
}

process.env.BUILD_TARGET = target;

const root = resolve(import.meta.dirname, '..');

await build({
  configFile: resolve(root, 'vite.config.mjs'),
  mode: 'production',
});

// 只复制 manifest 与图标，避免把 public/_locales 带进 dist
// Edge 拒绝加载以下划线开头的文件/目录（_locales 在该版本会触发）
if (target === 'popup') {
  cpSync(resolve(root, 'public/manifest.json'), resolve(root, 'dist/manifest.json'));
  cpSync(resolve(root, 'public/icons'), resolve(root, 'dist/icons'), { recursive: true });
}
