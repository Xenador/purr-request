/**
 * Bundle budgets (tech-stack.md §8, W-064).
 *   node scripts/bundle-size.mjs [--check]
 *
 * "Login JS" = every script/modulepreload in dist/index.html (the login route is
 * not lazy) plus their static imports. "Full app JS" adds everything reachable
 * after login. Sizes are gzip -9. With --check, exits 1 when over budget.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../apps/web/dist');
const BUDGET = { login: 120 * 1024, app: 250 * 1024 };

const gz = (file) => gzipSync(readFileSync(path.join(dist, file)), { level: 9 }).length;
const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
const entry = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]);

// Static imports of a chunk: `import … from "./x.js"` / `import "./x.js"` (not dynamic import()).
function staticDeps(file) {
  const src = readFileSync(path.join(dist, file), 'utf8');
  const out = new Set();
  for (const m of src.matchAll(/(?:^|[;\n}])\s*import\s*(?:[^'"()]*?from\s*)?["'](\.\/[^"']+\.js)["']/g)) {
    out.add(path.posix.join(path.posix.dirname(file), m[1]));
  }
  return out;
}
function closure(start) {
  const seen = new Set();
  const stack = [...start];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const d of staticDeps(f)) stack.push(d);
  }
  return seen;
}

const login = closure(entry);
const all = readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.js')).map((f) => `assets/${f}`);
const sum = (files) => [...files].reduce((n, f) => n + gz(f), 0);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const loginSize = sum(login);
const appSize = sum(all.filter((f) => !/confetti/.test(f))); // particles load on first completion
console.log('login critical path:');
for (const f of [...login].sort((a, b) => gz(b) - gz(a))) console.log(`  ${kb(gz(f)).padStart(9)}  ${f}`);
console.log(`login JS (gzip): ${kb(loginSize)} / budget ${kb(BUDGET.login)}`);
console.log(`full app JS (gzip): ${kb(appSize)} / budget ${kb(BUDGET.app)}`);

if (process.argv.includes('--check') && (loginSize > BUDGET.login || appSize > BUDGET.app)) {
  console.error('over budget');
  process.exit(1);
}
