import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';

const children = [
  spawn(npm, ['run', 'server'], { stdio: 'inherit', shell: isWindows }),
  spawn(npm, ['run', 'dev'], { stdio: 'inherit', shell: isWindows }),
];

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(code);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`子进程退出（code=${code}），正在停止其他进程...`);
      shutdown(code ?? 0);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('后端: http://localhost:8787');
console.log('前端: http://localhost:5173（已代理 /api）');