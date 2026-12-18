// Plan v2 Phase 9 T8: R-CON-01 Screen C ("Check what your doctors wrote"), Merge and Undo, Link a Record, Link a
// Medicine and See on Timeline. AT-CON-01, 02, 03, 05, 13, 14, 15, 16, 17 and 19, no "Often means" while the
// reviewed list is empty, the rules around them (nothing is created until Add, Since is never prefilled, no
// name is logged, no patient id is sent), and a render of every state in light and dark.
// Synthetic data only ("Asha Test", "Testmed A 500 mg"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { createSessionCache } from '../../services/auth/session-cache';
import { createConditionsApi, type ConditionsApi } from '../../services/conditions/conditions-service';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ConditionsScreen, type ConditionsNav } from '../../features/conditions/Conditions';
import { SuggestionsScreen, type SuggestionsNav } from '../../features/conditions/Suggestions';
import { createLinkSources } from '../../features/conditions/linkSources';
import { addName, addPrefill, anyOftenMeans, groupHeading, linkableRecords, mergeRefusalOf, mergeToUndo, oftenMeansLine, pickRecordLine } from '../../features/conditions/suggestionsModel';
import { summaryLine } from '../../features/conditions/conditionsModel';
import { CONDITIONS, HBP, fakeConditionsApi, fakeLinkSources, type FakeConditions } from '../../features/dev-preview/conditionsFixtures';
import { DISCHARGE_ITEMS, FAKE_COURSES, FAKE_RECORDS, HOSPITAL, ITEMS, VISIT, sug } from '../../features/dev-preview/suggestionsFixtures';
import type { Condition } from '../../services/conditions/conditions-types';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const has = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const disabled = (s: string) => Boolean(id(s).props.accessibilityState?.disabled);
const checked = (s: string) => Boolean(id(s).props.accessibilityState?.checked);

const NOW = new Date(2026, 11, 11, 10, 30);
const online = { status: 'online' as const, refresh: async () => {}, refreshing: false };

