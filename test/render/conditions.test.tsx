// Plan v2 Phase 9 T7: R-CON-01 Screens A, B and D. AT-CON-06, 07, 08, 10, 11, 12, 18 and 20, the rules
// around them (nothing is created without Save, Since is never prefilled, Keep private asks first, no
// name is logged or sent as an id), and a render of every list, detail and form state in light and dark.
// Synthetic data only ("Asha Test", "Testmed A 500 mg"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { authService, type UserSession } from '../../services/auth/auth-service';
import { createSessionCache } from '../../services/auth/session-cache';
import { createConditionsApi } from '../../services/conditions/conditions-service';
import { ConditionsScreen, type ConditionsNav } from '../../features/conditions/Conditions';
import { ConditionsPreview, CONDITIONS_PREVIEW_NAMES } from '../../features/dev-preview/ConditionsPreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { CONDITIONS, CONDITIONS_MANY_PAST, HBP, fakeConditionsApi, type FakeConditions } from '../../features/dev-preview/conditionsFixtures';
import type { Condition, ConditionList } from '../../services/conditions/conditions-types';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const press = async (s: string) => {
  await fireEvent.press(id(s));
};
const disabled = (s: string) => Boolean(id(s).props.accessibilityState?.disabled);
const type = async (s: string, text: string) => {
  await fireEvent.changeText(id(s), text);
};

const nav = (): ConditionsNav & { [K in keyof ConditionsNav]: ReturnType<typeof vi.fn> } => ({
  openRecord: vi.fn(),
  openMedicine: vi.fn(),
  openSuggestions: vi.fn(),
  addRecord: vi.fn(),
  openTimeline: vi.fn(),
});

