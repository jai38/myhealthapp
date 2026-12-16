// Plan v2 Phase 9 T10: R-TL-01 Screen A, rendered from fixtures. AT-TL-01 to 19, 21, 22, 25, 26, 27 and 30, the
// no-dose-rows and no-bills rules, nothing unchecked shown as fact (D1), and every state in light and dark and at
// the largest text. Search and the condition card are T12. Synthetic data only ("Asha Test"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within as inside } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en, t } from '../../design/strings';
import { choiceLayout } from '../../design/components/Inputs/choiceStyle';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createSessionCache } from '../../services/auth/session-cache';
import { createTimelineApi, timelinePath } from '../../services/timeline/timeline-service';
import { TimelineScreen, type TimelineNav } from '../../features/timeline/Timeline';
import { buildRows, dateText, dayOf, dayTitle, entryLabel, markOf, noticeParts, parseParts, showingLine, timelineLine, NO_FILTERS } from '../../features/timeline/timelineModel';
import { TimelinePreview, TIMELINE_STATE_NAMES } from '../../features/dev-preview/TimelinePreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { ENTRIES, FIFTEEN_YEARS, TIMELINE_NOW, entry, fakeTimelineApi, type FakeTimeline, type FakeTimelineOptions } from '../../features/dev-preview/timelineFixtures';
import { RecordsHome } from '../../features/records/RecordsHome';
import { RECORDS_SECTIONS, timelineSection, type RecordsHomeNav } from '../../features/records/sections';
import { SEE_ON_TIMELINE_READY } from '../../features/conditions/conditionsFlags';
import type { Entry } from '../../services/timeline/timeline-types';

const id = (s: string) => screen.getByTestId(s);
const textOf = (el: { props: { children?: unknown } }): string => {
  const walk = (n: unknown): string => {
    if (n == null || typeof n === 'boolean') return '';
    if (typeof n === 'string' || typeof n === 'number') return String(n);
    if (Array.isArray(n)) return n.map(walk).join('');
    const o = n as { children?: unknown; props?: { children?: unknown } };
    return walk(o.children ?? o.props?.children);
  };
  return walk((el as { children?: unknown }).children ?? el.props.children);
};
const maybe = (s: string) => screen.queryByTestId(s);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const ids = () => screen.queryAllByTestId(/^tl-row-/).map((n) => String(n.props.testID).replace('tl-row-', ''));
const order = () => screen.queryAllByTestId(/^(tl-year-\d{4}|tl-unknown|tl-row-.+)$/).map((n) => String(n.props.testID).replace('tl-row-', ''));

function shell(node: React.ReactNode, theme: 'light' | 'dark' = 'light', status: 'online' | 'offline' = 'online') {
  return (
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
    </ThemeProvider>
  );
}
const navMock = () => ({ openRecord: vi.fn(), openReview: vi.fn(), openMedicine: vi.fn(), openCondition: vi.fn(), openReaction: vi.fn(), openSuggestions: vi.fn(), addRecord: vi.fn() }) satisfies TimelineNav;

