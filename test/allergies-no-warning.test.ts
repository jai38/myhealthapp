// Phase 6 hard rule 4: allergies are stored only. Until Phase 16 nothing warns, blocks or
// highlights because of them. This test fails if any app code outside the places that store
// and show them (S04, the Profile tab's list, their model and API client, and the dev preview)
// starts reading allergy data, for example in medicines, Today or prescription review.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SCAN = ['app', 'features', 'services', 'design/components'];
const ALLOWED = new Set([
  'features/healthProfile/healthProfileModel.ts',
  'features/healthProfile/S04HealthProfile.tsx',
  'features/healthProfile/HealthProfileFlow.tsx',
  'features/healthProfile/allergenList.ts',
  'features/account/HealthProfileSection.tsx',
  'features/dev-preview/HealthPreview.tsx',
  'features/dev-preview/fixtures.ts',
  'services/profile/health-profile-types.ts',
  'services/profile/health-profile-service.ts',
]);
const READS_ALLERGIES = /\ballerg(y|ies|en)\w*\b|allergyStatus|\bAllergy\b|HAS_ALLERGIES/i;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('no code path reads allergies for a warning (hard rule 4)', () => {
  it('only the store-and-show files mention allergy data', () => {
    const offenders = SCAN.flatMap((d) => files(join(ROOT, d)))
      .map((p) => relative(ROOT, p).replace(/\\/g, '/'))
      .filter((p) => !ALLOWED.has(p))
      .filter((p) => READS_ALLERGIES.test(readFileSync(join(ROOT, p), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('S04 and the Profile list draw severity as plain text, never in the error colour', () => {
    for (const p of ['features/healthProfile/S04HealthProfile.tsx', 'features/account/HealthProfileSection.tsx']) {
      const src = readFileSync(join(ROOT, p), 'utf8');
      expect(src).not.toMatch(/SEVERE[^\n]*(error|missed|danger|warning)/i);
      expect(src).not.toMatch(/severity[^\n]*(text\.error|dose\.missed|warning-outline)/i);
    }
  });
});