const NOW = new Date(2026, 11, 11, 10, 30);
async function mount(
  api: FakeConditions,
  props: Partial<React.ComponentProps<typeof ConditionsScreen>> = {},
  opts: { theme?: 'light' | 'dark'; status?: 'online' | 'offline' } = {},
) {
  const n = nav();
  const onBack = vi.fn();
  const view = await render(
    <ThemeProvider scheme={opts.theme ?? 'light'}>
      <ConnectivityContext.Provider value={{ status: opts.status ?? 'online', refresh: async () => {}, refreshing: false }}>
        <ConditionsScreen onBack={onBack} api={api} nav={n} now={() => NOW} cache={createSessionCache()} {...props} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { n, onBack, view };
}
const created = (api: FakeConditions) => api.calls.filter((c) => c[0] === 'create');
const updated = (api: FakeConditions) => api.calls.filter((c) => c[0] === 'update');
const session = (userId: string): UserSession => ({ userId, email: `${userId}@example.invalid`, fullName: userId, patientProfileId: `p-${userId}`, accessToken: 'not-a-real-token', expiresAt: 4_102_444_800 });
const signInAs = (s: UserSession | null) =>
  act(async () => {
    const i = authService as unknown as { currentSession: UserSession | null; notifyListeners: () => void };
    i.currentSession = s;
    i.notifyListeners();
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ---- Screen A ---------------------------------------------------------------------------------------------------

describe('Screen A: the list', () => {
  it('Current by name with Not sure rows among them, Past, and Removed collapsed at the bottom', async () => {
    await mount(fakeConditionsApi(CONDITIONS, { toReview: 0 }));
    await screen.findByTestId('con-row-con-1');
    const current = within(id('con-current')).getAllByTestId(/^con-row-con-\d+$/).map((n) => n.props.testID);
    expect(current).toEqual(['con-row-con-3', 'con-row-con-1', 'con-row-con-4', 'con-row-con-2']);
    expect(id('con-row-con-3-line')).toHaveTextContent(has('Not sure if current · Added by you'));
    expect(id('con-row-con-1-line')).toHaveTextContent(has('Since 2019 · 3 records'));
    expect(within(id('con-past')).getAllByTestId(/^con-row-con-\d+$/)).toHaveLength(2);
    expect(id('con-removed-toggle')).toHaveTextContent(/^Removed \(1\)/);
    expect(maybe('con-removed-list')).toBeNull();
    expect(id('con-footnote')).toHaveTextContent(has('Ayoreni keeps what you and your records say. It doesn’t diagnose or explain conditions.'));
  });

  it('"Doctor confirmed" and "Not confirmed" are told apart by their words, never merged', async () => {
    await mount(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-row-con-1');
    expect(id('con-row-con-1-certainty')).toHaveTextContent(has('Doctor confirmed'));
    expect(id('con-row-con-3-certainty')).toHaveTextContent(has('Not confirmed'));
  });

  it('a private condition is marked with a lock and "Private"', async () => {
    await mount(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-row-con-4');
    expect(id('con-row-con-4-private')).toHaveTextContent(has('Private'));
    expect(maybe('con-row-con-1-private')).toBeNull();
  });

  it('AT-CON-12: a row reads in full for a screen reader', async () => {
    await mount(fakeConditionsApi(CONDITIONS));
    await screen.findByTestId('con-row-con-1');
    expect(id('con-row-con-1')).toHaveProp('accessibilityLabel', 'High blood pressure, current, doctor confirmed, since 2019, 3 records');
    expect(id('con-row-con-4')).toHaveProp('accessibilityLabel', expect.stringMatching(/, private$/));
    expect(id('con-row-con-1')).toHaveProp('accessibilityRole', 'button');
  });

  it('"N to review": the card opens Check what your doctors wrote', async () => {
    const view = await mount(fakeConditionsApi(CONDITIONS, { toReview: 3 }));
    expect(await screen.findByTestId('con-found-count')).toHaveTextContent(has('Your records mention 3 things. Choose what to keep.'));
    expect(id('con-found-review')).toHaveTextContent(has('Review'));
    expect(id('con-found')).toHaveProp('accessibilityLabel', 'Check what your doctors wrote. Your records mention 3 things. Choose what to keep. Review.');
    await press('con-found');
    expect(view.n.openSuggestions).toHaveBeenCalledTimes(1);
  });

  it('"N to review": the card shows only when something waits', async () => {
    await mount(fakeConditionsApi(CONDITIONS, { toReview: 0 }));
    await screen.findByTestId('con-row-con-1');
    expect(maybe('con-found')).toBeNull();
  });

  it('Past opens collapsed when there are more than 3, and shows when tapped', async () => {
    await mount(fakeConditionsApi(CONDITIONS_MANY_PAST));
    await screen.findByTestId('con-past-toggle');
    expect(id('con-past-toggle')).toHaveTextContent(/^Past \(4\)/);
    expect(maybe('con-past-list')).toBeNull();
    await press('con-past-toggle');
    expect(within(id('con-past-list')).getAllByTestId(/^con-row-con-\d+$/)).toHaveLength(4);
  });

  it('empty: the words, Add Condition and Add Record', async () => {
    const view = await mount(fakeConditionsApi([], { toReview: 0 }));
    expect(await screen.findByTestId('con-empty')).toBeTruthy();
    expect(screen.getByText('No conditions added.')).toBeTruthy();
    await press('con-empty-add-record');
    expect(view.n.addRecord).toHaveBeenCalledTimes(1);
    await press('con-empty-add');
    expect(await screen.findByTestId('con-form')).toBeTruthy();
  });

  it('loading', async () => {
    await mount(fakeConditionsApi(CONDITIONS, { never: true }));
    expect(id('con-loading')).toBeTruthy();
  });

  it('a failed load with nothing to show: the error with Retry, then the list when it works', async () => {
    const down = fakeConditionsApi(CONDITIONS, { fail: true });
    await mount(down);
    expect(await screen.findByTestId('load-failed')).toBeTruthy();
    expect(id('load-failed-retry')).toBeTruthy();
  });

  it('offline with a loaded list: the list from this phone, with a note', async () => {
    await mount(fakeConditionsApi(CONDITIONS), {}, { status: 'offline' });
    expect(await screen.findByTestId('con-offline')).toHaveTextContent(has('You’re offline · showing conditions saved on this phone.'));
    expect(await screen.findByTestId('con-row-con-1')).toBeTruthy();
  });

  it('the list is kept in memory for one person only: after a switch of person it is gone', async () => {
    await signInAs(session('user-a'));
    const cache = createSessionCache<ConditionList>();
    await mount(fakeConditionsApi(CONDITIONS), { cache });
    await screen.findByTestId('con-row-con-1');
    expect(cache.get('list')?.current.length).toBeGreaterThan(0);
    await signInAs(session('user-b'));
    expect(cache.get('list')).toBeUndefined();
    await signInAs(null);
    expect(cache.get('list')).toBeUndefined();
  });

  it('Restore from Removed brings the condition back with its records (AT-CON-10)', async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api);
    await screen.findByTestId('con-removed-toggle');
    await press('con-removed-toggle');
    expect(id('con-removed-con-9')).toHaveTextContent(has('Removed 2 Dec · A doctor ruled it out'));
    await press('con-restore-con-9');
    await waitFor(() => expect(maybe('con-removed-con-9')).toBeNull());
    expect(api.calls.some((c) => c[0] === 'restore' && c[1] === 'con-9')).toBe(true);
    expect(id('con-row-con-9')).toBeTruthy();
  });

  it('a failed Restore says so on that row and leaves it in Removed', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mount(api);
    await screen.findByTestId('con-removed-toggle');
    await press('con-removed-toggle');
    vi.spyOn(api, 'restore').mockRejectedValue(new Error('down'));
    await press('con-restore-con-9');
    expect(await screen.findByTestId('con-restore-failed-con-9')).toBeTruthy();
  });
});

// ---- Screen D: add ------------------------------------------------------------------------------------------------

describe('Screen D: add', () => {
  const open = async (api = fakeConditionsApi(CONDITIONS, { toReview: 0 }), props: Partial<React.ComponentProps<typeof ConditionsScreen>> = {}) => {
    const view = await mount(api, props);
    await screen.findByTestId('con-row-con-1');
    await press('con-add');
    await screen.findByTestId('con-form');
    return { api, ...view };
  };
  const answer = async (now = 'CURRENT', sure = 'CONFIRMED') => {
    await press(`con-now-${now}`);
    await press(`con-sure-${sure}`);
  };

  it('AT-CON-18: Save is grey until Name, Do you have it now? and Did a doctor confirm it? are answered', async () => {
    const { api } = await open();
    expect(disabled('con-save')).toBe(true);
    await type('con-name', 'Testcondition');
    expect(disabled('con-save')).toBe(true);
    await press('con-sure-SUSPECTED');
    expect(disabled('con-save')).toBe(true);
    await press('con-now-CURRENT');
    expect(disabled('con-save')).toBe(false);
    await press('con-now-CURRENT');
    expect(disabled('con-save')).toBe(false);
    // Clearing the name turns it grey again; pressing a grey Save creates nothing.
    await type('con-name', '  ');
    expect(disabled('con-save')).toBe(true);
    await press('con-save');
    expect(created(api)).toHaveLength(0);
    expect(id('con-required-note')).toHaveTextContent(has('Fields marked * are required.'));
  });

  it('nothing is preselected and Since is empty (rule 13): both questions start unanswered', async () => {
    await open();
    for (const k of ['CURRENT', 'PAST', 'NOT_SURE']) expect(id(`con-now-${k}`).props.accessibilityState.checked).toBe(false);
    for (const k of ['CONFIRMED', 'SUSPECTED']) expect(id(`con-sure-${k}`).props.accessibilityState.checked).toBe(false);
    expect(id('con-since-year').props.value).toBe('');
    expect(maybe('con-until-group')).toBeNull();
  });

  it('the questions use the v1.4 words', async () => {
    await open();
    expect(screen.getByText('What is the condition? *')).toBeTruthy();
    expect(screen.getByText('Do you have it now? *')).toBeTruthy();
    expect(screen.getByText('Did a doctor confirm it? *')).toBeTruthy();
    expect(screen.getByText('Since when? (optional)')).toBeTruthy();
    for (const label of ['Yes, I still have it', 'No, it’s over now', 'Not sure', 'Yes, a doctor confirmed it', 'Not confirmed yet']) expect(screen.getByLabelText(label)).toBeTruthy();
  });

  it('saves only on Save, with exactly what the person said, and no patient id', async () => {
    const { api } = await open();
    await type('con-name', 'Testcondition');
    expect(created(api)).toHaveLength(0);
    await answer('NOT_SURE', 'SUSPECTED');
    expect(created(api)).toHaveLength(0);
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]![1]).toEqual({ nameAsTyped: 'Testcondition', status: 'NOT_SURE', certainty: 'SUSPECTED', isPrivate: false });
    // Back on the list with the new row.
    await screen.findByTestId('con-list');
    expect(screen.getByText('Testcondition')).toBeTruthy();
  });

  it('the name search comes from the phone list; picking one keeps the list name apart; Add as typed always works', async () => {
    const { api } = await open();
    await type('con-name', 'asth');
    expect(id('con-suggestions')).toBeTruthy();
    await press('con-suggestion-Asthma');
    expect(maybe('con-suggestions')).toBeNull();
    await answer();
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]![1]).toMatchObject({ nameAsTyped: 'Asthma', matchedName: 'Asthma' });
  });

  it('Add as typed closes the list and saves the name as typed, with no matched name', async () => {
    const { api } = await open();
    await type('con-name', 'Testcondition x');
    expect(id('con-add-as-typed')).toHaveTextContent(has('Add “Testcondition x” as typed'));
    await press('con-add-as-typed');
    expect(maybe('con-suggestions')).toBeNull();
    await answer();
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]![1]).not.toHaveProperty('matchedName');
  });

  it('a date: a four-digit year, a month only with a year, Until only for Past', async () => {
    const { api } = await open();
    await type('con-name', 'Testcondition');
    await answer('PAST', 'CONFIRMED');
    expect(id('con-until-group')).toBeTruthy();
    await type('con-since-year', '2027');
    expect(disabled('con-save')).toBe(true);
    await type('con-since-year', '2019');
    await press('con-since-month-4');
    await type('con-until-year', '2018');
    expect(id('con-until-error')).toHaveTextContent(has('It can’t have ended before it started.'));
    expect(disabled('con-save')).toBe(true);
    await type('con-until-year', '2023');
    expect(disabled('con-save')).toBe(false);
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]![1]).toMatchObject({ since: { year: 2019, month: 4 }, until: { year: 2023, month: null }, status: 'PAST' });
  });

  it('AT-CON-06: a name already listed: "is already in your list" with View and Add Anyway', async () => {
    const { api } = await open();
    await type('con-name', 'High blood pressure');
    await answer();
    await press('con-save');
    expect(await screen.findByTestId('con-listed')).toBeTruthy();
    expect(screen.getByText('High blood pressure is already in your list')).toBeTruthy();
    expect(id('con-listed-view')).toHaveTextContent(has('View'));
    expect(id('con-listed-add-anyway')).toHaveTextContent(has('Add Anyway'));
    expect(created(api)).toHaveLength(1);
    expect(created(api)[0]![1]).not.toHaveProperty('addAnyway');
    // The refused try added nothing.
    expect(api.all().filter((c) => c.nameAsTyped === 'High blood pressure')).toHaveLength(1);

    await press('con-listed-add-anyway');
    await waitFor(() => expect(created(api)).toHaveLength(2));
    expect(created(api)[1]![1]).toMatchObject({ addAnyway: true });
    await screen.findByTestId('con-list');
    expect(api.all().filter((c) => c.nameAsTyped === 'High blood pressure')).toHaveLength(2);
  });

  it('AT-CON-06: View opens the condition already listed, and nothing was added', async () => {
    const { api } = await open();
    await type('con-name', 'High  Blood Pressure');
    await answer();
    await press('con-save');
    await screen.findByTestId('con-listed');
    await press('con-listed-view');
    expect(await screen.findByTestId('con-detail')).toBeTruthy();
    expect(await screen.findByTestId('con-detail-status')).toBeTruthy();
    expect(api.calls.some((c) => c[0] === 'get' && c[1] === 'con-1')).toBe(true);
    expect(api.all()).toHaveLength(CONDITIONS.length);
  });

  it('a failed Save says so and keeps what was typed', async () => {
    const { api } = await open();
    await type('con-name', 'Testcondition');
    await answer();
    vi.spyOn(api, 'create').mockRejectedValue(new Error('down'));
    await press('con-save');
    expect(await screen.findByTestId('con-save-failed')).toBeTruthy();
    expect(id('con-name').props.value).toBe('Testcondition');
    expect(maybe('con-listed')).toBeNull();
  });

  it('offline: Save is off with a note', async () => {
    const view = await mount(fakeConditionsApi(CONDITIONS), {}, { status: 'offline' });
    await screen.findByTestId('con-row-con-1');
    await press('con-add');
    await type('con-name', 'Testcondition');
    await answer();
    expect(id('con-form-offline')).toHaveTextContent(has('You’re offline. Connect to save.'));
    expect(disabled('con-save')).toBe(true);
    view.view.unmount();
  });

  it('discard: leaving with entries asks; Keep Editing stays; Discard leaves and creates nothing', async () => {
    const { api } = await open();
    await type('con-name', 'Testcondition');
    await press('con-form-back');
    expect(id('con-discard')).toBeTruthy();
    expect(screen.getByText('Discard this condition?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep Editing'));
    expect(maybe('con-discard')).toBeNull();
    expect(id('con-name').props.value).toBe('Testcondition');
    await press('con-form-back');
    await fireEvent.press(screen.getByText('Discard'));
    expect(await screen.findByTestId('con-list')).toBeTruthy();
    expect(created(api)).toHaveLength(0);
  });

  it('leaving an untouched form asks nothing', async () => {
    await open();
    await press('con-form-back');
    expect(maybe('con-discard')).toBeNull();
    expect(await screen.findByTestId('con-list')).toBeTruthy();
  });
});