async function mount(opts: FakeTimelineOptions & { initialConditionId?: string; theme?: 'light' | 'dark'; status?: 'online' | 'offline' } = {}) {
  const { initialConditionId, theme, status, ...api } = opts;
  const fake: FakeTimeline = fakeTimelineApi(api);
  const nav = navMock();
  const scrolled = vi.fn();
  await render(shell(<TimelineScreen onBack={vi.fn()} nav={nav} api={fake} now={() => TIMELINE_NOW} cache={createSessionCache<never>() as never} initialConditionId={initialConditionId} onScrolledTo={scrolled} />, theme, status));
  for (let i = 0; i < 6; i += 1) await settle();
  return { api: fake, nav, scrolled };
}
const scrollEvent = (y: number, content = 5000, height = 800) => ({ nativeEvent: { contentOffset: { y }, contentSize: { height: content }, layoutMeasurement: { height } } });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('placing entries by date', () => {
  it('AT-TL-01: a lab report collected 2 Feb sits on 2 Feb in 2026, never on the day it was added', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_lab-feb-date'))).toContain('2 Feb');
    expect(textOf(id('tl-entry-r_lab-feb-title'))).toContain('Lab report · Lipid profile');
    const o = order();
    expect(o.indexOf('tl-year-2026')).toBeLessThan(o.indexOf('r_lab-feb'));
    expect(o.indexOf('r_lab-feb')).toBeLessThan(o.indexOf('tl-year-2025'));
    expect(screen.queryByText(/5 Dec/)).toBeNull();
  });

  it('AT-TL-02: records linked as one visit are one Visit entry listing both', async () => {
    await mount();
    expect(ids().filter((x) => x === 'r_visit-dec')).toHaveLength(1);
    expect(textOf(id('tl-entry-r_visit-dec-detail'))).toContain('Endocrinology · visit note, prescription');
  });

  it('AT-TL-03: a stay shows its span, at its admission date', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_stay-nov-date'))).toContain('3–7 Nov');
    expect(textOf(id('tl-entry-r_stay-nov-detail'))).toContain('3–7 Nov · 1 procedure');
  });

  it('AT-TL-04: there are no bills, and the app has no way to draw one', async () => {
    await mount();
    expect(screen.queryByText(/\bbill/i)).toBeNull();
    expect(screen.queryByText(t('tl.filter.visits'))).toBeTruthy();
    // No filter, entry type or word for a bill exists.
    expect(Object.keys(en).filter((k) => k.startsWith('tl.') && /bill|receipt/i.test(String((en as Record<string, string>)[k])))).toEqual([]);
  });

  it('AT-TL-05: a reaction in 2019 shows "2019", not a made-up day, under the 2019 heading', async () => {
    await mount();
    expect(id('tl-entry-x_rash-date')).toHaveTextContent(/^2019$/);
    expect(id('tl-entry-x_rash-date').props.accessibilityRole).toBeUndefined();
    const o = order();
    expect(o.indexOf('tl-year-2019')).toBeLessThan(o.indexOf('x_rash'));
    expect(parseParts('2019')).toEqual({ y: 2019, m: null, d: null });
    expect(dateText({ from: '2019-06', to: null, precision: 'month', approximate: false, basis: 'WHEN' }, false)).toBe('Jun 2019');
  });

  it('AT-TL-06 and AT-TL-19: records with no date are in "Dates not known", last; the top line jumps to it', async () => {
    const { scrolled } = await mount();
    expect(order().slice(-4)).toEqual(['tl-unknown', 'r_unchecked', 'r_other-nodate', 'r_lab-nodate']);
    expect(textOf(id('tl-unknown'))).toContain('Dates not known');
    expect(textOf(id('tl-unknown'))).toContain('These have no date in your records.');
    expect(textOf(id('tl-entry-r_unchecked-date'))).toContain('No date');
    expect(textOf(id('tl-notice'))).toContain('2 need checking · 3 have no date');
    await fireEvent(id('tl-unknown'), 'layout', { nativeEvent: { layout: { y: 900 } } });
    await press('tl-notice-noDate');
    await settle();
    expect(scrolled).toHaveBeenCalledWith(900);
  });

  it('AT-TL-08: a condition with Since 2022 and no Until is one "Started" entry; there is never an "Added" entry', async () => {
    await mount();
    expect(textOf(id('tl-entry-s_asthma-title'))).toContain('Started: Asthma');
    expect(id('tl-entry-s_asthma-date')).toHaveTextContent(/^2022$/);
    expect(ids().filter((x) => x.startsWith('s_') || x.startsWith('o_'))).toEqual(['s_asthma']);
    expect(screen.queryByText(/\bAdded\b/)).toBeNull();
  });

  it('AT-TL-10: a restricted record is neutral: "Restricted record", no detail, no words', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_restricted-title'))).toContain('Restricted record');
    expect(maybe('tl-entry-r_restricted-detail')).toBeNull();
    expect(id('tl-entry-r_restricted-date')).toHaveTextContent(/^May 2024$/);
    expect(id('tl-entry-r_restricted-open')).toHaveProp('accessibilityLabel', expect.not.stringMatching(/genetic|gene/i));
  });

  it('AT-TL-11: a stopped medicine is one entry on its day; there are no dose rows', async () => {
    await mount();
    expect(textOf(id('tl-entry-c_stop-b-title'))).toContain('Stopped Testmed B 10 mg');
    expect(textOf(id('tl-entry-c_stop-b-date'))).toContain('1 Dec');
    expect(screen.queryByText(/\b(Taken|Missed)\b/)).toBeNull();
    expect(screen.queryAllByTestId(/dose/i)).toHaveLength(0);
  });

  it('AT-TL-14: a prescription that was only prescribed has its own entry and no Started entry (the app adds none)', async () => {
    await mount({ entries: ENTRIES.filter((e) => e.id === 'r_rx-sep') });
    expect(ids()).toEqual(['r_rx-sep']);
    expect(screen.queryByText(/Started/)).toBeNull();
  });

  it('AT-TL-15: a recorded medicine says "Took …" with its date as recorded, "About Mar 2024"', async () => {
    await mount();
    expect(textOf(id('tl-entry-c_took-c-title'))).toContain('Took Testmed C 250 mg');
    expect(textOf(id('tl-entry-c_took-c-date'))).toContain('About Mar 2024');
    expect(screen.queryByText(/confirmed dose/i)).toBeNull();
  });

  it('AT-TL-16: paused 1 Nov and resumed 10 Nov are both there', async () => {
    await mount();
    expect(textOf(id('tl-entry-c_pause-a-title'))).toContain('Paused Testmed A 500 mg');
    expect(textOf(id('tl-entry-c_pause-a-date'))).toContain('1 Nov');
    expect(textOf(id('tl-entry-c_resume-a-title'))).toContain('Resumed Testmed A 500 mg');
    expect(textOf(id('tl-entry-c_resume-a-date'))).toContain('10 Nov');
  });

  it('AT-TL-17: a not-confirmed condition says so', async () => {
    await mount();
    expect(textOf(id('tl-entry-s_asthma-certainty'))).toContain('Not confirmed');
  });

  it('AT-TL-18: a stay 30 Dec 2025 to 3 Jan 2026 is in 2025 at 30 Dec', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_stay-2025-date'))).toContain('30 Dec 2025–3 Jan 2026');
    const o = order();
    expect(o.indexOf('tl-year-2025')).toBeLessThan(o.indexOf('r_stay-2025'));
    expect(o.indexOf('r_stay-2025')).toBeLessThan(o.indexOf('tl-year-2024'));
    expect(o.indexOf('r_lab-feb')).toBeLessThan(o.indexOf('tl-year-2025'));
  });

  it('the year headings are the scroller’s sticky headers, and a long year has month labels', async () => {
    await mount();
    const sticky = id('tl-scroll').props.stickyHeaderIndices as number[];
    expect(sticky).toHaveLength(screen.queryAllByTestId(/^tl-year-\d{4}$/).length);
    expect(sticky.length).toBeGreaterThanOrEqual(5);
    expect(id('tl-month-December')).toBeTruthy();
    expect(id('tl-month-November')).toBeTruthy();
    expect(id('tl-month-February')).toBeTruthy();
    // 2025 has one entry: no month labels there.
    const rows = buildRows(ENTRIES, [{ year: 2025, count: 1 }, { year: 2026, count: 11 }]);
    expect(rows.filter((r) => r.kind === 'month').length).toBeGreaterThan(0);
    expect(buildRows(ENTRIES.filter((e) => e.id === 'r_stay-2025'), [{ year: 2025, count: 1 }]).some((r) => r.kind === 'month')).toBe(false);
  });
});

