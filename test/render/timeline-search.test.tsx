// Plan v2 Phase 9 T12: R-TL-01 §2a. Search (AT-TL-23), the Condition filter and its counts card (AT-TL-20, 28),
// See on Timeline (AT-TL-24), a count that adds a type (AT-TL-29) and the combined "Showing … · Clear" line.
// Search finds checked words only, and the server decides that: the app shows the server's results. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en } from '../../design/strings';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createSessionCache } from '../../services/auth/session-cache';
import { timelinePath } from '../../services/timeline/timeline-service';
import { TimelineScreen, type TimelineNav } from '../../features/timeline/Timeline';
import { NO_FILTERS, countParts, highlightPieces, nothingIn, showingLine } from '../../features/timeline/timelineModel';
import { TimelinePreview } from '../../features/dev-preview/TimelinePreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { TIMELINE_NOW, fakeTimelineApi, type FakeTimeline, type FakeTimelineOptions } from '../../features/dev-preview/timelineFixtures';
import { fakeConditionsApi } from '../../features/dev-preview/conditionsFixtures';
import type { ConditionCard, TimelineQuery } from '../../services/timeline/timeline-types';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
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
const settle = (ms = 40) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const settleAll = async () => {
  for (let i = 0; i < 6; i += 1) await settle();
};
const until = async (ready: () => boolean) => {
  for (let i = 0; i < 40 && !ready(); i += 1) await settle();
};
const press = async (s: string) => {
  await fireEvent.press(id(s));
  await settleAll();
};
const type = async (text: string) => {
  await fireEvent.changeText(id('tl-search-input'), text);
  await settleAll();
};
const ids = () => screen.queryAllByTestId(/^tl-row-/).map((n) => String(n.props.testID).replace('tl-row-', ''));
const lists = (api: FakeTimeline): TimelineQuery[] => api.calls.filter((c) => c[0] === 'list').map((c) => c[1] as TimelineQuery);
const lastList = (api: FakeTimeline): TimelineQuery => lists(api).at(-1)!;

const nav = () => ({ openRecord: vi.fn(), openReview: vi.fn(), openMedicine: vi.fn(), openCondition: vi.fn(), openReaction: vi.fn(), openSuggestions: vi.fn(), addRecord: vi.fn() }) satisfies TimelineNav;

const ASTHMA_CARD: Partial<ConditionCard> = {
  name: 'Asthma',
  includesNotChecked: 2,
  moreRecordsMention: 2,
  counts: { visits: 6, hospitalStays: 2, medicines: 4, tests: 3, vaccinations: 1, prescriptions: 2, otherDocuments: 1 },
};

async function mount(opts: FakeTimelineOptions & { conditionId?: string; q?: string; debounceMs?: number; theme?: 'light' | 'dark'; cache?: ReturnType<typeof createSessionCache> } = {}) {
  const { conditionId, q, debounceMs = 60, theme = 'light', cache, ...rest } = opts;
  const api = fakeTimelineApi({ cards: { 'con-3': ASTHMA_CARD, 'con-4': { name: 'Migraine', isPrivate: true, since: null, counts: { visits: 0, hospitalStays: 0, medicines: 0, tests: 0, vaccinations: 0, prescriptions: 0, otherDocuments: 0 } } }, ...rest });
  const conditions = fakeConditionsApi();
  const n = nav();
  await render(
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <TimelineScreen
          onBack={vi.fn()}
          nav={n}
          api={api}
          conditions={conditions}
          debounceMs={debounceMs}
          now={() => TIMELINE_NOW}
          cache={(cache ?? createSessionCache<never>()) as never}
          initialConditionId={conditionId}
          initialFilters={q ? { q } : undefined}
        />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  await settleAll();
  return { api, nav: n, conditions };
}

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
});

