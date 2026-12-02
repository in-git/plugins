import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const extensionDir = path.join(root, 'extension');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('未找到 dist/index.html，请先运行 vite build');
}

// 采用覆盖式复制，不删除 extension/assets：Edge 加载扩展时目录可能被占用，删除会失败。
// 旧哈希文件留在目录中不影响运行，index.html 会指向本次构建的新文件。
fs.copyFileSync(path.join(distDir, 'index.html'), path.join(extensionDir, 'index.html'));

const favicon = path.join(distDir, 'icon.svg');
if (fs.existsSync(favicon)) {
  fs.copyFileSync(favicon, path.join(extensionDir, 'icon.svg'));
}

for (const name of ['assets', 'src']) {
  const source = path.join(distDir, name);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(extensionDir, name), { recursive: true, force: true });
  }
}

console.log('[extension] 前端产物已复制到 extension/，可在 Edge 中加载该目录');