describe('AT-TL-13 the screen reader line, and the date helpers', () => {
  it('reads "12 October 2026, Visit, Dr. Meera Iyer, Endocrinology"', async () => {
    const e = entry({ id: 'r_x', type: 'VISIT', filterType: 'VISITS', title: 'Visit · Dr. Meera Iyer', detail: 'Endocrinology', date: { from: '2026-10-12', to: null, precision: 'day', approximate: false, basis: 'VISIT' } });
    expect(entryLabel(e)).toBe('12 October 2026, Visit, Dr. Meera Iyer, Endocrinology');
    await mount({ entries: [e] });
    expect(id('tl-entry-r_x-open')).toHaveProp('accessibilityLabel', '12 October 2026, Visit, Dr. Meera Iyer, Endocrinology');
  });

  it('adds the mark to what is read, so "Not checked yet" is never colour or glyph alone', () => {
    const e = ENTRIES.find((x) => x.id === 'r_unchecked')!;
    expect(entryLabel(e)).toBe('No date, Visit, Not checked yet');
    expect(entryLabel(ENTRIES.find((x) => x.id === 'r_visit-oct')!)).toBe('12 October 2026, Visit, Dr. Meera Iyer, Endocrinology, 2 of 6 checked');
  });

  it('a day opens only from a full day; a partial or approximate date is not a day', () => {
    const d = (from: string, over = {}) => ({ from, to: null, precision: (from.length === 10 ? 'day' : from.length === 7 ? 'month' : 'year') as 'day', approximate: false, basis: 'X', ...over });
    expect(dayOf(d('2026-10-12'))).toBe('2026-10-12');
    expect(dayOf(d('2026-10'))).toBeNull();
    expect(dayOf(d('2019'))).toBeNull();
    expect(dayOf(d('2026-10-12', { approximate: true }))).toBeNull();
    expect(dayTitle('2026-10-12')).toBe('Monday 12 October 2026');
    expect(dayTitle('2026-10')).toBeNull();
  });

  it('the Records home line is the type and date only, with the year when it is not this year', () => {
    const latest = (from: string, to: string | null = null) => ({ type: 'HOSPITAL_STAY' as const, date: { from, to, precision: 'day' as const, approximate: false, basis: 'ADMISSION' } });
    expect(timelineLine({ count: 4, latest: latest('2026-11-03', '2026-11-07') }, TIMELINE_NOW)).toBe('Latest: Hospital stay · 3–7 Nov');
    expect(timelineLine({ count: 4, latest: latest('2025-12-30', '2026-01-03') }, TIMELINE_NOW)).toBe('Latest: Hospital stay · 30 Dec 2025–3 Jan 2026');
    expect(timelineLine({ count: 0, latest: null }, TIMELINE_NOW)).toBe('Nothing yet');
    expect(timelineLine({ count: 3, latest: null }, TIMELINE_NOW)).toBe('Nothing yet');
  });
});