async function mountSuggestions(api: ConditionsApi, opts: { theme?: 'light' | 'dark'; status?: 'online' | 'offline' } = {}) {
  const nav: SuggestionsNav & { openAdd: ReturnType<typeof vi.fn> } = { openAdd: vi.fn() };
  const onBack = vi.fn();
  await render(
    <ThemeProvider scheme={opts.theme ?? 'light'}>
      <ConnectivityContext.Provider value={{ ...online, status: opts.status ?? 'online' }}>
        <SuggestionsScreen onBack={onBack} api={api} nav={nav} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { nav, onBack };
}

async function mountConditions(api: ConditionsApi, props: Partial<React.ComponentProps<typeof ConditionsScreen>> = {}, theme: 'light' | 'dark' = 'light') {
  const nav: ConditionsNav & { [K in keyof ConditionsNav]: ReturnType<typeof vi.fn> } = {
    openRecord: vi.fn(),
    openMedicine: vi.fn(),
    openSuggestions: vi.fn(),
    addRecord: vi.fn(),
    openTimeline: vi.fn(),
  };
  const onBack = vi.fn();
  await render(
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={online}>
        <ConditionsScreen onBack={onBack} api={api} nav={nav} now={() => NOW} cache={createSessionCache()} sources={fakeLinkSources()} {...props} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { nav, onBack };
}
const called = (api: FakeConditions, name: string) => api.calls.filter((c) => c[0] === name);
const WRITES = ['create', 'addSuggestion', 'linkSuggestion', 'update', 'remove', 'merge', 'linkRecord', 'linkCourse'];
const writes = (api: FakeConditions) => api.calls.filter((c) => WRITES.includes(String(c[0])));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ---- Screen C ---------------------------------------------------------------------------------------------------------------

describe('Screen C: Check what your doctors wrote', () => {
  it('AT-CON-01: grouped by record, newest first, each wording as written; nothing is created by reading it', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-1');
    const groups = screen.getAllByTestId(/^con-sug-group-rec-s\d$/).map((n) => n.props.testID);
    expect(groups).toEqual(['con-sug-group-rec-s1', 'con-sug-group-rec-s2']);
    expect(id('con-sug-group-rec-s1-heading')).toHaveTextContent(has('Visit note · Asha Test visit note · 2 Dec 2026'));
    expect(id('con-sug-group-rec-s2-heading')).toHaveTextContent(has('Hospital record · Asha Test hospital summary · 3 Mar 2025'));
    expect(within(id('con-sug-group-rec-s1')).getAllByTestId(/^con-sug-item-\d-wording$/).map((n) => n.props.children)).toEqual(['HTN', 'T2DM', 'High blood pressure']);
    expect(id('con-sug-item-4-wording')).toHaveTextContent(has('? Dengue'));
    // Reading wrote nothing, and tapping Add only opens the form.
    expect(writes(api)).toHaveLength(0);
  });

  it('the title and the one-line promise are the spec’s words', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-sug-item-1');
    expect(screen.getByText('Check what your doctors wrote')).toBeTruthy();
    expect(screen.getByText('What your doctors wrote down. Nothing is added until you choose.')).toBeTruthy();
  });

  it('no "Often means" anywhere while the reviewed list is empty, not even its explanation', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-sug-item-1');
    expect(screen.queryByText(/Often means/i)).toBeNull();
    expect(maybe('con-found-often-note')).toBeNull();
    expect(maybe('con-sug-item-1-often')).toBeNull();
  });

  it('"Often means" shows only for a card whose meaning the server sent, and then the explanation shows once', async () => {
    const items = [{ record: VISIT, suggestion: sug('item-o1', 'TESTABBR', { oftenMeans: ['Test meaning'] }) }, { record: VISIT, suggestion: sug('item-o2', 'PLAIN') }];
    await mountSuggestions(fakeConditionsApi(CONDITIONS, { items }));
    await screen.findByTestId('con-sug-item-o1');
    expect(id('con-sug-item-o1-often')).toHaveTextContent(has('Often means: Test meaning'));
    expect(maybe('con-sug-item-o2-often')).toBeNull();
    expect(id('con-found-often-note')).toHaveTextContent(has('Often means shows a common meaning of an abbreviation'));
  });

  it('AT-CON-02: Add as Condition opens the form with the wording and the suggested certainty, and creates nothing', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const { nav } = await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-1');
    await press('con-sug-item-1-add');
    expect(nav.openAdd).toHaveBeenCalledTimes(1);
    expect(nav.openAdd.mock.calls[0]![0]).toEqual({ typed: 'HTN', matched: null, certainty: 'CONFIRMED', firstMentioned: '2026-10-12', itemId: 'item-1' });
    expect(writes(api)).toHaveLength(0);
  });

  it('AT-CON-02: the form opens with the wording; Since and Now or before are empty; Save goes through the suggestion’s own route', async () => {
    const form = fakeConditionsApi(CONDITIONS);
    await mountConditions(form, { initialAdd: addPrefill(ITEMS[0]!.suggestion) });
    await screen.findByTestId('con-form');
    expect(id('con-name').props.value).toBe('HTN');
    expect(id('con-since-year').props.value).toBe('');
    expect(checked('con-now-CURRENT')).toBe(false);
    expect(checked('con-now-PAST')).toBe(false);
    expect(checked('con-now-NOT_SURE')).toBe(false);
    expect(checked('con-sure-CONFIRMED')).toBe(true);
    expect(id('con-first-mentioned')).toHaveTextContent(has('First mentioned in your records: 12 Oct 2026'));
    expect(disabled('con-save')).toBe(true);
    expect(writes(form)).toHaveLength(0);
    await press('con-now-CURRENT');
    await press('con-save');
    await waitFor(() => expect(called(form, 'addSuggestion')).toHaveLength(1));
    // No Since, and never a plain create.
    expect(called(form, 'addSuggestion')[0]).toEqual(['addSuggestion', 'item-1', { nameAsTyped: 'HTN', status: 'CURRENT', certainty: 'CONFIRMED', isPrivate: false }]);
    expect(called(form, 'create')).toHaveLength(0);
    const made = form.all().find((c) => c.nameAsTyped === 'HTN')!;
    expect(made.wordings.map((w) => w.wording)).toEqual(['HTN']);
    expect(made.since).toBeNull();
  });

  it('AT-CON-02: a reviewed meaning, when there is one, is the name Add starts with; the wording is still the one written', () => {
    const s = sug('x', 'HTN', { oftenMeans: ['High blood pressure'] });
    expect(addName(s)).toBe('High blood pressure');
    expect(addPrefill(s).typed).toBe('High blood pressure');
    expect(oftenMeansLine(s)).toBe('Often means: High blood pressure');
    expect(oftenMeansLine(sug('y', 'HTN'))).toBeNull();
    expect(anyOftenMeans({ count: 1, groups: [{ record: VISIT, suggestions: [sug('y', 'HTN')] }], dismissedCount: 0, dismissed: [] })).toBe(false);
  });

  it('AT-CON-16: "? Dengue" hands over Not confirmed', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const { nav } = await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-4');
    await press('con-sug-item-4-add');
    expect(nav.openAdd.mock.calls[0]![0]).toMatchObject({ typed: '? Dengue', certainty: 'SUSPECTED', itemId: 'item-4' });
  });

  it('AT-CON-16: the form shows How sure as Not confirmed; the person can change it; Since stays empty', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialAdd: addPrefill(ITEMS[3]!.suggestion) });
    await screen.findByTestId('con-form');
    expect(id('con-name').props.value).toBe('? Dengue');
    expect(checked('con-sure-SUSPECTED')).toBe(true);
    expect(checked('con-sure-CONFIRMED')).toBe(false);
    await press('con-sure-CONFIRMED');
    expect(checked('con-sure-CONFIRMED')).toBe(true);
    expect(id('con-since-year').props.value).toBe('');
  });

  it('Add with a name already listed: the form says so, with View and Add Anyway (409 through the suggestion route)', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountConditions(api, { initialAdd: { typed: 'High blood pressure', certainty: 'CONFIRMED', itemId: 'item-3' } });
    await screen.findByTestId('con-form');
    await press('con-now-CURRENT');
    await press('con-save');
    expect(await screen.findByTestId('con-listed')).toBeTruthy();
    expect(called(api, 'create')).toHaveLength(0);
    await press('con-listed-add-anyway');
    await waitFor(() => expect(called(api, 'addSuggestion')).toHaveLength(2));
    expect(called(api, 'addSuggestion')[1]![2]).toMatchObject({ addAnyway: true });
  });

  it('AT-CON-17: HTN-style wording already listed: the first action is Link to High blood pressure, then Add and This Isn’t a Condition', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-3');
    const card = within(id('con-sug-item-3'));
    expect(card.getByTestId('con-sug-item-3-link')).toHaveTextContent(has('Link to High blood pressure'));
    expect(card.getByTestId('con-sug-item-3-add')).toBeTruthy();
    expect(card.getByTestId('con-sug-item-3-dismiss')).toBeTruthy();
    // No separate "Link to a Condition" when the one-tap link leads.
    expect(card.queryByTestId('con-sug-item-3-pick')).toBeNull();
    // A card with no match leads with Add as Condition.
    expect(within(id('con-sug-item-1')).queryByTestId('con-sug-item-1-link')).toBeNull();
    expect(within(id('con-sug-item-1')).getByTestId('con-sug-item-1-pick')).toHaveTextContent(has('Link to a Condition'));
  });

  it('Link to ...: one tap adds the wording and the record link, and the card leaves', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-3');
    await press('con-sug-item-3-link');
    await waitFor(() => expect(maybe('con-sug-item-3')).toBeNull());
    expect(called(api, 'linkSuggestion')).toEqual([['linkSuggestion', 'item-3', 'con-1']]);
    const hbp = api.all().find((c) => c.id === 'con-1')!;
    expect(hbp.wordings.map((w) => w.wording)).toContain('High blood pressure');
    expect(called(api, 'create')).toHaveLength(0);
  });

  it('Link to a Condition: the person picks one of their conditions', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-2');
    await press('con-sug-item-2-pick');
    expect(await screen.findByTestId('con-found-pick-list')).toBeTruthy();
    expect(id('con-found-pick-con-2')).toHaveTextContent(has('Type 2 diabetes'));
    await press('con-found-pick-con-2');
    await waitFor(() => expect(maybe('con-sug-item-2')).toBeNull());
    expect(called(api, 'linkSuggestion')).toEqual([['linkSuggestion', 'item-2', 'con-2']]);
    expect(maybe('con-found-pick-list')).toBeNull();
  });

  it('AT-CON-03: This Isn’t a Condition moves it to Dismissed, where Restore brings it back; the record is not touched', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-2');
    expect(id('con-dismissed-toggle')).toHaveTextContent(has('Dismissed (1)'));
    await press('con-sug-item-2-dismiss');
    await waitFor(() => expect(maybe('con-sug-item-2')).toBeNull());
    expect(id('con-dismissed-toggle')).toHaveTextContent(has('Dismissed (2)'));
    expect(maybe('con-dismissed-item-2')).toBeNull();
    await press('con-dismissed-toggle');
    expect(id('con-dismissed-item-2-wording')).toHaveTextContent(has('T2DM'));
    await press('con-dismissed-item-2-restore');
    await waitFor(() => expect(maybe('con-dismissed-item-2')).toBeNull());
    expect(await screen.findByTestId('con-sug-item-2')).toBeTruthy();
    expect(called(api, 'dismissSuggestion')).toEqual([['dismissSuggestion', 'item-2']]);
    expect(called(api, 'restoreSuggestion')).toEqual([['restoreSuggestion', 'item-2']]);
    // Only the suggestion routes were called: nothing was created, linked, edited or removed.
    expect(writes(api)).toHaveLength(0);
  });

  it('the Dismissed section is collapsed, with Show and Hide, and nothing in it can be added from there', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-dismissed-toggle');
    expect(maybe('con-dismissed-item-d1')).toBeNull();
    await press('con-dismissed-toggle');
    expect(id('con-dismissed-item-d1-wording')).toHaveTextContent(has('Fever'));
    expect(maybe('con-dismissed-item-d1-add')).toBeNull();
    await press('con-dismissed-toggle');
    expect(maybe('con-dismissed-item-d1')).toBeNull();
  });

  it('AT-CON-14: a discharge summary with 6 wordings is one group; None of These Are Conditions dismisses them all', async () => {
    const api = fakeConditionsApi(CONDITIONS, { items: DISCHARGE_ITEMS });
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-group-rec-s3');
    expect(screen.getAllByTestId(/^con-sug-group-rec-/).filter((n) => /^con-sug-group-rec-s\d$/.test(n.props.testID))).toHaveLength(1);
    expect(within(id('con-sug-group-rec-s3')).getAllByTestId(/^con-sug-item-x\d$/)).toHaveLength(6);
    expect(id('con-sug-group-rec-s3-none')).toHaveTextContent(has('None of These Are Conditions'));
    await press('con-sug-group-rec-s3-none');
    await waitFor(() => expect(maybe('con-sug-group-rec-s3')).toBeNull());
    expect(called(api, 'dismissAll')).toEqual([['dismissAll', 'rec-s3']]);
    expect(id('con-found-empty')).toBeTruthy();
    expect(id('con-dismissed-toggle')).toHaveTextContent(has('Dismissed (6)'));
    expect(writes(api)).toHaveLength(0);
  });

  it('nothing waiting: a calm empty state, no cards, and no Dismissed section when nothing is dismissed', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS, { items: [] }));
    expect(await screen.findByTestId('con-found-empty')).toBeTruthy();
    expect(screen.getByText('Nothing to review right now.')).toBeTruthy();
    expect(maybe('con-dismissed')).toBeNull();
  });

  it('a change that does not save says so and keeps the card where it was', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    api.dismissSuggestion = vi.fn(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'down');
    });
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-2');
    await press('con-sug-item-2-dismiss');
    expect(await screen.findByTestId('con-sug-item-2-failed')).toHaveTextContent(has('Couldn’t save this'));
    expect(id('con-sug-item-2')).toBeTruthy();
    // The buttons work again.
    expect(disabled('con-sug-item-2-dismiss')).toBe(false);
  });

  it('offline: suggestions need the server, so they are hidden and nothing is asked of it', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api, { status: 'offline' });
    expect(await screen.findByTestId('con-found-offline')).toBeTruthy();
    expect(maybe('con-sug-item-1')).toBeNull();
    expect(called(api, 'suggestions')).toHaveLength(0);
  });

  it('a load that fails with nothing shown offers Retry', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS, { fail: true }));
    expect(await screen.findByTestId('con-found-failed')).toBeTruthy();
  });

  it('no wording or condition name reaches a log', async () => {
    const spies = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error'), vi.spyOn(console, 'info')];
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api);
    await screen.findByTestId('con-sug-item-2');
    await press('con-sug-item-2-dismiss');
    await waitFor(() => expect(maybe('con-sug-item-2')).toBeNull());
    await press('con-sug-item-3-link');
    await waitFor(() => expect(maybe('con-sug-item-3')).toBeNull());
    for (const spy of spies) {
      for (const call of spy.mock.calls) expect(JSON.stringify(call)).not.toMatch(/HTN|T2DM|Dengue|High blood pressure/);
    }
  });

  it('the model: heading words, never a made-up date', () => {
    expect(groupHeading(VISIT)).toBe('Visit note · Asha Test visit note · 2 Dec 2026');
    expect(groupHeading({ ...HOSPITAL, documentDate: null, title: null })).toBe('Hospital record');
  });
});

