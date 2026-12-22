// Fails when legal text that a user would read still holds a "to be confirmed" blank.
// Run by release-android.yml before any prod build. Prints file and line only.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.env.LEGAL_CHECK_ROOT ? path.resolve(process.env.LEGAL_CHECK_ROOT) : path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dirs = ['features/legal', 'app', 'services', 'features'];
const PLACEHOLDER = /\[[^\]\n]*(?:to be confirmed|to be confirmed by legal|TBC|TODO)[^\]\n]*\]/i;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|tsx|js|json|md)$/.test(name)) yield full;
  }
}

const seen = new Set();
const hits = [];
for (const d of dirs) {
  const dir = path.join(root, d);
  try { statSync(dir); } catch { continue; }
  for (const file of walk(dir)) {
    if (seen.has(file)) continue;
    seen.add(file);
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (PLACEHOLDER.test(line)) hits.push(`${path.relative(root, file)}:${i + 1}`);
    });
  }
}

if (hits.length) {
  console.error(`Legal placeholders still present (${hits.length}). A prod build must not ship them:`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log('No legal placeholders found.');