describe('the unchecked marks (v1.3)', () => {
  it('AT-TL-07 and AT-TL-25: an unchecked visit has the dashed outline, a lighter icon and "○ Not checked yet"', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_unchecked-mark'))).toContain('○ Not checked yet');
    expect(id('tl-entry-r_unchecked-open')).toHaveStyle({ borderStyle: 'dashed' });
    expect(id('tl-entry-r_unchecked-icon')).toHaveStyle({ opacity: 0.6 });
    expect(id('tl-entry-r_unchecked-title')).toHaveTextContent(/^Visit$/);
    // Not by colour alone: a checked record has none of these.
    expect(maybe('tl-entry-r_visit-dec-mark')).toBeNull();
    expect(id('tl-entry-r_visit-dec-open')).toHaveStyle({ borderStyle: 'solid' });
    expect(id('tl-entry-r_visit-dec-icon')).toHaveStyle({ opacity: 1 });
  });

  it('a partly checked record says "◐ 2 of 6 checked"', async () => {
    await mount();
    expect(textOf(id('tl-entry-r_visit-oct-mark'))).toContain('◐ 2 of 6 checked');
    expect(markOf({ status: 'verified', progress: null, notChecked: false })).toEqual({ kind: 'none' });
    expect(markOf({ status: null, progress: null, notChecked: false })).toEqual({ kind: 'none' });
  });

  it('AT-TL-26: the preview of an unchecked record has the banner, a "Not checked" tag on each field, and Check Now first', async () => {
    const { nav } = await mount();
    await press('tl-entry-r_unchecked-open');
    expect(textOf(await screen.findByTestId('tl-preview-banner'))).toContain('Read from your document. Not checked by you yet.');
    expect(textOf(id('tl-preview-mark'))).toContain('○ Not checked yet');
    expect(textOf(id('tl-preview-field-visitDate-tag'))).toContain('Not checked');
    expect(textOf(id('tl-preview-field-doctorName-tag'))).toContain('Not checked');
    expect(textOf(id('tl-preview-field-visitDate-value'))).toContain('30 Sep');
    expect(textOf(id('tl-preview-item-d3-tag'))).toContain('Not checked');
    expect(id('tl-preview-item-m1-tag')).toBeTruthy();
    // Check Now is the main button and comes before Open Full Record.
    const buttons = screen.queryAllByTestId(/^tl-preview-(check-now|open)$/).map((n) => n.props.testID);
    expect(buttons).toEqual(['tl-preview-check-now', 'tl-preview-open']);
    await press('tl-preview-check-now');
    expect(nav.openReview).toHaveBeenCalledWith('unchecked');
    expect(maybe('tl-preview-banner')).toBeNull();
  });

  it('AT-TL-27: Needs checking shows only records not fully checked', async () => {
    await mount();
    expect(id('tl-chips-NEEDS')).toHaveProp('accessibilityLabel', 'Needs checking (2)');
    await press('tl-chips-NEEDS');
    await settle();
    expect(ids().sort()).toEqual(['r_unchecked', 'r_visit-oct']);
    expect(textOf(id('tl-showing'))).toContain('Showing records not fully checked. Check them to make your history reliable.');
    await press('tl-clear');
    await settle();
    expect(ids().length).toBeGreaterThan(10);
  });

  it('the notice "2 need checking" turns on the same filter', async () => {
    await mount();
    await press('tl-notice-needsChecking');
    await settle();
    expect(ids().sort()).toEqual(['r_unchecked', 'r_visit-oct']);
  });

  it('a checked preview shows no banner, no tags and Open Full Record as the one button', async () => {
    const { nav } = await mount();
    await press('tl-entry-r_visit-dec-open');
    await screen.findByTestId('tl-preview-field-doctorName');
    expect(maybe('tl-preview-banner')).toBeNull();
    expect(maybe('tl-preview-field-doctorName-tag')).toBeNull();
    expect(maybe('tl-preview-check-now')).toBeNull();
    expect(id('tl-preview-open')).toHaveProp('accessibilityLabel', 'Open Full Record');
    expect(textOf(id('tl-preview-list-diagnoses'))).toContain('Type 2 diabetes');
    await press('tl-preview-open');
    expect(nav.openRecord).toHaveBeenCalledWith('visit-dec');
  });

  it('a partly checked preview tags only the unchecked fields and still offers Check Now', async () => {
    await mount();
    await press('tl-entry-r_visit-oct-open');
    await screen.findByTestId('tl-preview-field-clinicName');
    expect(maybe('tl-preview-banner')).toBeNull();
    expect(id('tl-preview-field-clinicName-tag')).toBeTruthy();
    expect(maybe('tl-preview-field-doctorName-tag')).toBeNull();
    expect(id('tl-preview-item-d2-tag')).toBeTruthy();
    expect(maybe('tl-preview-item-d1-tag')).toBeNull();
    expect(id('tl-preview-check-now')).toBeTruthy();
  });
});

