// Lab results as pure functions (Plan v2 Phase 9 T10, HM-01 §3, §11.1, §13, §14, §15). Every value is the lab's
// own, as printed: nothing is converted, compared, judged or charted (D3, D10). The only wording the app adds
// to a flag is the approved "H · High, as marked by the lab" (DOC-02); any other printed flag stays as printed.
import { t } from '../../design/strings';
import type { LabResult, LabTest } from '../../services/measurements/lab-types';
import { SENSITIVE_LAB_KEYWORDS } from './sensitiveLabTests';
import { dateStringText } from '../timeline/timelineModel';

/** How many tests the list shows before "See all tests (N)". */
export const LAB_LIST_LIMIT = 6;

const folded = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** True when the printed test or panel name matches the draft sensitive list (pending Owner O2). */
export function isSensitiveLabTest(test: Pick<LabTest, 'name' | 'panel' | 'results'>): boolean {
  const names = [test.name, test.panel ?? '', ...test.results.map((r) => r.testName)].map(folded);
  return names.some((n) => SENSITIVE_LAB_KEYWORDS.some((k) => new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(n)));
}

export function splitSensitive(tests: readonly LabTest[]): { shown: LabTest[]; hidden: LabTest[] } {
  const shown: LabTest[] = [];
  const hidden: LabTest[] = [];
  for (const test of tests) (isSensitiveLabTest(test) ? hidden : shown).push(test);
  return { shown, hidden };
}

/** "6.1 %": value and unit exactly as printed. */
export const resultValue = (r: Pick<LabResult, 'value' | 'unit'>): string => (r.unit && r.unit.trim() !== '' ? `${r.value} ${r.unit}` : r.value);

/** The lab's flag as marked: "H · High, as marked by the lab" for a printed H; anything else stays as printed. */
export function flagText(flag: string | null | undefined): string | null {
  const f = flag?.trim();
  if (!f) return null;
  return f.toUpperCase() === 'H' ? t('hm.lab.flagHigh') : t('hm.lab.flagOther', { flag: f });
}

export const rangeText = (range: string | null | undefined): string | null => (range && range.trim() !== '' ? t('hm.lab.range', { range: range.trim() }) : null);

/** "City Lab · 20 Nov". A partial date stays partial; an unknown date says so (rule 13). */
export function sourceLine(r: Pick<LabResult, 'labName' | 'date'>, now: Date): string {
  const date = r.date ? dateStringText(r.date, now) : '';
  return [r.labName?.trim() || null, date || t('hm.lab.noDate')].filter(Boolean).join(' · ');
}

export interface Panel {
  key: string;
  /** The heading as printed; null for tests with no panel. */
  title: string | null;
  tests: LabTest[];
}

/**
 * Panels by the heading as printed, in the order their newest test appears (the server sends the latest first).
 * A panel with one test has no heading: only the test row (§14.6). Tests with no panel come last, headless.
 */
export function groupPanels(tests: readonly LabTest[]): Panel[] {
  const named = new Map<string, Panel>();
  const loose: LabTest[] = [];
  for (const test of tests) {
    const title = test.panel?.trim();
    if (!title) {
      loose.push(test);
      continue;
    }
    const key = folded(title);
    const panel = named.get(key) ?? { key, title, tests: [] };
    panel.tests.push(test);
    named.set(key, panel);
  }
  const panels = [...named.values()].map((p) => (p.tests.length === 1 ? { ...p, title: null } : p));
  return loose.length > 0 ? [...panels, { key: '__loose', title: null, tests: loose }] : panels;
}

/** The tests to list: the search applied to the visible tests only (a hidden test is never found by search). */
export function searchTests(tests: readonly LabTest[], query: string): LabTest[] {
  const q = folded(query);
  if (!q) return [...tests];
  return tests.filter((test) => folded(test.name).includes(q) || test.results.some((r) => folded(r.testName).includes(q)));
}

/** The other tests the person can join this one with. */
export const otherTests = (tests: readonly LabTest[], groupKey: string): LabTest[] => tests.filter((x) => x.groupKey !== groupKey);

/** "Glycated Haemoglobin · Apollo Labs · %, 1 result". */
export function otherTestLine(test: LabTest): string {
  return t('hm.lab.otherTestRow', {
    name: test.name,
    lab: test.latest.labName?.trim() || t('hm.lab.noDate'),
    unit: test.latest.unit?.trim() || '–',
    count: t(test.count === 1 ? 'hm.lab.resultCount.one' : 'hm.lab.resultCount.other', { count: test.count }),
  });
}

/** What the screen reader says for a test row. Values read with their unit and the lab's own flag. */
export function testSpoken(test: LabTest, now: Date): string {
  const r = test.latest;
  return [test.name, resultValue(r), sourceLine(r, now), flagText(r.flag), rangeText(r.referenceRange)].filter(Boolean).join(', ');
}