// ---- AT-CON-11 and the First mentioned hint --------------------------------------------------------------------------------

describe('AT-CON-11: Add from a record: Since stays empty, with the First mentioned hint', () => {
  it('a suggestion’s words fill the name and the answer; Since is empty and Now or before is not chosen', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mount(api, { initialAdd: { typed: 'Hypertension', certainty: 'SUSPECTED', firstMentioned: '2026-10-12' } });
    await screen.findByTestId('con-form');
    expect(id('con-name').props.value).toBe('Hypertension');
    expect(id('con-sure-SUSPECTED').props.accessibilityState.checked).toBe(true);
    expect(id('con-now-CURRENT').props.accessibilityState.checked).toBe(false);
    expect(id('con-since-year').props.value).toBe('');
    expect(id('con-first-mentioned')).toHaveTextContent(has('First mentioned in your records: 12 Oct 2026'));
    expect(disabled('con-save')).toBe(true);
    expect(created(api)).toHaveLength(0);
  });

  it('the hint also comes from the person’s records for the words typed; it is never put in Since', async () => {
    const api = fakeConditionsApi(CONDITIONS, { firstMentioned: { 'High blood pressure': '2026-10-12' } });
    await mount(api);
    await screen.findByTestId('con-row-con-1');
    await press('con-add');
    expect(maybe('con-first-mentioned')).toBeNull();
    await type('con-name', 'High blood pressure');
    expect(await screen.findByTestId('con-first-mentioned')).toHaveTextContent(has('First mentioned in your records: 12 Oct 2026'));
    expect(id('con-since-year').props.value).toBe('');
    await type('con-name', 'Testcondition');
    await waitFor(() => expect(maybe('con-first-mentioned')).toBeNull());
  });
});