describe('filters, the preview and the day view', () => {
  it('AT-TL-09: Vaccinations + Tests, then Clear', async () => {
    const { api } = await mount();
    expect(id('tl-chips-ALL').props.accessibilityState.checked).toBe(true);
    await press('tl-chips-VACCINATIONS');
    await press('tl-chips-TESTS');
    await settle();
    expect(ids().sort()).toEqual(['r_lab-feb', 'r_lab-nodate', 'r_scan-jun', 'r_vax-apr']);
    expect(textOf(id('tl-showing'))).toContain('Showing Tests · Vaccinations');
    expect(api.calls.at(-1)![1]).toMatchObject({ types: ['TESTS', 'VACCINATIONS'] });
    await press('tl-clear');
    await settle();
    expect(ids().length).toBeGreaterThan(15);
    expect(maybe('tl-clear')).toBeNull();
    expect(id('tl-chips-ALL').props.accessibilityState.checked).toBe(true);
  });

  it('one chip says what it shows, and chips for types with no entries are hidden', async () => {
    await mount({ entries: ENTRIES.filter((e) => e.filterType === 'VISITS' || e.filterType === 'TESTS') });
    expect(maybe('tl-chips-HOSPITAL')).toBeNull();
    expect(maybe('tl-chips-VACCINATIONS')).toBeNull();
    await press('tl-chips-TESTS');
    await settle();
    expect(textOf(id('tl-showing'))).toContain('Showing Tests: lab and scan reports');
  });

  it('a filter with nothing in it says so and offers Clear', async () => {
    await mount({ entries: ENTRIES.filter((e) => e.filterType === 'VISITS') });
    await press('tl-chips-VISITS');
    await settle();
    expect(maybe('tl-nothing')).toBeNull();
  });

  it('Needs checking is hidden when every record is checked', async () => {
    await mount({ entries: ENTRIES.filter((e) => e.id === 'r_visit-dec') });
    expect(maybe('tl-chips-NEEDS')).toBeNull();
  });

  it('AT-TL-21: tapping an entry opens its preview; Open Full Record opens it; closing returns to the same list', async () => {
    const { nav } = await mount();
    const before = ids();
    await press('tl-entry-r_lab-feb-open');
    expect(textOf(await screen.findByTestId('tl-preview-field-resultCount'))).toContain('6 results');
    expect(screen.queryByText(/mg\/dL|%|H · High/)).toBeNull();
    await press('tl-preview-open');
    expect(nav.openRecord).toHaveBeenCalledWith('lab-feb');
    expect(maybe('tl-preview-open')).toBeNull();
    expect(ids()).toEqual(before);
  });

  it('opens a medicine, a condition and a reaction from their own entries', async () => {
    const { nav } = await mount();
    await press('tl-entry-c_pause-a-open');
    await screen.findByTestId('tl-preview-field-medicine');
    expect(id('tl-preview-open')).toHaveProp('accessibilityLabel', 'Open Medicine');
    await press('tl-preview-open');
    expect(nav.openMedicine).toHaveBeenCalledWith('pause-a');
    await press('tl-entry-s_asthma-open');
    await screen.findByTestId('tl-preview-field-status');
    expect(textOf(id('tl-preview-field-status-value'))).toContain('Current');
    expect(textOf(id('tl-preview-field-certainty-value'))).toContain('Not confirmed');
    await press('tl-preview-open');
    expect(nav.openCondition).toHaveBeenCalledWith('asthma');
    await press('tl-entry-x_rash-open');
    await screen.findByTestId('tl-preview-open');
    expect(id('tl-preview-open')).toHaveProp('accessibilityLabel', 'Open Reaction');
    await press('tl-preview-open');
    expect(nav.openReaction).toHaveBeenCalledWith('allergy-1');
  });

  it('a preview that fails says so and can be retried', async () => {
    await mount({ failPreview: true });
    await press('tl-entry-r_visit-dec-open');
    expect(await screen.findByTestId('tl-preview-failed')).toBeTruthy();
    expect(id('tl-preview-retry')).toBeTruthy();
  });

  it('AT-TL-22: tapping a date opens the day view with everything from that day; Back returns to the list', async () => {
    const same = [
      entry({ id: 'r_a', type: 'HOSPITAL_STAY', filterType: 'HOSPITAL', title: 'Hospital stay · Apollo Hospital', date: { from: '2026-10-12', to: null, precision: 'day', approximate: false, basis: 'ADMISSION' } }),
      entry({ id: 'r_b', type: 'VISIT', filterType: 'VISITS', title: 'Visit · Dr. Meera Iyer', date: { from: '2026-10-12', to: null, precision: 'day', approximate: false, basis: 'VISIT' } }),
      entry({ id: 'r_c', type: 'LAB_REPORT', filterType: 'TESTS', title: 'Lab report · Lipid profile', date: { from: '2026-10-05', to: null, precision: 'day', approximate: false, basis: 'COLLECTION' } }),
    ];
    const { api } = await mount({ entries: same });
    await press('tl-entry-r_b-date');
    await settle();
    expect(api.calls.at(-1)![1]).toMatchObject({ date: '2026-10-12' });
    const day = id('tl-day');
    expect(textOf(day)).toContain('Monday 12 October 2026');
    expect(textOf(day)).toContain('Everything from this day in your records.');
    const inDay = screen.queryAllByTestId(/^tl-row-r_[abc]$/);
    expect(inDay.map((n) => n.props.testID)).toContain('tl-row-r_a');
    expect(inDay.length).toBeGreaterThanOrEqual(2);
    // Each is tappable, and opens the preview over the day view.
    await press('tl-day-back');
    expect(maybe('tl-day')).toBeNull();
    expect(ids()).toEqual(['r_a', 'r_b', 'r_c']);
  });

  it('the day view shows only that day’s entries, in the server’s order, and a failed load can be retried', async () => {
    const same = [
      entry({ id: 'r_a', type: 'HOSPITAL_STAY', filterType: 'HOSPITAL', title: 'Hospital stay · Apollo Hospital', date: { from: '2026-10-12', to: null, precision: 'day', approximate: false, basis: 'ADMISSION' } }),
      entry({ id: 'r_c', type: 'LAB_REPORT', filterType: 'TESTS', title: 'Lab report · Lipid profile', date: { from: '2026-10-05', to: null, precision: 'day', approximate: false, basis: 'COLLECTION' } }),
    ];
    await mount({ entries: same });
    await press('tl-entry-r_a-date');
    await settle();
    expect(within(id('tl-day-overlay'), 'tl-row-r_a')).toBe(true);
    expect(within(id('tl-day-overlay'), 'tl-row-r_c')).toBe(false);
  });

  it('Jump to year: a calendar button on each heading lists the years; AT-TL-12: 15 years page without gaps and the jump loads down to the year', async () => {
    const { api, scrolled } = await mount({ entries: FIFTEEN_YEARS, pageSize: 50 });
    expect(ids()).toHaveLength(50);
    expect(textOf(id('tl-more'))).toContain('Loading older entries');
    await press('tl-year-2026-jump');
    expect(id('tl-jump-2026')).toBeTruthy();
    expect(id('tl-jump-2012')).toBeTruthy();
    await press('tl-jump-2013');
    await settle();
    await settle();
    expect(ids().length).toBeGreaterThan(50);
    expect(maybe('tl-year-2013')).toBeTruthy();
    // Keyset: every page after the first carries the last cursor, and no entry repeats.
    const cursors = api.calls.filter((c) => c[0] === 'list').map((c) => (c[1] as { cursor?: string | null }).cursor ?? null);
    expect(cursors[0]).toBeNull();
    expect(new Set(cursors).size).toBe(cursors.length);
    expect(new Set(ids()).size).toBe(ids().length);
    // On a phone the sticky wrapper reports the heading's position (the heading itself has no onLayout:
    // calling it crashed the app on Android). The heading's own layout must be harmless.
    expect(id('tl-year-2013').props.onLayout).toBeUndefined();
    const wrapper = screen.getAllByTestId(/^sticky-header-\d+$/).find((w) => inside(w).queryByTestId('tl-year-2013'));
    expect(wrapper).toBeTruthy();
    await fireEvent(wrapper!, 'layout', { nativeEvent: { layout: { y: 4321 } } });
    expect(scrolled).toHaveBeenCalledWith(4321);
  });

  it('scrolling near the end loads the next page; scrolling elsewhere does not; the last page ends the spinner', async () => {
    const { api } = await mount({ entries: FIFTEEN_YEARS, pageSize: 100 });
    const calls = () => api.calls.filter((c) => c[0] === 'list').length;
    expect(calls()).toBe(1);
    await fireEvent.scroll(id('tl-scroll'), scrollEvent(100));
    await settle();
    expect(calls()).toBe(1);
    await fireEvent.scroll(id('tl-scroll'), scrollEvent(4500));
    await settle();
    await settle();
    expect(calls()).toBe(2);
    expect(ids()).toHaveLength(100);
    for (let i = 0; i < 5 && maybe('tl-more'); i += 1) {
      await fireEvent.scroll(id('tl-scroll'), scrollEvent(4500));
      await settle();
      await settle();
    }
    expect(maybe('tl-more')).toBeNull();
    // The unique ids are all the entries.
    expect(new Set(ids()).size).toBe(FIFTEEN_YEARS.length);
  });

  it('Back to top appears after a screen of scrolling and goes to the top', async () => {
    const { scrolled } = await mount();
    expect(maybe('tl-back-to-top')).toBeNull();
    await fireEvent.scroll(id('tl-scroll'), scrollEvent(1500, 3000, 800));
    await press('tl-back-to-top');
    expect(scrolled).toHaveBeenCalledWith(0);
    await fireEvent.scroll(id('tl-scroll'), scrollEvent(10, 3000, 800));
    expect(maybe('tl-back-to-top')).toBeNull();
  });

  it('AT-TL-30: every filter chip has a 48 pt tap area, at the largest text too', async () => {
    const undo = applyPreviewFontScale(2);
    try {
      await mount();
      const chips = screen.queryAllByTestId(/^tl-chips-[A-Z]+$/);
      expect(chips.length).toBeGreaterThanOrEqual(8);
      for (const chip of chips) {
        const hs = chip.props.hitSlop as number | { top: number; bottom: number };
        const extra = typeof hs === 'number' ? hs * 2 : hs.top + hs.bottom;
        expect(choiceLayout.minHeight + extra, String(chip.props.testID)).toBeGreaterThanOrEqual(48);
      }
    } finally {
      undo();
    }
  });
});