describe('search', () => {
  it('AT-TL-23: "Apollo" shows the matching entries in date order with the match in bold; × returns to everything', async () => {
    const { api } = await mount();
    expect(maybe('tl-search')).not.toBeNull();
    await type('Apollo');
    await settle(120);
    expect(ids()).toEqual(['r_stay-nov', 'r_stay-2025']);
    expect(lastList(api).q).toBe('Apollo');
    expect(textOf(id('tl-entry-r_stay-nov-bold'))).toBe('Apollo');
    expect(textOf(id('tl-entry-r_stay-nov-matched'))).toBe('Hospital stay · Apollo Hospital');
    expect(textOf(id('tl-showing'))).toBe('Showing Search “Apollo”');
    await press('tl-search-clear');
    expect(ids()).toContain('r_visit-dec');
    expect(ids().length).toBeGreaterThan(5);
    expect(maybe('tl-showing')).toBeNull();
    expect(lastList(api).q).toBeUndefined();
  });

  it('asks the server once after the pause, not at every key', async () => {
    const { api } = await mount({ debounceMs: 150 });
    const before = lists(api).length;
    for (const text of ['a', 'ap', 'apo', 'apol']) await fireEvent.changeText(id('tl-search-input'), text);
    await settle(60);
    expect(lists(api).length).toBe(before);
    await fireEvent.changeText(id('tl-search-input'), 'apollo');
    await settle(260);
    await settleAll();
    const searches = lists(api).slice(before).filter((q) => q.q);
    expect(searches.map((q) => q.q)).toEqual(['apollo']);
  });

  it('words with spaces and capitals are sent as typed, trimmed, and never with an id of the person', async () => {
    const { api } = await mount();
    await type('  Dr.   Meera ');
    await settle(120);
    expect(lastList(api).q).toBe('Dr. Meera');
    expect(Object.keys(lastList(api))).not.toContain('patientProfileId');
    expect(timelinePath(lastList(api))).not.toMatch(/patient/i);
    expect(timelinePath(lastList(api))).toContain('q=Dr.%20Meera');
  });

  it('a record not checked yet never matches: the server leaves it out, and the app shows what the server sends', async () => {
    await mount();
    await type('Visit');
    await settle(120);
    expect(ids()).not.toContain('r_unchecked');
    expect(ids()).toContain('r_visit-dec');
  });

  it('shows the server\'s results only: nothing is filtered or added on the phone', async () => {
    const base = fakeTimelineApi();
    const api = { ...base, list: (q?: TimelineQuery) => base.list({ ...q, q: undefined }) };
    await render(
      <ThemeProvider scheme="light">
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
          <TimelineScreen onBack={vi.fn()} nav={nav()} api={api} conditions={fakeConditionsApi()} debounceMs={0} now={() => TIMELINE_NOW} cache={createSessionCache<never>() as never} initialFilters={{ q: 'zzz' }} />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );
    await settleAll();
    // The server (here) matched everything: the app does not second-guess it by searching the text itself.
    expect(ids().length).toBeGreaterThan(10);
    expect(screen.queryAllByTestId(/-bold$/)).toHaveLength(0);
  });

  it('nothing found: a clear empty state that says only checked words are searched, and Clear restores everything', async () => {
    const { api } = await mount();
    await type('zzz');
    await settle(120);
    expect(textOf(id('tl-nothing-text'))).toContain('Nothing found for “zzz”.');
    expect(textOf(id('tl-nothing-text'))).toContain('Only words you have checked are searched.');
    expect(ids()).toEqual([]);
    expect(maybe('tl-search')).not.toBeNull();
    await press('tl-nothing-clear');
    expect(maybe('tl-nothing')).toBeNull();
    expect(ids().length).toBeGreaterThan(5);
    expect(id('tl-search-input').props.value).toBe('');
    expect(lastList(api).q).toBeUndefined();
  });

  it('a search is not kept: not in the session cache, not in a log', async () => {
    const cache = createSessionCache<never>();
    const set = vi.spyOn(cache, 'set');
    const logs = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error'), vi.spyOn(console, 'info'), vi.spyOn(console, 'debug')];
    await mount({ cache });
    const keptBefore = set.mock.calls.length;
    await type('Apollo');
    await settle(120);
    expect(ids().length).toBe(2);
    expect(set.mock.calls.length).toBe(keptBefore);
    for (const call of set.mock.calls) expect(String(call[0])).not.toContain('Apollo');
    for (const log of logs) expect(JSON.stringify(log.mock.calls)).not.toContain('Apollo');
  });

  it('searching for the words of a restricted record finds nothing (D6)', async () => {
    await mount();
    await type('Restricted');
    await settle(120);
    expect(ids()).not.toContain('r_restricted');
  });
});