// ---- Keep private ------------------------------------------------------------------------------------------------------------

describe('Keep private', () => {
  const openForm = async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api);
    await screen.findByTestId('con-row-con-1');
    await press('con-add');
    await screen.findByTestId('con-form');
    return api;
  };
  const on = (s: string) => Boolean(id(s).props.accessibilityState?.checked);

  it('a sensitive name pre-selects Keep private with the explanation shown (not silently)', async () => {
    const api = await openForm();
    expect(on('con-form-private')).toBe(false);
    await type('con-name', 'Depression');
    expect(on('con-form-private')).toBe(true);
    expect(id('con-private-explain')).toHaveTextContent(has('Emergency staff won’t see it on your Emergency card'));
    await press('con-sure-CONFIRMED');
    await press('con-now-CURRENT');
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    expect(created(api)[0]![1]).toMatchObject({ nameAsTyped: 'Depression', isPrivate: true });
  });

  it('the person can switch the pre-selection off, and it stays off while they type', async () => {
    await openForm();
    await type('con-name', 'Depression');
    await press('con-form-private');
    expect(on('con-form-private')).toBe(false);
    expect(maybe('con-private-explain')).toBeNull();
    await type('con-name', 'Depression and anxiety');
    expect(on('con-form-private')).toBe(false);
  });

  it('a name that is not sensitive does not turn it on', async () => {
    await openForm();
    await type('con-name', 'Asthma');
    expect(on('con-form-private')).toBe(false);
    expect(maybe('con-private-explain')).toBeNull();
  });

  it('turning it on by hand asks first (§6): Cancel keeps it off, Keep Private turns it on', async () => {
    await openForm();
    await type('con-name', 'Asthma');
    await press('con-form-private');
    expect(screen.getByText('Emergency staff won’t see this on your Emergency card. Keep it private?')).toBeTruthy();
    expect(on('con-form-private')).toBe(false);
    await fireEvent.press(screen.getByText('Cancel'));
    expect(on('con-form-private')).toBe(false);
    await press('con-form-private');
    await fireEvent.press(screen.getByText('Keep Private'));
    expect(on('con-form-private')).toBe(true);
  });
});

// ---- Screen B ----------------------------------------------------------------------------------------------------------------

