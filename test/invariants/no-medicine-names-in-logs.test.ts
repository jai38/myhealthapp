import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

// CLAUDE.md rule 8: logs carry IDs, action codes and timestamps only, never health data. The reminder engine
// (Phase 8 T2) logs nothing; if a log line is ever added, it must not carry a name, a strength or free text.
describe('reminder logs', () => {
  it('never log a medicine name, strength or instructions', () => {
    const dir = new URL('../../services/reminders/', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const logLines = readFileSync(new URL(file, dir), 'utf8')
        .split('\n')
        .filter((l) => /console\.(log|warn|error|info|debug)/.test(l));
      for (const line of logLines) expect(line).not.toMatch(/nameAsWritten|strength|instructions|title|body|name/i);
    }
  });
});