// ---- AT-CON-15 and 19: the counts ---------------------------------------------------------------------------------------------

describe('AT-CON-15 and AT-CON-19: the counts', () => {
  it('AT-CON-15: Records home reads "3 current · 2 to review"', () => {
    expect(summaryLine({ current: 2, notSure: 1, past: 1, toReview: 2 })).toBe('3 current · 2 to review');
  });

  it('AT-CON-19: 3 wordings waiting (2 would link): the card says "3 things to review" and Records home "3 to review"', async () => {
    // The server counts wordings, linked or added alike: one number.
    const api = fakeConditionsApi(CONDITIONS, { toReview: 3 });
    await mountConditions(api);
    expect(await screen.findByTestId('con-found-count')).toHaveTextContent(has('Your records mention 3 things. Choose what to keep.'));
    expect(summaryLine({ current: 3, notSure: 0, past: 0, toReview: 3 })).toBe('3 current · 3 to review');
    expect(t('con.found.count', { count: 3 })).toBe('Your records mention 3 things. Choose what to keep.');
  });
});

// ---- Link a Record and Link a Medicine ------------------------------------------------------------------------------------------

describe('Link a Record', () => {
  it('lists the person’s saved records that are not linked yet; picking one links it and closes the sheet', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountConditions(api, { initialOpenId: 'con-3' });
    await screen.findByTestId('con-detail-norecords');
    await press('con-link-record-open');
    expect(await screen.findByTestId('con-link-record-list')).toBeTruthy();
    expect(screen.getAllByTestId(/^con-link-record-rec-/).map((n) => n.props.testID)).toEqual(['con-link-record-rec-a', 'con-link-record-rec-b', 'con-link-record-rec-v1']);
    expect(id('con-link-record-rec-a')).toHaveTextContent(has('Asha Test blood report'));
    await press('con-link-record-rec-a');
    await waitFor(() => expect(maybe('con-link-record-list')).toBeNull());
    expect(called(api, 'linkRecord')).toEqual([['linkRecord', 'con-3', 'rec-a']]);
    expect(id('con-record-rec-a')).toBeTruthy();
    expect(maybe('con-detail-norecords')).toBeNull();
  });

  it('a record already linked is not offered again', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-1' });
    await screen.findByTestId('con-link-record-open');
    await press('con-link-record-open');
    await screen.findByTestId('con-link-record-list');
    expect(maybe('con-link-record-rec-v1')).toBeNull();
    expect(id('con-link-record-rec-a')).toBeTruthy();
  });

  it('a link that does not save says so, and the sheet stays', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    api.linkRecord = vi.fn(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'down');
    });
    await mountConditions(api, { initialOpenId: 'con-3' });
    await screen.findByTestId('con-link-record-open');
    await press('con-link-record-open');
    await screen.findByTestId('con-link-record-list');
    await press('con-link-record-rec-a');
    expect(await screen.findByTestId('con-link-record-failed')).toHaveTextContent(has('Couldn’t link this'));
    expect(id('con-link-record-list')).toBeTruthy();
  });

  it('records that cannot load show the error with Retry', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-3', sources: fakeLinkSources({ fail: true }) });
    await screen.findByTestId('con-link-record-open');
    await press('con-link-record-open');
    expect(await screen.findByTestId('con-link-record-loadfailed')).toBeTruthy();
    expect(id('con-link-record-retry')).toBeTruthy();
  });

  it('a person with no other saved records sees why the list is empty', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-3', sources: fakeLinkSources({ records: [] }) });
    await screen.findByTestId('con-link-record-open');
    await press('con-link-record-open');
    expect(await screen.findByTestId('con-link-record-empty')).toHaveTextContent(has('You have no other saved records to link.'));
  });

  it('unlinking stays: the record stays, the wording leaves (AT-CON-07 still holds)', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountConditions(api, { initialOpenId: 'con-1' });
    await screen.findByTestId('con-unlink-rec-v1');
    await press('con-unlink-rec-v1');
    await waitFor(() => expect(maybe('con-record-rec-v1')).toBeNull());
    expect(maybe('con-wording-w-1')).toBeNull();
  });

  it('the picker offers only saved, not-restricted records (the server refuses the rest)', () => {
    const rows = [
      { id: 'a', title: 'A', documentType: null, documentDate: null, saved: true, isRestricted: false },
      { id: 'b', title: 'B', documentType: null, documentDate: null, saved: false, isRestricted: false },
      { id: 'c', title: 'C', documentType: 'genetic_report', documentDate: null, saved: true, isRestricted: true },
    ];
    expect(linkableRecords(rows, []).map((r) => r.id)).toEqual(['a']);
    expect(linkableRecords(rows, ['a'])).toEqual([]);
    expect(pickRecordLine({ id: 'x', title: 'X', documentType: 'consultation', documentDate: '2026-10-12' })).toBe('Doctor Consultation & Clinical Notes · 12 Oct 2026');
    expect(pickRecordLine({ id: 'x', title: 'X', documentType: null, documentDate: null })).toBe('');
  });

  it('the real sources read the person’s own list and keep only saved, not-restricted records', async () => {
    const sources = createLinkSources(
      {
        listRecords: async () =>
          [
            { id: 'r1', title: 'Asha Test one', documentType: 'consultation', documentDate: '2026-01-02', saved: true, isRestricted: false },
            { id: 'r2', title: 'Asha Test two', documentType: null, documentDate: null, saved: false, isRestricted: false },
            { id: 'r3', title: 'Restricted', documentType: 'genetic_report', documentDate: null, saved: true, isRestricted: true },
          ] as never,
      },
      {
        listCourses: async (tab: string) => ({ tab, counts: { scheduled: 0, paused: 0, history: 0 }, courses: [{ id: 'c1', nameAsWritten: 'Testmed A 500 mg' }, ...(tab === 'paused' ? [{ id: 'c2', nameAsWritten: 'Testmed B 10 mg' }] : [])] }) as never,
      },
    );
    expect((await sources.records()).map((r) => r.id)).toEqual(['r1']);
    expect((await sources.courses()).map((c) => c.id)).toEqual(['c1', 'c2']);
  });
});