describe('the Condition filter', () => {
  it('AT-TL-20: choose Asthma from the list; the card shows plain counts and "2 more records mention Asthma · Review"', async () => {
    const { api, nav: n, conditions } = await mount();
    await press('tl-condition-chip');
    expect(conditions.calls.some((c) => c[0] === 'list')).toBe(true);
    // Current first, then Past; a removed condition is not offered.
    const names = screen.queryAllByTestId(/^tl-picker-con-\d+$/).map((r) => String(r.props.accessibilityLabel));
    expect(names.slice(0, 4)).toEqual(['Asthma', 'High blood pressure', 'Migraine, Private', 'Type 2 diabetes']);
    expect(names.slice(-2)).toEqual(['Appendicitis', 'Dengue']);
    expect(names.join('|')).not.toMatch(/Anaemia/);
    await press('tl-picker-con-3');
    expect(lastList(api).conditionId).toBe('con-3');
    expect(maybe('tl-picker-con-3')).toBeNull;
    expect(textOf(id('tl-condition-name'))).toBe('Asthma');
    expect(textOf(id('tl-condition-headline'))).toBe('Since 2010 · Doctor confirmed');
    expect(id('tl-condition-count-visits').props.accessibilityLabel).toContain('6 doctor visits');
    expect(textOf(id('tl-condition-count-visits'))).toBe('6doctor visits');
    expect(id('tl-condition-count-hospitalStays').props.accessibilityLabel).toContain('2 hospital stays');
    expect(textOf(id('tl-condition-count-hospitalStays'))).toBe('2hospital stays');
    expect(id('tl-condition-count-medicines').props.accessibilityLabel).toContain('4 medicines');
    expect(textOf(id('tl-condition-count-medicines'))).toBe('4medicines');
    expect(id('tl-condition-count-tests').props.accessibilityLabel).toContain('3 tests');
    expect(textOf(id('tl-condition-count-tests'))).toBe('3tests');
    expect(id('tl-condition-count-vaccinations').props.accessibilityLabel).toContain('1 vaccination');
    expect(textOf(id('tl-condition-count-vaccinations'))).toBe('1vaccination');
    expect(id('tl-condition-count-prescriptions').props.accessibilityLabel).toContain('2 prescriptions');
    expect(textOf(id('tl-condition-count-prescriptions'))).toBe('2prescriptions');
    expect(id('tl-condition-count-otherDocuments').props.accessibilityLabel).toContain('1 other document');
    expect(textOf(id('tl-condition-count-otherDocuments'))).toBe('1other document');
    expect(textOf(id('tl-condition-more'))).toBe('2 more records mention Asthma · Review');
    expect(textOf(id('tl-condition-chip'))).toContain('Condition: Asthma');
    await press('tl-condition-more');
    expect(n.openSuggestions).toHaveBeenCalledTimes(1);
  });

  it('a count of none is left out, and with none at all the card says nothing is linked', async () => {
    await mount({ conditionId: 'con-4' });
    expect(maybe('tl-condition-count-visits')).toBeNull();
    expect(textOf(id('tl-condition-nothing'))).toBe('Nothing is linked to this condition yet.');
    expect(maybe('tl-condition-more')).toBeNull();
    expect(maybe('tl-condition-unchecked')).toBeNull();
  });

  it('a private condition is marked with a lock and the word Private, in the list and on the card', async () => {
    await mount({ conditionId: 'con-4' });
    expect(textOf(id('tl-condition-private'))).toBe('Private');
    expect(id('tl-condition-private')).toHaveProp('accessibilityLabel', 'Private');
    await press('tl-condition-chip');
    expect(textOf(id('tl-picker-con-4-private'))).toBe('Private');
    expect(maybe('tl-picker-con-3-private')).toBeNull();
  });

  it('AT-TL-28: records not checked yet stay in, marked, and the card says "Includes 2 records not checked yet."', async () => {
    await mount({ conditionId: 'con-3' });
    expect(textOf(id('tl-condition-unchecked'))).toBe('Includes 2 records not checked yet.');
    expect(ids()).toContain('r_unchecked');
    expect(textOf(id('tl-entry-r_unchecked-mark'))).toContain('○ Not checked yet');
  });

  it('one record not checked reads in the singular', async () => {
    await mount({ conditionId: 'con-3', cards: { 'con-3': { ...ASTHMA_CARD, includesNotChecked: 1, moreRecordsMention: 1 } } });
    expect(textOf(id('tl-condition-unchecked'))).toBe('Includes 1 record not checked yet.');
    expect(textOf(id('tl-condition-more'))).toBe('1 more record mentions Asthma · Review');
  });

  it('AT-TL-24: See on Timeline opens the timeline already filtered to that condition', async () => {
    const { api } = await mount({ conditionId: 'con-3' });
    expect(lists(api)[0]!.conditionId).toBe('con-3');
    expect(textOf(id('tl-showing'))).toBe('Showing Asthma');
    expect(id('tl-chips-ALL').props.accessibilityState.checked).toBe(true);
  });

  it('a condition that is gone shows everything instead of an error', async () => {
    await mount({ conditionId: 'gone' });
    expect(maybe('tl-failed')).toBeNull();
    expect(ids().length).toBeGreaterThan(5);
    expect(maybe('tl-condition-card')).toBeNull();
  });

  it('choosing All conditions in the picker removes the condition only', async () => {
    const { api } = await mount({ conditionId: 'con-3' });
    await type('Dr');
    await settle(120);
    await press('tl-condition-chip');
    await press('tl-picker-all');
    expect(lastList(api).conditionId).toBeNull();
    expect(lastList(api).q).toBe('Dr');
    expect(maybe('tl-condition-card')).toBeNull();
  });
});