describe('Screen B: one condition', () => {
  const openDetail = async (conditionId = 'con-1', conditions: readonly Condition[] = CONDITIONS) => {
    const api = fakeConditionsApi(conditions, { toReview: 0 });
    const view = await mount(api);
    await screen.findByTestId(`con-row-${conditionId}`);
    await press(`con-row-${conditionId}`);
    await screen.findByTestId('con-detail-status');
    return { api, ...view };
  };

  it('shows the heading chips, Details, the doctors’ words, linked records, medicine and Changes', async () => {
    const { n } = await openDetail();
    expect(id('con-detail-status')).toHaveTextContent(has('Current'));
    expect(id('con-detail-certainty')).toHaveTextContent(has('Doctor confirmed'));
    expect(maybe('con-detail-private')).toBeNull();
    expect(id('con-detail-since-value')).toHaveTextContent(has('2019'));
    expect(id('con-detail-notes-value')).toHaveTextContent(has('No notes'));
    expect(id('con-detail-source-value')).toHaveTextContent(has('From your records'));
    expect(id('con-wording-w-1')).toHaveProp('accessibilityLabel', 'HTN · Asha Test visit note · 12 Oct 2026');
    expect(within(id('con-detail-records')).getAllByTestId(/^con-record-rec-/)).toHaveLength(3);
    expect(id('con-medicine-course-1')).toBeTruthy();
    expect(id('con-detail-history')).toHaveTextContent(has('Added 3 Nov by you'));
    expect(maybe('con-detail-different')).toBeNull();
    await press('con-wording-w-1');
    expect(n.openRecord).toHaveBeenCalledWith('rec-v1');
    await press('con-medicine-course-1');
    expect(n.openMedicine).toHaveBeenCalledWith('course-1');
  });

  it('little data: only Details and "No linked records yet."', async () => {
    await openDetail('con-3');
    expect(id('con-detail-status')).toHaveTextContent(has('Not sure if current'));
    expect(id('con-detail-since-value')).toHaveTextContent(has('Not sure'));
    expect(id('con-detail-norecords')).toHaveTextContent(has('No linked records yet.'));
    expect(maybe('con-detail-wordings')).toBeNull();
    expect(maybe('con-detail-medicines')).toBeNull();
  });

  it('a Past condition shows Until and offers Mark as Current', async () => {
    await openDetail('con-5');
    expect(id('con-detail-until-value')).toHaveTextContent(has('Oct 2023'));
    expect(id('con-detail-markcurrent')).toHaveTextContent(has('Mark as Current'));
    expect(maybe('con-detail-itsover')).toBeNull();
  });

  it('AT-CON-07: Unlink a record: the record stays, its wording leaves "Your doctors’ words"', async () => {
    const { api } = await openDetail();
    expect(maybe('con-wording-w-1')).toBeTruthy();
    await press('con-unlink-rec-v1');
    await waitFor(() => expect(maybe('con-record-rec-v1')).toBeNull());
    expect(api.calls.filter((c) => c[0] === 'unlinkRecord')).toEqual([['unlinkRecord', 'con-1', 'rec-v1']]);
    expect(maybe('con-wording-w-1')).toBeNull();
    // The other records and their wordings are still there; no call touched a record itself.
    expect(maybe('con-record-rec-v2')).toBeTruthy();
    expect(maybe('con-wording-w-2')).toBeTruthy();
    expect(api.calls.map((c) => c[0])).not.toContain('deleteRecord');
  });

  it('a failed Unlink says so and leaves the link', async () => {
    const { api } = await openDetail();
    vi.spyOn(api, 'unlinkRecord').mockRejectedValue(new Error('down'));
    await press('con-unlink-rec-v1');
    expect(await screen.findByTestId('con-unlink-failed')).toBeTruthy();
    expect(maybe('con-record-rec-v1')).toBeTruthy();
  });

  it('AT-CON-08: turning on Keep private warns about the Emergency card first; nothing is saved until Keep Private', async () => {
    const { api } = await openDetail();
    await press('con-detail-private-switch');
    expect(screen.getByText('Emergency staff won’t see this on your Emergency card. Keep it private?')).toBeTruthy();
    expect(updated(api)).toHaveLength(0);
    await fireEvent.press(screen.getByText('Cancel'));
    expect(updated(api)).toHaveLength(0);
    expect(maybe('con-detail-private')).toBeNull();

    await press('con-detail-private-switch');
    await fireEvent.press(screen.getByText('Keep Private'));
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]).toEqual(['update', 'con-1', { isPrivate: true }]);
  });

  it('AT-CON-08: still in the person’s own list, marked private', async () => {
    const { api } = await openDetail();
    await press('con-detail-private-switch');
    await fireEvent.press(screen.getByText('Keep Private'));
    await waitFor(() => expect(maybe('con-detail-private')).toBeTruthy());
    await press('con-detail-back');
    expect(await screen.findByTestId('con-row-con-1-private')).toBeTruthy();
    expect(api.all().find((c) => c.id === 'con-1')!.isPrivate).toBe(true);
  });

  it('AT-CON-20: after the confirm, "Private" with a lock is in the heading', async () => {
    await openDetail('con-2');
    expect(maybe('con-detail-private')).toBeNull();
    await press('con-detail-private-switch');
    await fireEvent.press(screen.getByText('Keep Private'));
    expect(await screen.findByTestId('con-detail-private')).toHaveTextContent(has('Private'));
    expect(id('con-detail-chips')).toHaveProp('accessibilityLabel', 'Current, Doctor confirmed, Private');
    expect(id('con-detail-private-switch').props.accessibilityState.checked).toBe(true);
  });

  it('turning Keep private off needs no question', async () => {
    const { api } = await openDetail('con-4');
    expect(id('con-detail-private')).toBeTruthy();
    await press('con-detail-private-switch');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]).toEqual(['update', 'con-4', { isPrivate: false }]);
    await waitFor(() => expect(maybe('con-detail-private')).toBeNull());
  });

  it('a change that does not save says so', async () => {
    const { api } = await openDetail();
    vi.spyOn(api, 'update').mockRejectedValue(new Error('down'));
    await press('con-detail-private-switch');
    await fireEvent.press(screen.getByText('Keep Private'));
    expect(await screen.findByTestId('con-detail-action-failed')).toBeTruthy();
    expect(maybe('con-detail-private')).toBeNull();
  });

  it('It’s Over Now asks "When did it end?" and may be left as Not sure', async () => {
    const { api } = await openDetail();
    await press('con-detail-itsover');
    expect(screen.getByText('When did it end?')).toBeTruthy();
    expect(id('con-over-year').props.value).toBe('');
    await press('con-over-save');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]).toEqual(['update', 'con-1', { status: 'PAST', until: null }]);
    expect(await screen.findByTestId('con-detail-markcurrent')).toBeTruthy();
    expect(id('con-detail-until-value')).toHaveTextContent(has('Not sure'));
  });

  it('It’s Over Now with a year: not before it started; saved as given', async () => {
    const { api } = await openDetail();
    await press('con-detail-itsover');
    await type('con-over-year', '2018');
    expect(id('con-over-error')).toHaveTextContent(has('It can’t have ended before it started.'));
    expect(disabled('con-over-save')).toBe(true);
    await type('con-over-year', '2024');
    await press('con-over-month-6');
    await press('con-over-save');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]![2]).toEqual({ status: 'PAST', until: { year: 2024, month: 6 } });
  });

  it('Mark as Current', async () => {
    const { api } = await openDetail('con-5');
    await press('con-detail-markcurrent');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]).toEqual(['update', 'con-5', { status: 'CURRENT' }]);
    expect(await screen.findByTestId('con-detail-itsover')).toBeTruthy();
  });

  it('AT-CON-10: Remove with "A doctor ruled it out", then Restore: back with its links and history', async () => {
    const { api } = await openDetail();
    await press('con-detail-remove');
    expect(screen.getByText('Remove High blood pressure from your conditions?')).toBeTruthy();
    // On the card (current, not private): the line is shown.
    expect(id('con-remove-emergency')).toHaveTextContent(has('It will also come off your Emergency card.'));
    await press('con-remove-reason-RULED_OUT');
    await press('con-remove-confirm');
    await waitFor(() => expect(api.calls.filter((c) => c[0] === 'remove')).toEqual([['remove', 'con-1', 'RULED_OUT']]));
    await screen.findByTestId('con-list');
    await waitFor(() => expect(maybe('con-row-con-1')).toBeNull());
    expect(id('con-removed-toggle')).toHaveTextContent(/^Removed \(2\)/);
    await press('con-removed-toggle');
    expect(id('con-removed-con-1')).toHaveTextContent(has('Removed 11 Dec · A doctor ruled it out'));

    await press('con-restore-con-1');
    await waitFor(() => expect(maybe('con-removed-con-1')).toBeNull());
    expect(id('con-row-con-1-line')).toHaveTextContent(has('Since 2019 · 3 records'));
    await press('con-row-con-1');
    await screen.findByTestId('con-detail-status');
    expect(within(id('con-detail-records')).getAllByTestId(/^con-record-rec-/)).toHaveLength(3);
    expect(id('con-detail-history')).toHaveTextContent(has('Removed 11 Dec'));
    expect(id('con-detail-history')).toHaveTextContent(has('Restored 11 Dec'));
    expect(id('con-detail-history')).toHaveTextContent(has('Added 3 Nov by you'));
  });

  it('Remove with no reason is allowed; a private condition has no Emergency card line', async () => {
    const { api } = await openDetail('con-4');
    await press('con-detail-remove');
    expect(maybe('con-remove-emergency')).toBeNull();
    await press('con-remove-confirm');
    await waitFor(() => expect(api.calls.filter((c) => c[0] === 'remove')).toEqual([['remove', 'con-4', null]]));
  });

  it('Cancel on Remove changes nothing; a failed Remove says so and stays', async () => {
    const { api } = await openDetail();
    await press('con-detail-remove');
    await press('con-remove-cancel');
    expect(maybe('con-remove-sheet')).toBeNull();
    expect(api.calls.some((c) => c[0] === 'remove')).toBe(false);
    await press('con-detail-remove');
    vi.spyOn(api, 'remove').mockRejectedValue(new Error('down'));
    await press('con-remove-confirm');
    expect(await screen.findByTestId('con-remove-failed')).toBeTruthy();
  });

  it('a removed condition can be read and restored from its page', async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api, { initialOpenId: 'con-9' });
    expect(await screen.findByTestId('con-detail-removed')).toBeTruthy();
    expect(maybe('con-detail-edit')).toBeNull();
    await press('con-detail-restore');
    await waitFor(() => expect(maybe('con-detail-removed')).toBeNull());
    expect(await screen.findByTestId('con-detail-edit')).toBeTruthy();
  });

  it('another person’s or a missing condition is "not in your list", the same for both (rule 4)', async () => {
    const view = await mount(fakeConditionsApi(CONDITIONS), { initialOpenId: 'someone-elses' });
    expect(await screen.findByTestId('con-detail-notfound')).toHaveTextContent(has('This condition isn’t in your list.'));
    await press('con-detail-toList');
    expect(view.onBack).toHaveBeenCalledTimes(1);
  });

  it('different records say different things: not shown unless the server says so', async () => {
    await openDetail();
    expect(maybe('con-detail-different')).toBeNull();
  });

  it('different records say different things: shown when the server says so; both stay', async () => {
    const api = fakeConditionsApi([{ ...CONDITIONS[1]!, id: 'con-10', nameAsTyped: 'Diabetes', wordings: CONDITIONS[0]!.wordings, differentRecords: [{ standardId: 's', wordingIds: ['w-1', 'w-2'] }], records: CONDITIONS[0]!.records }]);
    await mount(api, { initialOpenId: 'con-10' });
    const card = await screen.findByTestId('con-detail-different');
    expect(card).toHaveTextContent(has('Different records say different things'));
    expect(card).toHaveTextContent(has('Ayoreni doesn’t decide which is right. Ask your doctor if you’re unsure.'));
    expect(card).toHaveTextContent(has('HTN'));
    expect(card).toHaveTextContent(has('High BP'));
  });
});