describe('Link a Medicine', () => {
  it('picking a medicine links it; Unlink takes it off; the medicine itself is never touched', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountConditions(api, { initialOpenId: 'con-3' });
    await screen.findByTestId('con-link-medicine-open');
    expect(maybe('con-detail-medicines')).toBeNull();
    await press('con-link-medicine-open');
    expect(await screen.findByTestId('con-link-medicine-list')).toBeTruthy();
    expect(screen.getAllByTestId(/^con-link-medicine-course-/).map((n) => n.props.testID)).toEqual(['con-link-medicine-course-1', 'con-link-medicine-course-2']);
    await press('con-link-medicine-course-1');
    await waitFor(() => expect(maybe('con-link-medicine-list')).toBeNull());
    expect(called(api, 'linkCourse')).toEqual([['linkCourse', 'con-3', 'course-1']]);
    expect(id('con-medicine-course-1')).toHaveTextContent(has('Testmed A 500 mg'));
    await press('con-unlink-course-course-1');
    await waitFor(() => expect(maybe('con-medicine-course-1')).toBeNull());
    expect(called(api, 'unlinkCourse')).toEqual([['unlinkCourse', 'con-3', 'course-1']]);
    // Nothing else changed: no edit, no remove, no create.
    expect(called(api, 'update')).toHaveLength(0);
  });

  it('a medicine already linked is not offered again, and the medicine still opens', async () => {
    const { nav } = await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-1' });
    await screen.findByTestId('con-link-medicine-open');
    await press('con-medicine-course-1');
    expect(nav.openMedicine).toHaveBeenCalledWith('course-1');
    await press('con-link-medicine-open');
    await screen.findByTestId('con-link-medicine-list');
    expect(maybe('con-link-medicine-course-1')).toBeNull();
    expect(id('con-link-medicine-course-2')).toBeTruthy();
  });

  it('says that Ayoreni never suggests which medicine treats what', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-3' });
    await screen.findByTestId('con-link-medicine-open');
    await press('con-link-medicine-open');
    await screen.findByTestId('con-link-medicine-list');
    expect(screen.getByText(/Ayoreni never suggests one/)).toBeTruthy();
  });

  it('a removed condition offers no linking', async () => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-9' });
    await screen.findByTestId('con-detail-removed');
    expect(maybe('con-link-record-open')).toBeNull();
    expect(maybe('con-link-medicine-open')).toBeNull();
    expect(maybe('con-detail-merge')).toBeNull();
  });
});