describe('combined filters', () => {
  it('AT-TL-29: tapping "6 doctor visits" makes the filter Asthma + Visits', async () => {
    const { api } = await mount({ conditionId: 'con-3' });
    await press('tl-condition-count-visits');
    expect(lastList(api)).toMatchObject({ conditionId: 'con-3', types: ['VISITS'] });
    expect(textOf(id('tl-showing'))).toBe('Showing Asthma · Visits');
    expect(id('tl-chips-VISITS').props.accessibilityState.checked).toBe(true);
    expect(id('tl-condition-count-visits').props.accessibilityState.selected).toBe(true);
    // A second tap keeps it (a count adds; the chips remove).
    await press('tl-condition-count-visits');
    expect(lastList(api).types).toEqual(['VISITS']);
  });

  it('prescriptions add Medicines and other documents add Visits', async () => {
    const { api } = await mount({ conditionId: 'con-3' });
    await press('tl-condition-count-prescriptions');
    expect(lastList(api).types).toEqual(['MEDICINES']);
    await press('tl-condition-count-otherDocuments');
    expect(lastList(api).types).toEqual(['VISITS', 'MEDICINES']);
  });

  it('type, condition and search work together, the line names all three, and Clear restores everything', async () => {
    const { api } = await mount({ conditionId: 'con-3' });
    await press('tl-condition-count-visits');
    await type('Dr');
    await settle(120);
    await settleAll();
    expect(lastList(api)).toMatchObject({ conditionId: 'con-3', types: ['VISITS'], q: 'Dr' });
    expect(textOf(id('tl-showing'))).toBe('Showing Asthma · Visits · Search “Dr”');
    expect(ids().every((x) => x.startsWith('r_visit') || x === 'r_unchecked' || x === 'r_other-nodate')).toBe(true);
    await press('tl-clear');
    expect(lastList(api)).toMatchObject({ conditionId: null, types: [], needsChecking: false });
    expect(lastList(api).q).toBeUndefined();
    expect(maybe('tl-showing')).toBeNull();
    expect(maybe('tl-condition-card')).toBeNull();
    expect(id('tl-search-input').props.value).toBe('');
    expect(id('tl-chips-ALL').props.accessibilityState.checked).toBe(true);
    expect(ids().length).toBeGreaterThan(10);
  });

  it('a filter with nothing in it offers Clear', async () => {
    await mount({ conditionId: 'con-3' });
    await press('tl-condition-count-tests');
    await type('zzz');
    await settle(120);
    expect(textOf(id('tl-nothing-text'))).toContain('Nothing found for “zzz”.');
    await press('tl-nothing-clear');
    expect(maybe('tl-nothing')).toBeNull();
    expect(maybe('tl-condition-card')).toBeNull();
  });
});

