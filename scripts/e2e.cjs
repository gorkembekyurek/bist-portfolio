// Isolated test server: never opens the user's portfolio.db.
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const root = path.join(__dirname, '..');
const server = spawn(process.execPath, [path.join(root, 'server/index.js')], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, NODE_ENV: 'production', HOST: '127.0.0.1', PORT: '0', DB_PATH: ':memory:', JWT_SECRET: randomBytes(48).toString('hex'), DISABLE_IPO_SCAN: '1' },
});
let runner;
const cleanup = () => { if (runner) runner.kill(); server.kill(); };
process.on('exit', cleanup);
process.on('SIGINT', () => { cleanup(); process.exit(130); });
process.on('SIGTERM', () => { cleanup(); process.exit(143); });
let output = '';
server.stdout.on('data', chunk => {
  output += chunk;
  const match = output.match(/localhost:(\d+)/);
  if (!match || runner) return;
  const cypressCli = path.join(path.dirname(require.resolve('cypress/package.json')), 'bin', 'cypress');
  runner = spawn(process.execPath, [cypressCli, 'run', '--browser', 'electron', '--config', `baseUrl=http://127.0.0.1:${match[1]},video=false`], { cwd: root, windowsHide: true, stdio: 'inherit' });
  runner.on('error', error => { console.error(error.message); cleanup(); process.exitCode = 1; });
  runner.on('exit', code => { server.kill(); process.exitCode = code ?? 1; });
});
server.on('error', error => { console.error(error.message); cleanup(); process.exitCode = 1; });
server.on('exit', code => { if (!runner) process.exitCode = code || 1; });
