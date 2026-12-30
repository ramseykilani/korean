/** Runs the small server and Vite side by side. */
import { spawn } from 'node:child_process';
const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
const kids = [run('node', ['--disable-warning=ExperimentalWarning', '--watch', 'server/index.ts']), run('npx', ['vite'])];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(); };
kids.forEach((k) => k.on('exit', stop));
process.on('SIGINT', stop);
