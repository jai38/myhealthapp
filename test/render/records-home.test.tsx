// R-00 Records home (Plan v2 Phase 9 T6): AT-R00-01, 02, 03, 05, 06, 07, 09, 10, 11, 12, the
// section registry, the first-time and offline states, and tab-again. Synthetic data only
// ("Asha Test"); no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { PreviewHost } from '../../features/dev-preview/PreviewHost';
import { PREVIEW_SECTIONS } from '../../features/dev-preview/recordsHomePreview';
import { RECORDS } from '../../features/dev-preview/recordsFixtures';
import { RecordsHome } from '../../features/records/RecordsHome';
import { RecordsHomeScreen } from '../../features/records/RecordsScreen';
import { RECORDS_SECTIONS, SECTION_ORDER, documentsSection, orderedSections, showsRecordsHome, type RecordsHomeNav } from '../../features/records/sections';
import { DocumentsScreen } from '../../features/recordsLibrary/RecordsContainers';
import { authService, type UserSession } from '../../services/auth/auth-service';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import type { HealthRecord } from '../../services/records/health-records-service';
import { createSummaryApi, newestAdded, type RecordsSummary } from '../../services/records/records-summary';
import { renderPreview } from './support/renderPreview';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();
const rowKeys = () => screen.getAllByTestId(/^r00-row-/).map((n) => String(n.props.testID).replace('r00-row-', ''));

const summaryOf = (records: HealthRecord[]): RecordsSummary => ({ documents: { count: records.length, recent: newestAdded(records) } });
const navMock = (): RecordsHomeNav & { [K in keyof RecordsHomeNav]: ReturnType<typeof vi.fn> } => ({
  openDocuments: vi.fn(),
  openRecord: vi.fn(),
  openReview: vi.fn(),
  addRecord: vi.fn(),
});
const home = (over: Partial<React.ComponentProps<typeof RecordsHome>> = {}, theme: 'light' | 'dark' = 'light') =>
  render(
    <ThemeProvider scheme={theme}>
      <RecordsHome summary={summaryOf(RECORDS)} failed={false} offline={false} nav={navMock()} onRetry={vi.fn()} sections={PREVIEW_SECTIONS} {...over} />
    </ThemeProvider>,
  );

afterEach(() => vi.clearAllMocks());

describe('section registry (D20)', () => {
  it('shows only sections that work: today that is Documents alone, so the tab opens Documents directly', async () => {
    expect(RECORDS_SECTIONS.map((s) => s.key)).toEqual(['documents']);
    expect(showsRecordsHome(RECORDS_SECTIONS)).toBe(false);
    expect(showsRecordsHome(PREVIEW_SECTIONS)).toBe(true);
  });

  it('a row is added by one entry, and the order is the approved one whatever order they are listed in', async () => {
    const extra = (key: 'timeline' | 'conditions' | 'measurements') => ({ ...documentsSection, key });
    const listed = [extra('measurements'), documentsSection, extra('timeline'), extra('conditions')];
    expect(orderedSections(listed).map((s) => s.key)).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
    expect(SECTION_ORDER).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
  });
});

describe('summary adapter over the list route', () => {
  it('gives the count and the 3 newest added, whatever order the list is in', async () => {
    const listRecords = vi.fn(async () => RECORDS);
    const s = await createSummaryApi({ listRecords }).getSummary();
    expect(s.documents.count).toBe(5);
    expect(s.documents.recent.map((r) => r.id)).toEqual(['rec-new', 'rec-new2', 'rec-lab']);
    expect(Object.keys(s.documents)).toEqual(['count', 'recent']);
  });
});

