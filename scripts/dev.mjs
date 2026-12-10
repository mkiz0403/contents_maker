// 화면(Vite 5173)과 로컬 서버(5174)를 함께 켠다
import { spawn } from 'node:child_process';

const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit' });
const procs = [run('node', ['--watch', 'src/server/index.ts']), run('npx', ['vite'])];
const stop = () => { for (const p of procs) p.kill(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', stop);
