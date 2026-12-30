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
import { recordTitle, rowDetail } from '../../features/recordsLibrary/recordsModel';
import { renderPreview } from './support/renderPreview';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();
const rowKeys = () => screen.getAllByTestId(/^r00-row-/).map((n) => String(n.props.testID).replace('r00-row-', ''));

const summaryOf = (records: HealthRecord[], conditions: RecordsSummary['conditions'] = { current: 2, notSure: 1, past: 2, toReview: 2 }): RecordsSummary => ({ documents: { count: records.length, recent: newestAdded(records) }, conditions, measurements: { readings: 6, labResults: 0, latest: { type: 'BLOOD_PRESSURE', at: '2026-11-20T03:00:00.000Z', timeKnown: true } }, timeline: { count: 12, latest: { type: 'HOSPITAL_STAY', kind: null, filterType: 'HOSPITAL', date: { from: '2026-11-03', to: '2026-11-07', precision: 'day', approximate: false, basis: 'ADMISSION' } } } });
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
  it('shows only sections that work: Timeline (T10), Documents, Medical Conditions (T7) and Measurements (T9), so the tab opens Records home', async () => {
    expect(orderedSections(RECORDS_SECTIONS).map((s) => s.key)).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
    expect(showsRecordsHome(RECORDS_SECTIONS)).toBe(true);
    // Documents alone still opens Documents directly (R-00 v1.1).
    expect(showsRecordsHome([documentsSection])).toBe(false);
  });

  it('a row is added by one entry, and the order is the approved one whatever order they are listed in', async () => {
    const extra = (key: 'timeline' | 'conditions' | 'measurements') => ({ ...documentsSection, key });
    const listed = [extra('measurements'), documentsSection, extra('timeline'), extra('conditions')];
    expect(orderedSections(listed).map((s) => s.key)).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
    expect(SECTION_ORDER).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
  });
});