describe.each(THEMES)('R-00 Records home (%s)', (theme) => {
  it('AT-R00-01: four rows in the approved order', async () => {
    await home({}, theme);
    expect(rowKeys()).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
    expect(screen.getAllByTestId(/^r00-row-/).map((n) => n.props.accessibilityLabel.split('.')[0])).toEqual(['Medical Timeline', 'Documents', 'Medical Conditions', 'Health Measurements']);
  });

  it('AT-R00-02: no All / Pending / Verified filters here', async () => {
    await home({}, theme);
    absent('rdoc-filter');
    expect(screen.queryByText(t('documents.filterPending'))).toBeNull();
    expect(screen.queryByText(t('documents.filterVerified'))).toBeNull();
  });

  it('AT-R00-03: tap Documents opens Documents with All (no filter, no sort)', async () => {
    const nav = navMock();
    await home({ nav }, theme);
    await fireEvent.press(id('r00-row-documents'));
    expect(nav.openDocuments).toHaveBeenCalledTimes(1);
    expect(nav.openDocuments).toHaveBeenCalledWith();
  });

  it('AT-R00-05: Recently added is the 3 newest by added date, with the same status chips and actions as Documents', async () => {
    await home({}, theme);
    const rows = screen.getAllByTestId(/^r00-recent-[^-]+-?[a-z0-9]*$/).filter((n) => !/-(title|detail|status|note|continue|reading|unsaved|restricted)$/.test(String(n.props.testID)));
    expect(rows.map((n) => n.props.testID)).toEqual(['r00-recent-rec-new', 'r00-recent-rec-new2', 'r00-recent-rec-lab']);
    expect(id('r00-recent-rec-new-status')).toHaveTextContent('Not read yet');
    absent('r00-recent-rec-pdf');
  });

  it('AT-R00-06: See All Documents opens Documents, All, sorted by Recently added', async () => {
    const nav = navMock();
    await home({ nav }, theme);
    await fireEvent.press(id('r00-see-all'));
    expect(nav.openDocuments).toHaveBeenCalledWith({ sort: 'added' });
  });

  it('AT-R00-07: a restricted newest record is a neutral row: no title, type or lab', async () => {
    const restricted: HealthRecord = { ...RECORDS[0]!, id: 'rec-gen', title: 'Asha Test genetic panel', createdAt: '2026-12-11T09:00:00Z', isRestricted: true, typeConfirmed: true, documentType: 'genetic_report', saved: true };
    await home({ summary: summaryOf([restricted, ...RECORDS]) }, theme);
    expect(id('r00-recent-rec-gen-title')).toHaveTextContent('Restricted record');
    expect(screen.queryByText('Asha Test genetic panel')).toBeNull();
    expect(id('r00-recent-rec-gen-detail')).not.toHaveTextContent(/genetic/i);
    expect(id('r00-recent-rec-gen')).toHaveProp('accessibilityLabel', expect.not.stringMatching(/genetic/i));
  });

  it('AT-R00-09: summaries are counts, or type and date, and never a value, result or judgement', async () => {
    await home({}, theme);
    const lines = ['timeline', 'documents', 'conditions', 'measurements'].map((k) => String(id(`r00-summary-${k}`).props.children));
    expect(lines).toEqual(['Latest: Hospital stay · 3–7 Nov', '5 documents', '3 conditions', 'Latest: Blood pressure · 20 Nov']);
    for (const line of lines) expect(line).not.toMatch(/\b(high|low|normal|abnormal|to check|\d+\/\d+|mg|mmHg)\b/i);
  });

  it('AT-R00-10: first time: the Add Health Record card, no Recently added, no floating pill', async () => {
    const nav = navMock();
    await home({ summary: summaryOf([]), nav }, theme);
    expect(id('r00-first-time')).toHaveTextContent(/Your records will appear here\./);
    expect(id('r00-summary-documents')).toHaveTextContent('Nothing yet');
    absent('r00-recent');
    absent('records-add');
    await fireEvent.press(id('r00-add-first'));
    expect(nav.addRecord).toHaveBeenCalledTimes(1);
  });

  it('with records: the + Add Record pill shows and opens Add', async () => {
    const nav = navMock();
    await home({ nav }, theme);
    await fireEvent.press(id('records-add'));
    expect(nav.addRecord).toHaveBeenCalledTimes(1);
  });

  it('fewer than 3 records: only those rows, See All still shown', async () => {
    await home({ summary: summaryOf(RECORDS.slice(0, 2)) }, theme);
    expect(screen.getAllByTestId(/^r00-recent-rec-[a-z0-9]+$/)).toHaveLength(2);
    expect(id('r00-see-all')).toBeTruthy();
  });

  it('AT-R00-11: offline with records already loaded: the banner and the counts from this phone', async () => {
    await home({ offline: true }, theme);
    expect(id('r00-offline')).toHaveTextContent('You’re offline · showing records saved on this phone.');
    expect(id('r00-summary-documents')).toHaveTextContent('5 documents');
  });

  it('offline with nothing loaded says so, with Retry; a failed load online says that', async () => {
    await home({ summary: null, failed: true, offline: true }, theme);
    expect(id('r00-offline-none')).toBeTruthy();
    expect(id('r00-retry')).toBeTruthy();
    await home({ summary: null, failed: true, offline: false }, theme);
    expect(screen.getByTestId('r00-failed')).toBeTruthy();
  });

  it('loading: the rows with skeleton summaries and skeleton recent rows', async () => {
    await home({ summary: null }, theme);
    expect(rowKeys()).toHaveLength(4);
    expect(id('r00-loading')).toBeTruthy();
    absent('r00-summary-documents');
  });

  it('AT-R00-12: each row reads its title and its summary', async () => {
    await home({}, theme);
    expect(id('r00-row-documents')).toHaveProp('accessibilityLabel', 'Documents. 5 documents.');
    expect(id('r00-row-documents')).toHaveProp('accessibilityRole', 'button');
  });
});