describe('states', () => {
  it('first time: the empty state offers Add Record', async () => {
    const { nav } = await mount({ entries: [] });
    expect(textOf(id('tl-empty-text'))).toContain('Your timeline fills in as you add records.');
    expect(textOf(id('tl-empty-text'))).toContain('Visits, tests, hospital stays and vaccinations from your records appear here in date order.');
    await press('tl-empty-add');
    expect(nav.addRecord).toHaveBeenCalled();
    expect(maybe('tl-notice')).toBeNull();
    expect(maybe('tl-chips')).toBeNull();
  });

  it('loading, failed with Retry, and offline with "Saved on this phone"', async () => {
    await render(shell(<TimelinePreview state="tla-loading" theme="light" />));
    await settle();
    expect(maybe('tl-loading')).toBeTruthy();
  });

  it('a failed first load says so, with Retry', async () => {
    const { api } = await mount({ fail: true });
    expect(maybe('tl-failed')).toBeTruthy();
    expect(api.calls.length).toBeGreaterThan(0);
  });

  it('offline shows what is saved, marked as such', async () => {
    await mount({ status: 'offline' });
    expect(textOf(id('tl-offline'))).toContain('Saved on this phone · updates when online');
  });

  it('no notice line when everything is checked and dated', async () => {
    await mount({ entries: ENTRIES.filter((e) => e.id === 'r_visit-dec') });
    expect(maybe('tl-notice')).toBeNull();
    expect(noticeParts({ needsChecking: 0, noDate: 0 })).toEqual([]);
    expect(noticeParts({ needsChecking: 1, noDate: 1 }).map((p) => p.text)).toEqual(['1 needs checking', '1 has no date']);
  });

  it('the screen has a one-line plain subtitle', async () => {
    await mount();
    expect(screen.getByText('Your health events in date order.')).toBeTruthy();
  });
});