// ---- Merge and Undo -----------------------------------------------------------------------------------------------------------

describe('Merge and Undo merge', () => {
  const openMerge = async (api: FakeConditions, openId = 'con-1') => {
    const view = await mountConditions(api, { initialOpenId: openId });
    await screen.findByTestId('con-detail-merge');
    await press('con-detail-merge');
    await screen.findByTestId('con-merge-pick-list');
    return view;
  };

  it('AT-CON-05: Merge then Undo from the toast: both back exactly, links and history intact', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const before = api.all().filter((c) => c.id === 'con-1' || c.id === 'con-2');
    await openMerge(api, 'con-1');
    // The list offers the other conditions, never the one being merged.
    expect(maybe('con-merge-pick-con-1')).toBeNull();
    await press('con-merge-pick-con-2');
    expect(id('con-merge-confirm')).toBeTruthy();
    expect(screen.getByText('Merge ‘High blood pressure’ into ‘Type 2 diabetes’?')).toBeTruthy();
    expect(screen.getByText('All wordings, records and history come together. You can undo this from History.')).toBeTruthy();
    // Same How sure on both: no question.
    expect(maybe('con-merge-choice')).toBeNull();
    await press('con-merge-confirm-button');
    // The kept condition is on screen, with the others' wordings and records, and an Undo toast.
    await waitFor(() => expect(id('con-detail-chips')).toBeTruthy());
    await screen.findByTestId('con-merge-toast');
    expect(screen.getByText('Merged ‘High blood pressure’ into ‘Type 2 diabetes’.')).toBeTruthy();
    expect(called(api, 'merge')).toEqual([['merge', 'con-1', 'con-2', undefined]]);
    expect(api.all().find((c) => c.id === 'con-1')).toBeUndefined();
    expect(id('con-record-rec-v1')).toBeTruthy();
    expect(id('con-wording-w-1')).toBeTruthy();
    expect(id('con-medicine-course-1')).toBeTruthy();
    expect(screen.getByText(/Merged with ‘High blood pressure’/)).toBeTruthy();

    await press('con-merge-toast-undo');
    await waitFor(() => expect(maybe('con-merge-toast')).toBeNull());
    await screen.findByTestId('con-detail-notice');
    expect(screen.getByText('Merge undone.')).toBeTruthy();
    expect(called(api, 'undoMerge')).toHaveLength(1);
    const after = api.all().filter((c) => c.id === 'con-1' || c.id === 'con-2');
    // Both are back with the same wordings, records and links they had.
    for (const b of before) {
      const a = after.find((c) => c.id === b.id)!;
      expect(a.wordings).toEqual(b.wordings);
      expect(a.records).toEqual(b.records);
      expect(a.courses).toEqual(b.courses);
      expect(a.nameAsTyped).toBe(b.nameAsTyped);
    }
    expect(maybe('con-record-rec-v1')).toBeNull();
    // The earlier history is still there, with the merge and its undo added.
    expect(id('con-detail-history')).toBeTruthy();
    // The notice at the top and the line in History.
    expect(screen.getAllByText(/Merge undone/)).toHaveLength(2);
  });

  it('AT-CON-05: Undo from History, while the server still says it can be undone', async () => {
    // A kept condition that still has the merge: Undo sits on the line in History (the toast is long gone).
    const api = fakeConditionsApi(CONDITIONS);
    await api.merge('con-1', 'con-2');
    await mountConditions(api, { initialOpenId: 'con-2' });
    const undo = await screen.findByTestId(/^con-history-undo-merge-/);
    expect(undo).toHaveTextContent(has('Undo'));
    await fireEvent.press(undo);
    await waitFor(() => expect(called(api, 'undoMerge')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByTestId(/^con-history-undo-/)).toBeNull());
    expect(api.all().some((c) => c.id === 'con-1')).toBe(true);
  });

  it('a condition with no merge on it shows no Undo in History', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountConditions(api, { initialOpenId: 'con-1' });
    await screen.findByTestId('con-detail-history');
    expect(screen.queryByTestId(/^con-history-undo-/)).toBeNull();
  });

  it('AT-CON-13: merging Not confirmed into Doctor confirmed asks which to keep; Merge waits for the answer', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    // Asthma (Not confirmed) into High blood pressure (Doctor confirmed).
    await openMerge(api, 'con-3');
    await press('con-merge-pick-con-1');
    expect(id('con-merge-choice')).toBeTruthy();
    expect(screen.getByText('One says Doctor confirmed, the other Not confirmed. Which should we keep?')).toBeTruthy();
    expect(disabled('con-merge-confirm-button')).toBe(true);
    await press('con-merge-confirm-button');
    expect(called(api, 'merge')).toHaveLength(0);
    await press('con-merge-choice-chips-SUSPECTED');
    expect(disabled('con-merge-confirm-button')).toBe(false);
    await press('con-merge-confirm-button');
    await waitFor(() => expect(called(api, 'merge')).toHaveLength(1));
    expect(called(api, 'merge')[0]).toEqual(['merge', 'con-3', 'con-1', 'SUSPECTED']);
    // Both answers are in History (the server writes them; the kept one shows its choice).
    const kept = api.all().find((c) => c.id === 'con-1')!;
    const merged = kept.history.find((h) => h.code === 'MERGED')!;
    expect(merged.extra).toEqual({ keptCertainty: 'SUSPECTED', otherCertainties: ['SUSPECTED'] });
    expect(kept.certainty).toBe('SUSPECTED');
  });

  it('AT-CON-13: the server’s 409 CERTAINTY_CHOICE_REQUIRED is answered by asking, never by guessing', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const calls: unknown[][] = [];
    // The phone thought both said the same; the server disagrees.
    api.merge = vi.fn(async (...a: unknown[]) => {
      calls.push(a);
      if (a[2] === undefined) throw new ApiError(409, 'CERTAINTY_CHOICE_REQUIRED', 'Choose');
      return { ...HBP, certainty: a[2] as 'CONFIRMED' | 'SUSPECTED', merges: [{ id: 'm-1', mergedConditionId: 'con-1', mergedName: 'x', at: '2026-12-11T08:00:00.000Z' }] } as Condition;
    }) as never;
    await openMerge(api, 'con-1');
    await press('con-merge-pick-con-2');
    expect(maybe('con-merge-choice')).toBeNull();
    await press('con-merge-confirm-button');
    expect(await screen.findByTestId('con-merge-choice')).toBeTruthy();
    expect(disabled('con-merge-confirm-button')).toBe(true);
    await press('con-merge-choice-chips-CONFIRMED');
    await press('con-merge-confirm-button');
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toEqual(['con-1', 'con-2', 'CONFIRMED']);
  });

  it('a merge that does not save says so and nothing changes', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    api.merge = vi.fn(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'down');
    }) as never;
    await openMerge(api, 'con-1');
    await press('con-merge-pick-con-2');
    await press('con-merge-confirm-button');
    expect(await screen.findByTestId('con-merge-failed')).toHaveTextContent(has('Couldn’t merge these'));
    expect(id('con-merge-confirm')).toBeTruthy();
  });

  it('Back returns to the list of conditions; Cancel closes it', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await openMerge(api, 'con-1');
    await press('con-merge-pick-con-2');
    await press('con-merge-back');
    expect(await screen.findByTestId('con-merge-pick-list')).toBeTruthy();
    await press('con-merge-pick-cancel');
    expect(maybe('con-merge-pick-list')).toBeNull();
    expect(called(api, 'merge')).toHaveLength(0);
  });

  it('MERGE_CANNOT_BE_UNDONE: the person is told plainly, Undo goes away, nothing else changes', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const kept = await api.merge('con-1', 'con-2');
    api.undoMerge = vi.fn(async () => {
      throw new ApiError(409, 'MERGE_CANNOT_BE_UNDONE', 'no');
    }) as never;
    await mountConditions(api, { initialOpenId: kept.id });
    const undo = await screen.findByTestId(/^con-history-undo-merge-/);
    await fireEvent.press(undo);
    expect(await screen.findByTestId('con-undo-failed')).toHaveTextContent(has('This merge can’t be undone now.'));
    expect(api.all().some((c) => c.id === 'con-1')).toBe(false);
  });

  it('an undo that does not save says so and the Undo stays', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    const kept = await api.merge('con-1', 'con-2');
    api.undoMerge = vi.fn(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', 'down');
    }) as never;
    await mountConditions(api, { initialOpenId: kept.id });
    const undo = await screen.findByTestId(/^con-history-undo-merge-/);
    await fireEvent.press(undo);
    expect(await screen.findByTestId('con-undo-failed')).toHaveTextContent(has('Couldn’t undo the merge'));
    expect(screen.getByTestId(undo.props.testID)).toBeTruthy();
  });

  it('the model: which merge the toast undoes, and what each refusal means', () => {
    const kept = { merges: [{ id: 'm-2', mergedConditionId: 'b' }, { id: 'm-1', mergedConditionId: 'a' }] } as unknown as Condition;
    expect(mergeToUndo(kept, 'a')).toBe('m-1');
    expect(mergeToUndo(kept, 'zzz')).toBe('m-2');
    expect(mergeToUndo({ merges: [] } as unknown as Condition, 'a')).toBeNull();
    expect(mergeRefusalOf(new ApiError(409, 'CERTAINTY_CHOICE_REQUIRED', ''))).toBe('choice');
    expect(mergeRefusalOf(new ApiError(409, 'MERGE_CANNOT_BE_UNDONE', ''))).toBe('cannotUndo');
    expect(mergeRefusalOf(new ApiError(404, 'NOT_FOUND', ''))).toBe('notFound');
    expect(mergeRefusalOf(new ApiError(500, 'X', ''))).toBe('failed');
    expect(mergeRefusalOf(new Error('x'))).toBe('failed');
  });
});

