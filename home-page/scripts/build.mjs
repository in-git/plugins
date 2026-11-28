import { spawn } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

await new Promise((resolvePromise, reject) => {
  const child = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'build'], {
    cwd: root,
    stdio: 'inherit',
  });
  child.on('exit', (code) =>
    code === 0 ? resolvePromise() : reject(new Error(`vite build 退出码 ${code}`))
  );
  child.on('error', reject);
});

await cp(resolve(root, 'src/manifest.json'), resolve(dist, 'manifest.json'));
await cp(resolve(root, 'src/background.js'), resolve(dist, 'background.js'));

console.log('[build] dist/ 已生成');