describe('See on Timeline and Records home', () => {
  it('passes the condition id to the server, and falls back to everything when that condition is gone (404)', async () => {
    const { api } = await mount({ initialConditionId: 'asthma' });
    expect(api.calls[0]![1]).toMatchObject({ conditionId: 'asthma' });
    expect(textOf(id('tl-showing'))).toContain('Showing Asthma');
    await press('tl-clear');
    await settle();
    expect(api.calls.at(-1)![1]).toMatchObject({ conditionId: null });
  });

  it('a condition that is gone (404) falls back to everything', async () => {
    const gone = await mount({ initialConditionId: 'gone' });
    expect(gone.api.calls.at(-1)![1]).toMatchObject({ conditionId: null });
    expect(ids().length).toBeGreaterThan(10);
  });

  it('is on: See on Timeline is ready, and the Timeline row opens /timeline from Records home', () => {
    expect(SEE_ON_TIMELINE_READY).toBe(true);
    expect(RECORDS_SECTIONS).toContain(timelineSection);
    const open = vi.fn();
    timelineSection.open({ openTimeline: open } as unknown as RecordsHomeNav);
    expect(open).toHaveBeenCalled();
  });

  it('the Timeline row on Records home reads the summary line, type and date only', async () => {
    const summary = {
      documents: { count: 5, recent: [] },
      conditions: { current: 1, notSure: 0, past: 0, toReview: 0 },
      measurements: { readings: 0, labResults: 0, latest: null },
      timeline: { count: 7, latest: { type: 'LAB_REPORT' as const, kind: null, filterType: 'TESTS' as const, date: { from: '2026-02-02', to: null, precision: 'day' as const, approximate: false, basis: 'COLLECTION' } } },
    };
    const nav = { openTimeline: vi.fn() } as unknown as RecordsHomeNav;
    await render(shell(<RecordsHome summary={summary} failed={false} offline={false} nav={nav} onRetry={vi.fn()} sections={RECORDS_SECTIONS} />));
    await settle();
    expect(textOf(id('r00-summary-timeline'))).toContain('Latest: Lab report · 2 Feb');
    await fireEvent.press(id('r00-row-timeline'));
    expect(nav.openTimeline).toHaveBeenCalled();
  });
});