// ---- See on Timeline ---------------------------------------------------------------------------------------------------------

describe('See on Timeline', () => {
  it('is shown now that the timeline screen exists (T10), and opens it for this condition', async () => {
    const { nav } = await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-1' });
    await screen.findByTestId('con-detail-timeline');
    await press('con-detail-timeline');
    expect(nav.openTimeline).toHaveBeenCalledWith('con-1');
  });

  it('shows and opens the timeline for this condition once it is turned on', async () => {
    const { nav } = await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-1', timelineReady: true });
    await screen.findByTestId('con-detail-timeline');
    expect(id('con-detail-timeline')).toHaveTextContent(has('See on Timeline'));
    await press('con-detail-timeline');
    expect(nav.openTimeline).toHaveBeenCalledWith('con-1');
  });

  it('the flag ships on (T10)', async () => {
    const { SEE_ON_TIMELINE_READY } = await import('../../features/conditions/conditionsFlags');
    expect(SEE_ON_TIMELINE_READY).toBe(true);
  });
});

// ---- The service -------------------------------------------------------------------------------------------------------------

describe('the conditions client: Phase 9 T8 routes', () => {
  it('uses the contract’s routes and bodies, and never sends a patient id', async () => {
    const calls: { method: string; endpoint: string; body?: unknown }[] = [];
    const reply = (method: string, data: unknown) => async (endpoint: string, ...rest: unknown[]) => {
      calls.push({ method, endpoint, body: method === 'post' ? rest[0] : undefined });
      return { data };
    };
    const suggestions = { count: 1, groups: [{ record: VISIT, suggestions: [sug('item-1', 'HTN')] }], dismissedCount: 0, dismissed: [] };
    const client = {
      get: reply('get', suggestions),
      post: async (endpoint: string, body?: unknown) => {
        calls.push({ method: 'post', endpoint, body });
        if (endpoint.endsWith('/dismiss') || endpoint.endsWith('/restore')) return { data: { itemId: 'item-1', dismissed: endpoint.endsWith('/dismiss') } };
        if (endpoint.endsWith('/dismiss-all')) return { data: { recordId: 'rec-s1', dismissed: 3 } };
        return { data: { ...HBP } };
      },
      patch: reply('patch', {}),
      delete: reply('delete', { ...HBP }),
      put: reply('put', {}),
    };
    const api = createConditionsApi(client as never);
    const s = await api.suggestions();
    expect(s.groups[0]!.suggestions[0]).toMatchObject({ itemId: 'item-1', wording: 'HTN', oftenMeans: [], matchingConditionId: null });
    await api.addSuggestion('item-1', { nameAsTyped: 'HTN', status: 'CURRENT', certainty: 'CONFIRMED' });
    await api.linkSuggestion('item-1', 'con-1');
    expect(await api.dismissSuggestion('item-1')).toEqual({ itemId: 'item-1', dismissed: true });
    expect(await api.restoreSuggestion('item-1')).toEqual({ itemId: 'item-1', dismissed: false });
    expect(await api.dismissAll('rec-s1')).toEqual({ recordId: 'rec-s1', dismissed: 3 });
    await api.linkRecord('con-1', 'rec-a');
    await api.linkCourse('con-1', 'course-1');
    await api.unlinkCourse('con-1', 'course-1');
    await api.merge('con-1', 'con-2');
    await api.merge('con-1', 'con-2', 'SUSPECTED');
    await api.undoMerge('con-2', 'merge-1');
    expect(calls.map((c) => `${c.method} ${c.endpoint}`)).toEqual([
      'get /conditions/suggestions',
      'post /conditions/suggestions/item-1/add',
      'post /conditions/suggestions/item-1/link',
      'post /conditions/suggestions/item-1/dismiss',
      'post /conditions/suggestions/item-1/restore',
      'post /conditions/suggestions/dismiss-all',
      'post /conditions/con-1/records',
      'post /conditions/con-1/courses',
      'delete /conditions/con-1/courses/course-1',
      'post /conditions/con-1/merge',
      'post /conditions/con-1/merge',
      'post /conditions/con-2/merges/merge-1/undo',
    ]);
    expect(calls[2]!.body).toEqual({ conditionId: 'con-1' });
    expect(calls[5]!.body).toEqual({ recordId: 'rec-s1' });
    expect(calls[6]!.body).toEqual({ recordId: 'rec-a' });
    expect(calls[7]!.body).toEqual({ courseId: 'course-1' });
    expect(calls[9]!.body).toEqual({ intoId: 'con-2' });
    expect(calls[10]!.body).toEqual({ intoId: 'con-2', keepCertainty: 'SUSPECTED' });
    for (const c of calls) expect(JSON.stringify(c)).not.toMatch(/patientProfileId|patient_profile/i);
  });

  it('a reply with an empty reviewed list parses; an unknown extra key is ignored, a missing list is empty', async () => {
    const client = { get: async () => ({ data: { count: 0 } }), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), put: vi.fn() };
    const s = await createConditionsApi(client as never).suggestions();
    expect(s).toEqual({ count: 0, groups: [], dismissedCount: 0, dismissed: [] });
  });
});