describe('the pure parts', () => {
  it('bolds every searched word, in any case, and never what was not sent', () => {
    expect(highlightPieces('Hospital stay · Apollo Hospital', 'apollo')).toEqual([
      { text: 'Hospital stay · ', bold: false },
      { text: 'Apollo', bold: true },
      { text: ' Hospital', bold: false },
    ]);
    expect(highlightPieces('Dr. Meera Iyer', 'meera dr').filter((p) => p.bold).map((p) => p.text)).toEqual(['Dr', 'Meera']);
    expect(highlightPieces('Testmed A (500 mg)', '(500').filter((p) => p.bold).map((p) => p.text)).toEqual(['(500']);
    expect(highlightPieces('Asthma', '')).toEqual([{ text: 'Asthma', bold: false }]);
    expect(highlightPieces('Asthma', 'zzz')).toEqual([{ text: 'Asthma', bold: false }]);
    expect(highlightPieces('a.b', '.')).toEqual([{ text: 'a', bold: false }, { text: '.', bold: true }, { text: 'b', bold: false }]);
  });

  it('the showing line and the empty line', () => {
    const card = { name: 'Asthma' } as ConditionCard;
    expect(showingLine({ ...NO_FILTERS('c'), types: ['TESTS'], q: 'lab' }, card)).toBe('Showing Asthma · Tests · Search “lab”');
    expect(showingLine({ ...NO_FILTERS(), q: 'lab' }, null)).toBe('Showing Search “lab”');
    expect(showingLine({ ...NO_FILTERS(), types: ['VISITS'] }, null)).toContain('Showing Visits:');
    expect(nothingIn({ ...NO_FILTERS(), q: 'x' })).toBe('Nothing found for “x”.');
    expect(nothingIn({ ...NO_FILTERS(), types: ['TESTS'] })).toBe('Nothing in Tests.');
  });

  it('the counts keep the spec order and singular forms', () => {
    const parts = countParts({ counts: { visits: 1, hospitalStays: 0, medicines: 4, tests: 1, vaccinations: 0, prescriptions: 1, otherDocuments: 0 } });
    expect(parts.map((p) => p.text)).toEqual(['1 doctor visit', '4 medicines', '1 test', '1 prescription']);
    expect(parts.map((p) => p.filter)).toEqual(['VISITS', 'MEDICINES', 'TESTS', 'MEDICINES']);
  });

  it('the new words never say Taken or Missed', () => {
    for (const k of Object.keys(en).filter((k) => /^tl\.(condition|search|showing)\./.test(k))) expect(String((en as Record<string, string>)[k]), k).not.toMatch(/\b(taken|missed)\b/i);
  });
});

describe('dev preview states, in light and dark and at the largest text', () => {
  const STATES = ['tlc-search-results', 'tlc-search-empty', 'tlc-condition-card', 'tlc-condition-private', 'tlc-condition-combined', 'tlc-picker'];
  it.each(STATES)('%s keeps its words, in light and dark', async (state) => {
    for (const theme of ['light', 'dark'] as const) {
      await render(<TimelinePreview state={state} theme={theme} />);
      await until(() => maybe('tl-loading') === null && maybe('tl-scroll') !== null && (maybe('tl-picker-con-4') !== null || maybe('tl-showing') !== null || maybe('tl-condition-card') !== null));
      await settleAll();
      if (state === 'tlc-search-results') expect(ids()).toEqual(['r_stay-nov', 'r_stay-2025']);
      if (state === 'tlc-search-empty') expect(textOf(id('tl-nothing-text'))).toContain('Nothing found for “zzz”.');
      if (state === 'tlc-condition-card') expect(textOf(id('tl-condition-more'))).toContain('2 more records mention Asthma');
      if (state === 'tlc-condition-private') expect(textOf(id('tl-condition-private'))).toBe('Private');
      if (state === 'tlc-condition-combined') expect(textOf(id('tl-showing'))).toBe('Showing Asthma · Visits · Search “dr”');
      if (state === 'tlc-picker') expect(maybe('tl-picker-con-4-private')).not.toBeNull();
      if (theme === 'light') await cleanup();
    }
  });

  it.each(STATES)('%s at the largest text', async (state) => {
    const undo = applyPreviewFontScale(2);
    try {
      await render(<TimelinePreview state={state} theme="dark" />);
      await until(() => maybe('tl-search') !== null && maybe('tl-loading') === null);
      await settleAll();
      if (state === 'tlc-condition-card') {
        expect(id('tl-condition-count-visits').props.accessibilityLabel).toContain('6 doctor visits');
    expect(textOf(id('tl-condition-count-visits'))).toBe('6doctor visits');
        expect(id('tl-condition-count-visits').props.accessibilityRole).toBe('button');
      }
      expect(maybe('tl-search')).not.toBeNull();
    } finally {
      undo();
    }
  });
});