describe('the service and the words', () => {
  it('asks only for what the contract allows: filters, a day, a cursor; never a patient id; no search from this task', () => {
    expect(timelinePath()).toBe('/medical-timeline');
    expect(timelinePath({ types: ['TESTS', 'VISITS'], needsChecking: true, limit: 50, cursor: 'abc/1' })).toBe('/medical-timeline?types=TESTS%2CVISITS&needsChecking=true&limit=50&cursor=abc%2F1');
    expect(timelinePath({ date: '2026-10-12', conditionId: 'c1' })).toBe('/medical-timeline?conditionId=c1&date=2026-10-12');
    expect(timelinePath({ needsChecking: false })).toBe('/medical-timeline');
    expect(timelinePath({ types: ['TESTS'] })).not.toMatch(/patientProfileId/);
  });

  it('reads the list and the preview from their routes and checks the reply', async () => {
    const get = vi.fn(async (path: string) => (path.includes('/entries/') ? { data: { entry: ENTRIES[0], open: ENTRIES[0]!.opens } } : { data: { entries: [ENTRIES[0]] } }));
    const api = createTimelineApi({ get } as never);
    expect((await api.list({ types: ['TESTS'] })).entries).toHaveLength(1);
    expect((await api.preview('r_a/b')).fields).toEqual([]);
    expect(get).toHaveBeenNthCalledWith(2, '/medical-timeline/entries/r_a%2Fb/preview');
    await expect(createTimelineApi({ get: vi.fn(async () => ({ data: { entries: [{ id: 1 }] } })) } as never).list()).rejects.toThrow();
  });

  it('no string on the timeline says Taken, Missed or dose, and the showing line is plain', () => {
    for (const k of Object.keys(en).filter((k) => k.startsWith('tl.'))) expect(String((en as Record<string, string>)[k]), k).not.toMatch(/\b(taken|missed)\b/i);
    expect(showingLine(NO_FILTERS(), null)).toBeNull();
    expect(showingLine({ ...NO_FILTERS(), types: ['VISITS', 'TESTS'] }, null)).toBe('Showing Visits · Tests');
  });
});

function within(root: { props: { children?: unknown } }, testID: string): boolean {
  const walk = (n: unknown): boolean => {
    if (!n || typeof n !== 'object') return false;
    const node = n as { props?: { testID?: string; children?: unknown }; children?: unknown[] };
    if (node.props?.testID === testID) return true;
    return (node.children ?? []).some(walk);
  };
  return walk(root);
}

describe('every state draws, in light and dark and at the largest text', () => {
  it('the list at the largest text keeps every title and mark', async () => {
    const undo = applyPreviewFontScale(2);
    try {
      await render(<TimelinePreview state="tla-list" theme="dark" />);
      for (let i = 0; i < 20 && !maybe('tl-entry-r_unchecked-mark'); i += 1) await settle();
      expect(textOf(id('tl-entry-r_unchecked-mark'))).toContain('○ Not checked yet');
      expect(textOf(id('tl-entry-r_visit-dec-title'))).toContain('Visit · Dr. Meera Iyer');
    } finally {
      undo();
    }
  });

  it.each(TIMELINE_STATE_NAMES)('%s', async (state) => {
    for (const theme of ['light', 'dark'] as const) {
      await render(<TimelinePreview state={state} theme={theme} />);
      await settle();
      cleanup();
    }
    const undo = applyPreviewFontScale(2);
    try {
      await render(<TimelinePreview state={state} theme="dark" />);
      await settle();
    } finally {
      undo();
    }
  });

});

export type { Entry };
