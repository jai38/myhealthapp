/**
 * NB-OD-3 / D11: the bell count shows inside the app only. A number on the home screen could reveal health
 * activity, so nothing in the app may set an app-icon badge, and the foreground handler must never ask for one.
 * Also rules 14 and 15 on the new screen: the notification centre never reaches an intake or dose call.
 */
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..', '..');
const SKIP = new Set(['node_modules', '.git', 'dist', '.expo', 'test', 'scripts']);

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sources(full, out);
    else if (/\.(ts|tsx|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('Invariant: no app-icon badge (NB-OD-3)', () => {
  const files = sources(ROOT);
  it('nothing calls setBadgeCount or setBadgeCountAsync', () => {
    const hits = files.filter((f) => /setBadgeCount(Async)?\s*\(/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
  it('no notification handler or content sets a badge', () => {
    const hits = files.filter((f) => /shouldSetBadge\s*:\s*true|\bbadge\s*:\s*[1-9]/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
  it('the foreground handler states shouldSetBadge: false', () => {
    expect(fs.readFileSync(path.join(ROOT, 'services/reminders/native.ts'), 'utf8')).toMatch(/shouldSetBadge:\s*false/);
  });
});

describe('Invariant: the notification centre never touches a dose (rules 14 and 15)', () => {
  const dirs = ['features/notificationCentre', 'services/notifications'];
  const files = dirs.flatMap((d) => sources(path.join(ROOT, d)));
  it('imports no dose, intake or today module and calls no intake route', () => {
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      expect(text, path.relative(ROOT, f)).not.toMatch(/recordIntake|deleteIntake|listIntakes|\/intakes|medication-store|medication-service|dose-model|features\/today|useToday/);
    }
  });
  it('logs nothing', () => {
    for (const f of files) {
      expect(fs.readFileSync(f, 'utf8'), path.relative(ROOT, f)).not.toMatch(/console\.(log|warn|error|info|debug)/);
    }
  });
});