describe.each(THEMES)('R-00 in the tab at the largest text size (%s)', (theme) => {
  it.each(['home', 'firstTime', 'offline', 'offlineEmpty', 'loadFailed', 'loading', 'documentsOnly'])('%s renders', async (state) => {
    await render(<PreviewHost screen="records" state={state} fontScale={2} theme={theme} />);
    expect(await screen.findByTestId(`preview-records-${state}`)).toBeTruthy();
    if (state === 'home' || state === 'offline') expect(await screen.findByTestId('r00-row-measurements')).toBeTruthy();
    if (state === 'documentsOnly') expect(await screen.findByTestId('rdoc')).toBeTruthy();
  });
});

describe('Records tab', () => {
  it('home: reads the list through the summary adapter and shows the rows and Recently added', async () => {
    await renderPreview('records', 'home');
    expect(await screen.findByTestId('r00-rows')).toBeTruthy();
    expect(await screen.findByTestId('r00-summary-documents')).toHaveTextContent('5 documents');
    expect(await screen.findByTestId('r00-recent-rec-new')).toBeTruthy();
  });

  it('first time: the empty card from an empty list', async () => {
    await renderPreview('records', 'firstTime');
    expect(await screen.findByTestId('r00-first-time')).toBeTruthy();
    absent('records-add');
  });

  it('with Documents alone, the tab opens Documents directly: no Back, no rows', async () => {
    await renderPreview('records', 'documentsOnly');
    expect(await screen.findByTestId('rdoc')).toBeTruthy();
    absent('r00');
    absent('records-back');
  });

  it('tapping the Records tab again returns the landing to its first view', async () => {
    await renderPreview('records', 'documentsOnly');
    await fireEvent.press(await screen.findByTestId('rdoc-search'));
    expect(await screen.findByTestId('rdoc-search-input')).toBeTruthy();
    // renderPreview resets the module registry, so take the emitter from the same one the screen has.
    const { emitTabReselect } = await import('../../features/shell/tabReselect');
    await act(async () => emitTabReselect('records'));
    // (The preview freezes the clock, so no waitFor here: the reset is one state update inside act.)
    absent('rdoc-search-input');
  });
});