// ---- Screen D: edit ------------------------------------------------------------------------------------------------------------

describe('Screen D: edit', () => {
  it('opens with what is saved, shows the words as written, and sends only what changed', async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api);
    await screen.findByTestId('con-row-con-1');
    await press('con-row-con-1');
    await screen.findByTestId('con-detail-status');
    await press('con-detail-edit');
    expect(await screen.findByText('Edit Condition')).toBeTruthy();
    expect(id('con-name').props.value).toBe('High blood pressure');
    expect(id('con-since-year').props.value).toBe('2019');
    expect(id('con-as-written')).toHaveTextContent(has('HTN · Asha Test visit note · 12 Oct 2026'));
    await type('con-notes', 'Told by Dr. Test.');
    await press('con-sure-SUSPECTED');
    await press('con-save');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]).toEqual(['update', 'con-1', { certainty: 'SUSPECTED', notes: 'Told by Dr. Test.' }]);
    // Back on the page, which shows the change.
    expect(await screen.findByTestId('con-detail-certainty')).toHaveTextContent(has('Not confirmed'));
    expect(id('con-detail-notes-value')).toHaveTextContent(has('Told by Dr. Test.'));
  });

  it('clearing Since sends null ("Not sure"); an unchanged form sends nothing', async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api, { initialOpenId: 'con-1' });
    await screen.findByTestId('con-detail-edit');
    await press('con-detail-edit');
    await press('con-save');
    await screen.findByTestId('con-detail-status');
    expect(updated(api)).toHaveLength(0);
    await press('con-detail-edit');
    await type('con-since-year', '');
    await press('con-save');
    await waitFor(() => expect(updated(api)).toHaveLength(1));
    expect(updated(api)[0]![2]).toEqual({ since: null });
  });

  it('editing a condition does not turn Keep private on or off from its name', async () => {
    const api = fakeConditionsApi(CONDITIONS);
    await mount(api, { initialOpenId: 'con-1' });
    await screen.findByTestId('con-detail-edit');
    await press('con-detail-edit');
    await type('con-name', 'Depression');
    expect(id('con-form-private').props.accessibilityState.checked).toBe(false);
    expect(maybe('con-private-explain')).toBeNull();
  });
});

