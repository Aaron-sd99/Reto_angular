import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const children = [];
const root = fileURLToPath(new URL('../', import.meta.url));
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed) child.kill();
  process.exitCode = code;
}
function start(args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
  children.push(child);
  child.on('error', error => { console.error(error); stop(1); });
  child.on('exit', code => stop(code ?? 0));
}
process.once('SIGINT', () => stop());
process.once('SIGTERM', () => stop());
// La API se reinicia al editarla, evitando que Angular y el backend local queden en versiones distintas.
start(['--watch', 'scripts/mock-api.mjs']);
start(['node_modules/@angular/cli/bin/ng.js', 'serve', '--configuration', 'demo', '--host', '127.0.0.1', ...process.argv.slice(2)]);
