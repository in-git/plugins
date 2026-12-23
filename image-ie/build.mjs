import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const src = resolve(root, 'src');
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

await Promise.all([
  cp(resolve(src, 'manifest.json'), resolve(dist, 'manifest.json')),
  cp(resolve(src, 'popup.html'), resolve(dist, 'popup.html')),
  cp(resolve(src, 'history.html'), resolve(dist, 'history.html')),
  cp(resolve(src, 'icons'), resolve(dist, 'icons'), { recursive: true })
]);

const cli = resolve(root, 'node_modules/tailwindcss/lib/cli.js');
await new Promise((resolvePromise, reject) => {
  const child = spawn(
    process.execPath,
    [cli, '-i', resolve(src, 'tailwind.input.css'), '-o', resolve(dist, 'tailwind.css'), '--minify'],
    { stdio: 'inherit' }
  );
  child.on('exit', (code) => (code === 0 ? resolvePromise() : reject(new Error('tailwindcss 退出码 ' + code))));
  child.on('error', reject);
});

const css = await readFile(resolve(dist, 'tailwind.css'), 'utf8');

const common = {
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome100',
  minify: true,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info'
};

await Promise.all([
  build({ ...common, entryPoints: [resolve(src, 'popup/main.jsx')], outfile: resolve(dist, 'popup.js') }),
  build({ ...common, entryPoints: [resolve(src, 'history/main.jsx')], outfile: resolve(dist, 'history.js') }),
  build({ ...common, entryPoints: [resolve(src, 'background/index.js')], outfile: resolve(dist, 'background.js') }),
  build({
    ...common,
    entryPoints: [resolve(src, 'content/index.jsx')],
    define: { ...common.define, __PANEL_CSS__: JSON.stringify(css) },
    outfile: resolve(dist, 'content.js')
  })
]);

console.log('[build] dist/ 已生成');