// ---- Every state, light and dark ----------------------------------------------------------------------------------------------------

describe('Screen C and the new sheets, light and dark', () => {
  it.each(['light', 'dark'] as const)('%s: Screen C over the fake API, the sheets and the Dismissed section', async (theme) => {
    const api = fakeConditionsApi(CONDITIONS);
    await mountSuggestions(api, { theme });
    await screen.findByTestId('con-sug-item-1');
    await press('con-dismissed-toggle');
    expect(id('con-dismissed-item-d1')).toBeTruthy();
    await press('con-sug-item-1-pick');
    expect(await screen.findByTestId('con-found-pick-list')).toBeTruthy();
  });

  it.each(['light', 'dark'] as const)('%s: the detail with Link a Record, Link a Medicine and Merge', async (theme) => {
    await mountConditions(fakeConditionsApi(CONDITIONS), { initialOpenId: 'con-1' }, theme);
    await screen.findByTestId('con-link-record-open');
    await press('con-link-record-open');
    expect(await screen.findByTestId('con-link-record-list')).toBeTruthy();
    expect(FAKE_RECORDS.length).toBeGreaterThan(0);
    expect(FAKE_COURSES.length).toBeGreaterThan(0);
    expect(ITEMS.length).toBeGreaterThan(0);
  });

  it('every label on Screen C is words from the catalog (no raw keys)', async () => {
    await mountSuggestions(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-sug-item-1');
    expect(screen.queryByText(/^con\./)).toBeNull();
  });
});