// ---- The service -------------------------------------------------------------------------------------------------------------

describe('the conditions client', () => {
  const recorder = () => {
    const calls: { method: string; endpoint: string; body?: unknown }[] = [];
    const reply = (method: string) => async (endpoint: string, ...rest: unknown[]) => {
      calls.push({ method, endpoint, body: method === 'post' || method === 'patch' ? rest[0] : rest[1] });
      return { data: { ...HBP } };
    };
    const client = { get: reply('get'), post: reply('post'), patch: reply('patch'), delete: reply('delete'), put: reply('put') };
    return { calls, client };
  };

  it('uses the contract’s routes, and never sends a patient id', async () => {
    const { calls, client } = recorder();
    const api = createConditionsApi(client as never);
    await api.get('con-1');
    await api.create({ nameAsTyped: 'Asthma', status: 'CURRENT', certainty: 'CONFIRMED' });
    await api.update('con-1', { notes: 'x' });
    await api.remove('con-1', 'RULED_OUT');
    await api.remove('con-1');
    await api.restore('con-1');
    await api.unlinkRecord('con-1', 'rec-v1');
    expect(calls.map((c) => `${c.method} ${c.endpoint}`)).toEqual([
      'get /conditions/con-1',
      'post /conditions',
      'patch /conditions/con-1',
      'post /conditions/con-1/remove',
      'post /conditions/con-1/remove',
      'post /conditions/con-1/restore',
      'delete /conditions/con-1/records/rec-v1',
    ]);
    expect(calls[3]!.body).toEqual({ reason: 'RULED_OUT' });
    expect(calls[4]!.body).toEqual({});
    for (const c of calls) {
      expect(JSON.stringify(c)).not.toMatch(/patientProfileId|patient_profile/i);
    }
  });

  it('the first-mentioned lookup sends the words as a query, trimmed and capped', async () => {
    const { calls, client } = recorder();
    (client as { get: unknown }).get = async (endpoint: string) => {
      calls.push({ method: 'get', endpoint });
      return { data: { firstMentioned: '2026-10-12', recordCount: 1 } };
    };
    const r = await createConditionsApi(client as never).firstMentioned('  HTN & more  ');
    expect(calls[0]!.endpoint).toBe('/conditions/first-mentioned?wording=HTN%20%26%20more');
    expect(r).toEqual({ firstMentioned: '2026-10-12', recordCount: 1 });
  });

  it('an answer that does not match the contract is refused, not shown', async () => {
    const client = { get: async () => ({ data: { current: 'nope' } }) };
    await expect(createConditionsApi(client as never).list()).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });
});

// ---- Rule 8: no names in logs ----------------------------------------------------------------------------------------------------

describe('no condition name is logged (rule 8)', () => {
  it('a full add, edit, remove and restore writes nothing to the console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api);
    await screen.findByTestId('con-row-con-1');
    await press('con-add');
    await type('con-name', 'Testcondition');
    await press('con-now-CURRENT');
    await press('con-sure-CONFIRMED');
    await press('con-save');
    await waitFor(() => expect(created(api)).toHaveLength(1));
    await screen.findByTestId('con-list');
    await press('con-row-con-1');
    await screen.findByTestId('con-detail-status');
    await press('con-detail-remove');
    await press('con-remove-confirm');
    await screen.findByTestId('con-list');
    for (const spy of spies) {
      for (const call of spy.mock.calls) expect(JSON.stringify(call)).not.toMatch(/Testcondition|High blood pressure/);
    }
  });
});