describe('summary adapter over GET /records/summary', () => {
  const reply = {
    data: {
      documents: { count: 7 },
      conditions: { current: 2, notSure: 1, past: 2, toReview: 2 },
      recent: [
        { id: 'r1', title: 'Asha Test visit note', documentType: 'consultation', documentDate: '2026-12-01', verificationStatus: 'partially_verified', isRestricted: false, savedAt: '2026-12-10T09:00:00Z' },
        { id: 'r2', title: 'Restricted record', documentType: null, documentDate: null, verificationStatus: 'unverified', isRestricted: true, savedAt: '2026-12-09T09:00:00Z' },
      ],
    },
  };
  it('reads the one route: the count, the conditions counts and the newest saved, in the server order', async () => {
    const get = vi.fn(async () => reply);
    const s = await createSummaryApi({ get } as never).getSummary();
    expect(get).toHaveBeenCalledWith('/records/summary');
    expect(s.documents.count).toBe(7);
    expect(s.documents.recent.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(s.conditions).toEqual({ current: 2, notSure: 1, past: 2, toReview: 2 });
    expect(Object.keys(s.documents)).toEqual(['count', 'unsaved', 'recent']);
  });

  it('a summary row is a saved record: its type and status come from the server, and no pages are made up', async () => {
    const s = await createSummaryApi({ get: async () => reply } as never).getSummary();
    const first = s.documents.recent[0]!;
    expect(first).toMatchObject({ saved: true, typeConfirmed: true, documentType: 'consultation', verificationStatus: 'partially_verified', pageCount: 0 });
    expect(rowDetail(first)).toBe('Doctor Consultation & Clinical Notes');
    expect(rowDetail(s.documents.recent[1]!)).toBe('');
  });

  it('never sends a patient id: the call has no body and no id in the path', async () => {
    const get = vi.fn(async () => reply);
    await createSummaryApi({ get } as never).getSummary();
    expect(String((get.mock.calls as unknown as string[][])[0]![0])).toBe('/records/summary');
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
    expect(id('r00-recent-rec-new-status')).toHaveTextContent('Unverified');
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
    expect(lines).toEqual(['Latest: Hospital stay · 3–7 Nov', '5 documents', '3 current · 2 to review', 'Latest: Blood pressure · 20 Nov']);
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

describe('R-00 with the sections that work today (Phase 9 T10)', () => {
  it('shows four rows, Timeline, Documents, Medical Conditions then Measurements, from the live registry (T10)', async () => {
    await home({ sections: RECORDS_SECTIONS });
    expect(rowKeys()).toEqual(['timeline', 'documents', 'conditions', 'measurements']);
    expect(id('r00-summary-timeline')).toHaveTextContent('Latest: Hospital stay · 3–7 Nov');
    expect(id('r00-summary-measurements')).toHaveTextContent('Latest: Blood pressure · 20 Nov');
    expect(id('r00-summary-documents')).toHaveTextContent('5 documents');
    expect(id('r00-summary-conditions')).toHaveTextContent('3 current · 2 to review');
  });

  it('"to review" is on the Conditions row only, never on Documents (Lead review 3)', async () => {
    await home({ sections: RECORDS_SECTIONS });
    expect(id('r00-summary-documents')).not.toHaveTextContent(/review/i);
    expect(id('r00-row-conditions')).toHaveProp('accessibilityLabel', 'Medical Conditions. 3 current · 2 to review.');
  });

  it('no waiting suggestions: the line is the count alone; none at all: "Nothing yet"', async () => {
    await home({ sections: RECORDS_SECTIONS, summary: summaryOf(RECORDS, { current: 3, notSure: 0, past: 2, toReview: 0 }) });
    expect(id('r00-summary-conditions')).toHaveTextContent('3 current');
    expect(id('r00-summary-conditions')).not.toHaveTextContent(/review/);
    await home({ sections: RECORDS_SECTIONS, summary: summaryOf(RECORDS, { current: 0, notSure: 0, past: 0, toReview: 0 }) });
    expect(screen.getAllByTestId('r00-summary-conditions').at(-1)).toHaveTextContent('Nothing yet');
  });

  it('the line never holds a condition name (D1)', async () => {
    await home({ sections: RECORDS_SECTIONS });
    expect(id('r00-summary-conditions').props.children).toMatch(/^[\d\sa-z·]+$/);
  });

  it('tapping the Conditions row opens Medical Conditions', async () => {
    const nav = { ...navMock(), openConditions: vi.fn() };
    await home({ sections: RECORDS_SECTIONS, nav });
    await fireEvent.press(id('r00-row-conditions'));
    expect(nav.openConditions).toHaveBeenCalledTimes(1);
  });

  it('the live tab draws these two rows from the summary route', async () => {
    await renderPreview('records', 'home');
    expect(await screen.findByTestId('r00-row-conditions')).toBeTruthy();
    expect(await screen.findByTestId('r00-summary-conditions')).toHaveTextContent('3 current · 2 to review');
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
    const api = { listRecordsPage: vi.fn(async () => ({ records: RECORDS, nextCursor: null })) };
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
    const state = { index: 1, routes: [{ key: 'a', name: '(today)' }, { key: 'b', name: '(records)' }, { key: 'c', name: '(medications)' }, { key: 'd', name: '(profile)' }] };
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

describe('D7 NEW-01: no record row is titled by its upload date (AT-R01-12)', () => {
  const UPLOAD_DATE_TITLE = /Health record\s*·\s*\d/;
  const reply = (title: string, documentType: string | null) => ({
    data: {
      documents: { count: 2 },
      conditions: { current: 0, notSure: 0, past: 0, toReview: 0 },
      recent: [{ id: 'u1', title, documentType, documentDate: null, verificationStatus: 'unverified', isRestricted: false, savedAt: '2026-12-10T09:00:00Z' }],
    },
  });
  const summaryFor = async (title: string, documentType: string | null) => createSummaryApi({ get: vi.fn(async () => reply(title, documentType)) } as never).getSummary();

  it('an untyped record the server titled by its upload date reads plain "Health record" on Records home', async () => {
    const s = await summaryFor('Health record · 10 Dec 2026', null);
    expect(recordTitle(s.documents.recent[0])).toBe('Health record');
    await home({ summary: s });
    id("r00-recent-u1");
    expect(screen.queryAllByText(UPLOAD_DATE_TITLE)).toHaveLength(0);
    expect(screen.getAllByText('Health record').length).toBeGreaterThan(0);
  });

  it('a typed record reads as its type; a title the person typed is kept', async () => {
    expect(recordTitle((await summaryFor('Health record · 10 Dec 2026', 'prescription')).documents.recent[0])).toBe('Prescription');
    expect(recordTitle((await summaryFor('Asha Test blood report', 'laboratory_report')).documents.recent[0])).toBe('Asha Test blood report');
  });

  it('no row on Records home or the Documents list shows an upload date as its title', async () => {
    const s = summaryOf(RECORDS);
    await home({ summary: s });
    expect(screen.queryAllByText(UPLOAD_DATE_TITLE)).toHaveLength(0);
    for (const r of RECORDS) expect(recordTitle(r)).not.toMatch(UPLOAD_DATE_TITLE);
  });
});
