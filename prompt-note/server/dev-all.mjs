// 一键启动前端 Vite 与后端 API 服务（跨平台，无额外依赖）
import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const children = [
  spawn(npmCmd, ['run', 'dev:api'], { stdio: 'inherit', shell: isWindows }),
  spawn(npmCmd, ['run', 'dev:web'], { stdio: 'inherit', shell: isWindows }),
];

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

for (const child of children) {
  child.on('exit', (code) => {
    if (code && code !== 0) shutdown();
  });
}