describe('See All Documents: Documents sorted by Recently added', () => {
  it('one list, newest added first, instead of months', async () => {
    const api = { listRecords: vi.fn(async () => RECORDS) };
    await render(
      <ThemeProvider scheme="light">
        <DocumentsScreen nav={{ openRecord: vi.fn(), addRecord: vi.fn(), back: vi.fn() }} api={api} initialSort="added" />
      </ThemeProvider>,
    );
    expect(await screen.findByTestId('rdoc-group-added')).toBeTruthy();
    const ids = screen.getAllByTestId(/^doc-row-rec-[a-z0-9]+$/).map((n) => n.props.testID);
    expect(ids).toEqual(['doc-row-rec-new', 'doc-row-rec-new2', 'doc-row-rec-lab', 'doc-row-rec-pdf', 'doc-row-rec-old']);
    absent('rdoc-group-2026-11');
  });
});

describe('Records home is for one person only', () => {
  const session = (userId: string): UserSession => ({ userId, email: `${userId}@example.invalid`, fullName: userId, patientProfileId: `p-${userId}`, accessToken: 'not-a-real-token', expiresAt: 4_102_444_800 });
  const signInAs = (s: UserSession | null) =>
    act(async () => {
      const i = authService as unknown as { currentSession: UserSession | null; notifyListeners: () => void };
      i.currentSession = s;
      i.notifyListeners();
    });
  const wrap = (node: React.ReactNode, status: 'online' | 'offline' = 'online') => (
    <ThemeProvider scheme="light">
      <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
    </ThemeProvider>
  );

  it('AT-R00-11: after a switch of person, the next person never sees the last person’s counts', async () => {
    await signInAs(session('user-a'));
    const first = { getSummary: vi.fn(async () => summaryOf(RECORDS)) };
    const view = await render(wrap(<RecordsHomeScreen sections={PREVIEW_SECTIONS} api={first} />));
    expect(await screen.findByTestId('r00-summary-documents')).toHaveTextContent('5 documents');
    await view.unmount();

    await signInAs(session('user-b'));
    const never = { getSummary: vi.fn(() => new Promise<RecordsSummary>(() => {})) };
    await render(wrap(<RecordsHomeScreen sections={PREVIEW_SECTIONS} api={never} />));
    expect(screen.queryByTestId('r00-summary-documents')).toBeNull();
    expect(screen.getByTestId('r00-loading')).toBeTruthy();
    await signInAs(null);
  });

  it('offline after a good load: the last counts stay, with the banner', async () => {
    await signInAs(session('user-c'));
    const ok = { getSummary: vi.fn(async () => summaryOf(RECORDS)) };
    const view = await render(wrap(<RecordsHomeScreen sections={PREVIEW_SECTIONS} api={ok} />));
    await screen.findByTestId('r00-summary-documents');
    await view.unmount();
    const down = { getSummary: vi.fn(async () => Promise.reject(new Error('offline'))) };
    await render(wrap(<RecordsHomeScreen sections={PREVIEW_SECTIONS} api={down} />, 'offline'));
    expect(await screen.findByTestId('r00-offline')).toBeTruthy();
    expect(screen.getByTestId('r00-summary-documents')).toHaveTextContent('5 documents');
    await signInAs(null);
  });
});

describe('tab-again (R00-OD-5)', () => {
  it('the tab bar announces a press on the tab you are already on, and only then', async () => {
    const { RouterTabBar } = await import('../../features/shell/RouterTabBar');
    const { onTabReselect } = await import('../../features/shell/tabReselect');
    const heard = vi.fn();
    const off = onTabReselect('records', heard);
    const state = { index: 1, routes: [{ key: 'a', name: 'index' }, { key: 'b', name: 'records' }, { key: 'c', name: 'medications' }, { key: 'd', name: 'profile' }] };
    const navigation = { emit: vi.fn(() => ({ defaultPrevented: false })), navigate: vi.fn() };
    await render(
      <ThemeProvider scheme="light">
        <RouterTabBar state={state} navigation={navigation} />
      </ThemeProvider>,
    );
    await fireEvent.press(id('tab-bar-medicines'));
    expect(heard).not.toHaveBeenCalled();
    await fireEvent.press(id('tab-bar-records'));
    expect(heard).toHaveBeenCalledTimes(1);
    off();
  });
});