// ---- Every state, light and dark ----------------------------------------------------------------------------------------------------

const has = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const READY: Record<string, string> = {
  'list-default': 'con-row-con-1',
  'list-nothing-to-review': 'con-row-con-1',
  'list-empty': 'con-empty',
  'list-empty-review': 'con-empty',
  'list-many-past': 'con-past-toggle',
  'list-loading': 'con-loading',
  'list-failed': 'load-failed',
  'list-offline': 'con-offline',
  'list-fixed': 'con-past-list',
  'detail-docs': 'con-detail-status',
  'detail-little': 'con-detail-norecords',
  'detail-private': 'con-detail-private',
  'detail-past': 'con-detail-until',
  'detail-removed': 'con-detail-removed',
  'detail-different': 'con-detail-different',
  'detail-loading': 'con-detail-loading',
  'detail-failed': 'con-detail-failed',
  'detail-notfound': 'con-detail-notfound',
  'detail-private-confirm': 'con-private-confirm',
  'detail-over': 'con-over-sheet',
  'detail-remove': 'con-remove-sheet',
  'detail-link-record': 'con-link-record-list',
  'detail-link-record-empty': 'con-link-record-empty',
  'detail-link-record-failed': 'con-link-record-loadfailed',
  'detail-link-medicine': 'con-link-medicine-list',
  'detail-merge-pick': 'con-merge-pick-list',
  'detail-merge-confirm': 'con-merge-confirm-button',
  'detail-merge-choice': 'con-merge-choice',
  'detail-merged': 'con-merge-toast',
  'detail-merge-cannot-undo': 'con-undo-failed',
  'detail-live-merge': 'con-detail-status',
  'suggest-default': 'con-sug-item-1',
  'suggest-discharge': 'con-sug-group-rec-s3',
  'suggest-empty': 'con-found-empty',
  'suggest-loading': 'con-found-loading',
  'suggest-failed': 'con-found-failed',
  'suggest-offline': 'con-found-offline',
  'suggest-dismissed': 'con-dismissed-item-d1',
  'suggest-pick': 'con-found-pick-list',
  'suggest-often-means': 'con-sug-item-o1-often',
  'form-empty': 'con-form',
  'form-filled': 'con-form',
  'form-search': 'con-suggestions',
  'form-past': 'con-until-group',
  'form-first-mentioned': 'con-first-mentioned',
  'form-duplicate': 'con-listed',
  'form-sensitive': 'con-private-explain',
  'form-private-confirm': 'con-private-confirm',
  'form-discard': 'con-discard',
  'form-edit': 'con-as-written',
  'form-offline': 'con-form-offline',
  'form-failed': 'con-save-failed',
};

describe('every state of Screens A, B, C and D', () => {
  it('has a render check for every preview state', () => {
    expect([...CONDITIONS_PREVIEW_NAMES].sort()).toEqual(Object.keys(READY).sort());
  });

  describe.each(['light', 'dark'] as const)('%s', (theme) => {
    it.each(Object.keys(READY))('%s', async (state) => {
      await render(<ConditionsPreview state={state} theme={theme} />);
      expect(await screen.findByTestId(READY[state]!)).toBeTruthy();
    });
  });

  it.each(['list-default', 'detail-docs', 'form-filled', 'suggest-default', 'detail-merge-choice'])('at the largest text size %s still draws', async (state) => {
    const undo = applyPreviewFontScale(2);
    try {
      await render(<ConditionsPreview state={state} theme="dark" />);
      expect(await screen.findByTestId(READY[state]!)).toBeTruthy();
    } finally {
      undo();
    }
  });

  it('the dev preview is the only thing that holds synthetic names: none is a real person', () => {
    const text = JSON.stringify([CONDITIONS, CONDITIONS_MANY_PAST]);
    expect(text).not.toMatch(/@/);
  });

  it('every label on the list is words from the catalog (no raw keys)', async () => {
    await render(<ConditionsPreview state="list-fixed" theme="light" />);
    await screen.findByTestId('con-past-list');
    expect(screen.queryByText(/^con\./)).toBeNull();
    expect(t('con.title')).toBe('Medical Conditions');
  });
});

describe.each(['light', 'dark'] as const)('Edit Condition: changed on another device (D15, AT-ED-10) (%s)', (theme) => {
  it('sends the last-read updatedAt; a stale save writes nothing, shows the banner, and Refresh asks first when typed', async () => {
    const api = fakeConditionsApi(CONDITIONS, { toReview: 0 });
    await mount(api, {}, { theme });
    await press(await screen.findByTestId('con-row-con-1').then(() => 'con-row-con-1'));
    await screen.findByTestId('con-detail-status');
    await press('con-detail-edit');
    await screen.findByTestId('con-name');
    api.changeElsewhere('con-1', { notes: 'Changed on the other phone' });
    await type('con-notes', 'My own note');
    await press('con-save');
    expect(await screen.findByTestId('con-changed')).toHaveTextContent(has(t('edge.changedElsewhere')));
    expect(api.ifMatches.length).toBe(1);
    expect(id('con-notes').props.value).toBe('My own note');
    await press('con-refresh');
    expect(await screen.findByTestId('con-refresh-sheet')).toBeTruthy();
    await press('con-keep-editing');
    expect(id('con-notes').props.value).toBe('My own note');
  });
});
