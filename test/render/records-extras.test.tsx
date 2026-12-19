// Side track D5b, render tests: Linked records and "Tracking · reminders on/off" on Record detail, default units on the
// Units screen. Synthetic data only; nothing touches a network.
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../design/theme';
import { RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import { DETAIL_ONE_PAGE, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import { UnitsScreen } from '../../features/measurements/Units';
import { fakeMeasurementsApi } from '../../features/dev-preview/measurementsFixtures';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';
import { currentPreferences, loadPreferences, PREFERENCES_KEY } from '../../services/settings/preferences';
import type { HealthRecordDetail, HealthRecordsApi, RecordLink } from '../../services/records/health-records-service';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const online = (children: React.ReactNode) => (
  <ThemeProvider scheme="light">
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  </ThemeProvider>
);
const nav = { back: vi.fn(), openRecord: vi.fn(), addRecord: vi.fn(), openReview: vi.fn(), openReconcile: vi.fn() };

const detail: HealthRecordDetail = {
  ...DETAIL_ONE_PAGE,
  id: 'rec-new',
  saved: true,
  savedAt: '2026-11-22T09:00:00Z',
  typeConfirmed: true,
  documentType: 'prescription',
  readingStatus: 'read',
  verificationStatus: 'partially_verified',
  progress: { total: 4, checked: 3, needAttention: 1 },
  titleIsDefault: true,
  provider: 'Dr. Rao',
  documentDate: '2026-11-22',
};

const open = async (over: Partial<HealthRecordsApi> = {}, reconcile?: unknown) => {
  const reading = fakeReadingApi('prescription', { saved: true });
  const api = { ...fixtureHealthRecordsApi({ detail }), getReading: reading.getReading, ...over } as HealthRecordsApi;
  const store = new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);
  const rec = reconcile ?? { get: vi.fn(async () => { throw new Error('x'); }) };
  await render(online(<RecordDetailScreen id="rec-new" nav={nav} api={api} store={store} onDeleted={vi.fn()} reconcile={rec as never} />));
  return { api };
};

const LINKS: RecordLink[] = [
  { recordId: 'r-bill', title: 'Bill · Wellness Pharmacy', documentType: 'medical_bill', documentDate: '2026-11-22', relation: 'same_medicine' },
  { recordId: 'r-old', title: 'Health record · 3 Dec 2026', documentType: null, documentDate: null, relation: 'previous_version' },
];

describe('R-DOC-02 Linked records', () => {
  it('shows each linked record with plain words and opens it', async () => {
    await open({ getRecordLinks: vi.fn(async () => LINKS) });
    expect(await screen.findByTestId('rec02-linked')).toBeTruthy();
    expect(id('rec02-linked-r-bill')).toHaveTextContent(/Bill · Wellness Pharmacy/);
    expect(id('rec02-linked-r-bill')).toHaveTextContent(/Same medicine · 22 Nov 2026/);
    expect(id('rec02-linked-r-old')).toHaveTextContent(/Health record/);
    expect(id('rec02-linked-r-old')).toHaveTextContent(/Earlier copy/);
    expect(screen.queryByText(/3 Dec 2026/)).toBeNull();
    nav.openRecord.mockClear();
    await fireEvent.press(id('rec02-linked-r-bill'));
    expect(nav.openRecord).toHaveBeenCalledWith('r-bill');
  });

  it('an empty list hides the section', async () => {
    const getRecordLinks = vi.fn(async () => []);
    await open({ getRecordLinks });
    await screen.findByTestId('rec02-checked');
    await waitFor(() => expect(getRecordLinks).toHaveBeenCalled());
    expect(maybe('rec02-linked')).toBeNull();
  });

  it('a 404 or any failure hides the section and never shows an error page', async () => {
    for (const error of [new ApiError(404, 'NOT_FOUND', 'x'), new ApiError(0, 'NETWORK_ERROR', 'x')]) {
      const getRecordLinks = vi.fn(async () => { throw error; });
      await open({ getRecordLinks });
      await screen.findByTestId('rec02-checked');
      await waitFor(() => expect(getRecordLinks).toHaveBeenCalled());
      expect(maybe('rec02-linked')).toBeNull();
      expect(maybe('rec02-medicines')).toBeTruthy();
      await screen.unmount();
    }
  });

  it('is not asked for a record that is not saved yet', async () => {
    const getRecordLinks = vi.fn(async () => LINKS);
    await open({ getRecordLinks, getRecord: vi.fn(async () => ({ ...detail, saved: false })) as never });
    await waitFor(() => expect(maybe('rec02-medicines') ?? maybe('rec02-linked') ?? true).toBeTruthy());
    expect(getRecordLinks).not.toHaveBeenCalled();
    expect(maybe('rec02-linked')).toBeNull();
  });
});

describe('R-DOC-02 Medicines from this record: reminders words', () => {
  it('Tracking · reminders on/off for ACTIVE courses; the status word for a paused one', async () => {
    const reading = fakeReadingApi('prescription', { saved: true });
    const ids = (await reading.getReading('rec-new'))!.items.filter((i) => i.kind === 'medicine').map((i) => i.id);
    const line = (lineId: string, status: string, remindersOn?: boolean) => ({
      lineId, name: lineId, ready: true, decision: { decision: 'track', courseId: `c-${lineId}` }, matches: [{ courseId: `c-${lineId}`, status }], comparison: null, ...(remindersOn === undefined ? {} : { remindersOn }),
    });
    const rec = { recordId: 'rec-new', ready: true, medicines: [line(ids[0]!, 'ACTIVE', true), line(ids[1]!, 'ACTIVE', false), line(ids[2]!, 'PAUSED', true)], notReady: [], changes: [], tests: [], progress: { total: 3, decided: 3 } };
    await open({}, { get: vi.fn(async () => rec) });
    await waitFor(() => expect(within(id(`rec02-med-${ids[0]}`)).getByText('Tracking · reminders on')).toBeTruthy());
    expect(within(id(`rec02-med-${ids[1]}`)).getByText('Tracking · reminders off')).toBeTruthy();
    expect(within(id(`rec02-med-${ids[2]}`)).getByText('Paused')).toBeTruthy();
    expect(within(id(`rec02-med-${ids[2]}`)).queryByText(/reminders/)).toBeNull();
  });
});

describe('Settings → Units: default height and weight units', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await loadPreferences();
  });
  const mount = (api = fakeMeasurementsApi()) => render(online(<UnitsScreen onBack={vi.fn()} api={api} />));

  it('offers cm or ft and in, and kg or lb; a pick is kept under the same preference keys', async () => {
    await mount();
    expect(await screen.findByTestId('hm-units-heightUnit')).toHaveTextContent(/ft\/in/);
    expect(id('hm-units-weightUnit')).toHaveTextContent(/lb/);
    expect(currentPreferences()).toMatchObject({ heightUnit: 'cm' });
    await fireEvent.press(within(id('hm-units-heightUnit-choice')).getByText('ft/in'));
    await fireEvent.press(within(id('hm-units-weightUnit-choice')).getByText('lb'));
    await waitFor(() => expect(currentPreferences()).toMatchObject({ heightUnit: 'in', weightUnit: 'lb' }));
    const stored = JSON.parse((await AsyncStorage.getItem(PREFERENCES_KEY))!);
    expect(stored).toMatchObject({ heightUnit: 'in', weightUnit: 'lb' });
    expect(screen.getByText('YOUR PROFILE')).toBeTruthy();
    expect(screen.getByText('READINGS')).toBeTruthy();
    expect(screen.getByText('Changes apply to new readings and entries. What you entered before stays exactly as you entered it. Nothing is converted.')).toBeTruthy();
    expect(screen.queryByTestId('hm-units-weight')).toBeNull();
  });

  it('Weight here is the server unit: a pick sets units.weight, keeps the profile preference in step, and converts nothing', async () => {
    const api = fakeMeasurementsApi();
    await mount(api);
    const before = (await api.units()).weight;
    const target = before === 'lb' ? 'kg' : 'lb';
    await screen.findByTestId('hm-units-weightUnit');
    await fireEvent.press(within(id('hm-units-weightUnit-choice')).getByText(target));
    await waitFor(() => expect(api.calls.some((c) => c[0] === 'setUnits' && (c[1] as { weight?: string }).weight === target)).toBe(true));
    expect((await api.units()).weight).toBe(target);
    await waitFor(() => expect(currentPreferences()).toMatchObject({ weightUnit: target }));
    // Only the unit was sent: no value, no converted number.
    const sent = api.calls.filter((c) => c[0] === 'setUnits').map((c) => c[1]);
    expect(sent).toEqual([{ weight: target }]);
  });
});
