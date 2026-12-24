// DEV ONLY. Every Plan v2 Phase 4 state of Documents (R-DOC-01), Record detail (R-DOC-02) and
// Add Health Record (S-RX-01), drawn from the views with fixed synthetic data. No backend, no session.
// /dev/preview/library?state=…&theme=dark&fontScale=2
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { NO_FACETS } from '../recordsLibrary/recordsModel';
import { DocumentsList, type DocumentsListProps } from '../recordsLibrary/DocumentsList';
import { RecordDetail, type RecordDetailProps, type ThumbState } from '../recordsLibrary/RecordDetail';
import { RecordViewer } from '../recordsLibrary/RecordViewer';
import { PageUrlCache } from '../recordsLibrary/pageUrls';
import { ReviewDocument, type ReviewDocumentProps } from '../capture/ReviewDocument';
import { AddHealthRecord, type AddHealthRecordProps } from '../capture/AddHealthRecord';
import { EMPTY_SELECTION } from '../capture/captureModel';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import ReadingFlow from '../reading/ReadingFlow';
import { DuplicateSheet, KeptRestrictedSheet, LeaveSheet, MismatchSheet, PendingSheet } from '../reading/ReadingSheets';
import { TypeSheet } from '../reading/ReadingViews';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { RECORDS_BY_STATUS, fakeReadingApi, type FakeOptions, type ReadingScenario } from './readingFixtures';
import { applyPreviewFontScale } from './previewFontScale';
import { RemindSheet } from '../notifications/RemindSheet';
import type { FinishReminderApi } from '../notifications/FinishReminder';
import type { Tracking } from '../recordsLibrary/recordDetailModel';
import type { Reading } from '../../services/records/reading-types';
import { RECORDS_BOARD, DETAIL_IMAGES, DETAIL_ONE_PAGE, DETAIL_PDF, ONE_PDF, RECORDS, RECORDS_UNREAD, TEN_PAGES, THREE_PAGES, fixtureHealthRecordsApi } from './recordsFixtures';

const noop = () => {};

function Frame({ children }: { children: React.ReactNode }) {
  // Transparent: the mesh behind the preview shows, as in the app (A-SH-02).
  return <SafeAreaView style={styles.fill}>{children}</SafeAreaView>;
}

const list = (over: Partial<DocumentsListProps> = {}) => (
  <DocumentsList
    records={RECORDS}
    failed={false}
    offline={false}
    onRetry={noop}
    onBack={noop}
    onOpenRecord={noop}
    onAdd={noop}
    search={null}
    onOpenSearch={noop}
    onSearchChange={noop}
    onCloseSearch={noop}
    {...over}
  />
);

const ready = (detail: HealthRecordDetail): Record<string, ThumbState> =>
  Object.fromEntries(detail.pages.map((p) => [p.id, { state: 'ready', uri: `https://files.test/${p.id}.jpg` } as ThumbState]));

const detail = (record: HealthRecordDetail | null, over: Partial<RecordDetailProps> = {}) => (
  <RecordDetail
    load={record ? 'ready' : 'loading'}
    record={record}
    onBack={noop}
    onRetry={noop}
    thumbs={record ? ready(record) : {}}
    onOpenPage={noop}
    onRetryThumb={noop}
    onThumbError={noop}
    onOpenPdf={noop}
    pdfFailed={false}
    menuOpen={false}
    onOpenMenu={noop}
    onCloseMenu={noop}
    onAskRename={noop}
    onAskDelete={noop}
    renameOpen={false}
    renameValue={record?.title ?? ''}
    renameError={null}
    renaming={false}
    onRenameChange={noop}
    onSaveRename={noop}
    onCancelRename={noop}
    deleteOpen={false}
    onConfirmDelete={noop}
    onCancelDelete={noop}
    {...over}
  />
);

/** A PDF record in the viewer: 4 pages drawn by the render route. `failed` makes the route answer 503. */
function PdfViewerPreview({ failed = false }: { failed?: boolean }) {
  const cache = useMemo(() => {
    const api = fixtureHealthRecordsApi();
    return new PageUrlCache(failed ? { ...api, pageRenderUrl: () => Promise.reject(new ApiError(503, 'RENDER_UNAVAILABLE', 'down')) } : api, DETAIL_PDF.id);
  }, [failed]);
  return (
    <>
      {detail(DETAIL_PDF)}
      <RecordViewer visible pages={DETAIL_PDF.pages} pdf={{ pageId: DETAIL_PDF.pages[0]!.id, from: 1, to: 4 }} startIndex={1} cache={cache} onClose={noop} />
    </>
  );
}

function ViewerPreview() {
  const cache = useMemo(() => new PageUrlCache(fixtureHealthRecordsApi(), DETAIL_IMAGES.id), []);
  return (
    <>
      {detail(DETAIL_IMAGES)}
      <RecordViewer visible pages={DETAIL_IMAGES.pages} startIndex={1} cache={cache} onClose={noop} />
    </>
  );
}

const add = (over: Partial<AddHealthRecordProps> = {}) => (
  <AddHealthRecord
    name="Asha Test"
    selection={EMPTY_SELECTION}
    preparing={false}
    offline={false}
    notice={null}
    accessOff={null}
    upload={{ kind: 'idle' }}
    onOpenSettings={noop}
    onTakePhoto={noop}
    onChoosePhotos={noop}
    onUploadFile={noop}
    onRemove={noop}
    addSheetOpen={false}
    onOpenAddSheet={noop}
    onCloseAddSheet={noop}
    tipsOpen={false}
    onOpenTips={noop}
    onCloseTips={noop}
    onTryAgain={noop}
    onCancelWaiting={noop}
    onContinue={noop}
    onBack={noop}
    discardOpen={false}
    onDiscard={noop}
    onKeepEditing={noop}
    {...over}
  />
);

// R-DOC-02 on the board's data (D5): a saved prescription with its reading, so What you checked, the medicines and
// History draw from the real model. The record is Partially Verified; `over` changes it.
function BoardDetail({ over = {}, props = () => ({}), scenario = 'prescription', reading: patchReading }: { over?: Partial<HealthRecordDetail>; props?: (reading: Reading | null) => Partial<RecordDetailProps>; scenario?: ReadingScenario; reading?: (r: Reading) => Reading }) {
  const api = useMemo(() => fakeReadingApi(scenario, { saved: true }), [scenario]);
  const [reading, setReading] = useState<Reading | null | undefined>(undefined);
  useEffect(() => {
    void api.getReading('rec-new').then((r) => setReading(r && patchReading ? patchReading(r) : r));
  }, [api, patchReading]);
  if (reading === undefined) return null;
  const record: HealthRecordDetail = {
    ...DETAIL_ONE_PAGE,
    id: 'rec-new',
    pages: [DETAIL_ONE_PAGE.pages[0]!, { ...DETAIL_ONE_PAGE.pages[0]!, id: 'page-2', position: 2 }],
    titleIsDefault: true,
    saved: true,
    savedAt: '2026-11-22T09:00:00Z',
    typeConfirmed: true,
    documentType: TYPE_OF[scenario] ?? 'prescription',
    provider: 'Dr. Rao',
    documentDate: '2026-11-22',
    readingStatus: 'read',
    verificationStatus: 'partially_verified',
    progress: { total: 4, checked: 3, needAttention: 1 },
    ...over,
  };
  return detail(record, { reading, onContinue: noop, onReviewMedicines: noop, ...props(reading) });
}
const TYPE_OF: Partial<Record<ReadingScenario, HealthRecordDetail['documentType']>> = { prescription: 'prescription', lab: 'laboratory_report', geneticTyped: 'genetic_report', consultation: 'consultation', hospital: 'hospitalization', bill: 'medical_bill', vaccination: 'vaccination', imaging: 'imaging_report', other: 'other_document' };
/** The board's partial record: the first medicines checked, the last one not. */
const checkFirst = (n: number) => (r: Reading): Reading => ({ ...r, items: r.items.map((i) => (/^it-(med|test)-\d+$/.test(i.id) && Number(i.id.split('-')[2]) <= n ? { ...i, state: 'confirmed' as const } : i)) });
const noReminder = () => ({ at: null, nowMs: Date.parse('2026-11-23T10:00:00'), openSheet: noop, setQuick: noop, remove: noop, sheet: null });
const withReminder = (open = false): FinishReminderApi => ({
  at: new Date('2026-11-27T09:00:00'),
  nowMs: Date.parse('2026-11-23T10:00:00'),
  openSheet: noop,
  setQuick: noop,
  remove: noop,
  sheet: open ? (
    <RemindSheet visible nowMs={Date.parse('2026-11-23T10:00:00')} onSet={noop} onKeepAnyway={noop} onOpenSettings={noop} onDont={noop} onClose={noop} />
  ) : null,
});
const NOTES = {
  'it-med-1': { text: 'Tracking · reminders on', tone: 'tracking' as const },
  'it-med-2': { text: 'Paused', tone: 'status' as const },
};
const LINKED_ROWS = [
  { id: 'b-bill', title: 'Bill · Wellness Pharmacy', meta: 'Same medicine · 22 Nov 2026' },
  { id: 'b-old', title: 'Prescription · Dr. Rao', meta: 'Earlier copy · 8 Nov 2026' },
  { id: 'b-cond', title: 'Health record', meta: 'Same condition' },
];
const TRACKED: Record<string, Tracking> = { 'it-med-1': 'tracking', 'it-med-2': 'tracking', 'it-med-3': 'recordOnly', 'it-med-4': 'notTracked' };

// S-RX-02 Review Your Document, over drawn pages (no uri: the page is drawn, so nothing is read from the phone).
const drawn = (n: number, over: Partial<(typeof THREE_PAGES.pages)[number]> = {}) => ({ ...THREE_PAGES.pages[0]!, key: `p${n}`, uri: '', width: 1200, height: 1600, sizeBytes: 900000, ...over });
const REVIEW_PAGES = { pages: [drawn(1), drawn(2), drawn(3)] };
const review = (over: Partial<ReviewDocumentProps> = {}) => (
  <ReviewDocument
    name="Asha Test"
    selection={REVIEW_PAGES}
    index={0}
    onIndex={noop}
    upload={{ kind: 'idle' }}
    offline={false}
    editing={false}
    onRotate={noop}
    onCrop={noop}
    onRetake={noop}
    onAskRemove={noop}
    onAddPage={noop}
    removeAsk={false}
    onConfirmRemove={noop}
    onCancelRemove={noop}
    cropOpen={false}
    canResetCrop={false}
    onCropDone={noop}
    onCropReset={noop}
    onCropCancel={noop}
    stopAsk={false}
    onAskStop={noop}
    onConfirmStop={noop}
    onKeepUploading={noop}
    duplicate={null}
    onViewSaved={noop}
    onSaveSeparate={noop}
    onCancelDuplicate={noop}
    addSheetOpen={false}
    onCloseAddSheet={noop}
    onTakePhoto={noop}
    onChoosePhotos={noop}
    onContinue={noop}
    onTryAgain={noop}
    onCancelWaiting={noop}
    onBack={noop}
    {...over}
  />
);
const FLAGGED = { pages: [drawn(1), drawn(2, { sizeBytes: 60000 }), drawn(3)] };

const flowNav = { back: noop, goHome: noop, openRecord: noop, openReview: noop, openReconcile: noop };

/** The real reading flow over the stateful fake: what a person sees on first load of each state. */
function Flow({ scenario, opts, offline = false, pollMs = 3600000 }: { scenario: ReadingScenario; opts?: FakeOptions; offline?: boolean; pollMs?: number }) {
  const api = useMemo(() => fakeReadingApi(scenario, opts), [scenario, opts]);
  return (
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <ReadingFlow id="rec-new" nav={flowNav} api={api} pollMs={pollMs} />
    </ConnectivityContext.Provider>
  );
}

const flow = (scenario: ReadingScenario, opts?: FakeOptions, offline = false) => <Flow scenario={scenario} opts={opts} offline={offline} />;
const SAVED: FakeOptions = { confirmed: true };

const SUMMARY = {
  total: 5,
  checked: 2,
  headline: '2 of 3 medicines confirmed',
  open: [
    { id: 'it-med-2', title: 'Testmed B', reason: 'notChecked' as const },
    { id: 'it-med-3', title: 'Testmed C', reason: 'unable' as const },
  ],
  emptyRequired: [] as string[],
};

const LOOK_ALIKE = { recordId: 'rec-old', title: 'Asha Test prescription', documentType: 'prescription' as const, documentDate: '2026-11-18', provider: 'Testville Clinic', pageCount: 1, savedAt: '2026-11-19T08:00:00Z', matchedOn: ['date' as const, 'provider' as const] };

export const LIBRARY_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  'rdoc-grouped': () => list(),
  'rdoc-board': () => list({ records: RECORDS_BOARD, onFilter: noop, onFacets: noop, onContinue: noop }),
  'rdoc-board-pending': () => list({ records: RECORDS_BOARD, filter: 'pending', onFilter: noop, onFacets: noop, onContinue: noop }),
  'rdoc-board-filtered': () => list({ records: RECORDS_BOARD, onFilter: noop, onFacets: noop, facets: { ...NO_FACETS, types: ['prescription', 'laboratory_report'] }, onContinue: noop }),
  'rdoc-board-filtered-none': () => list({ records: RECORDS_BOARD, onFilter: noop, onFacets: noop, facets: { ...NO_FACETS, types: ['vaccination'], date: 'month' }, onContinue: noop }),
  'rdoc-filter-sheet': () => list({ records: RECORDS_BOARD, onFilter: noop, onFacets: noop, onContinue: noop, openFilterSheet: true }),
  'rdoc-board-offline': () => list({ records: RECORDS_BOARD, offline: true, filter: 'pending', onFilter: noop, onFacets: noop, onContinue: noop }),
  'rdoc-board-restricted': () => list({ records: RECORDS_BOARD.filter((r) => r.documentDate === null || r.id === 'b-mri'), onFilter: noop, onFacets: noop }),
  'rdoc-date-unknown': () => list({ records: RECORDS_UNREAD }),
  'rdoc-loading': () => list({ records: null }),
  'rdoc-empty': () => list({ records: [] }),
  'rdoc-search': () => list({ search: 'blood' }),
  'rdoc-search-none': () => list({ search: 'thyroid' }),
  'rdoc-failed': () => list({ records: null, failed: true }),
  'rdoc-offline': () => list({ offline: true }),
  'rdoc-offline-none': () => list({ records: null, offline: true }),
  'rdoc-delete-failed': () => list({ deleteFailed: true, onDismissDeleteFailed: noop }),
  'rdoc-status': () => list({ records: RECORDS_BY_STATUS, onFilter: noop, onContinue: noop }),
  'rdoc-pending': () => list({ records: RECORDS_BY_STATUS, filter: 'pending', onFilter: noop, onContinue: noop }),
  'rdoc-pending-empty': () => list({ records: RECORDS_BY_STATUS.filter((r) => r.verificationStatus === 'verified'), filter: 'pending', onFilter: noop }),
  'rdoc-pending-offline': () => list({ records: RECORDS_BY_STATUS, filter: 'pending', offline: true, onFilter: noop, onContinue: noop }),
  'rdoc-verified-empty': () => list({ records: RECORDS_BY_STATUS.filter((r) => r.verificationStatus !== 'verified'), filter: 'verified', onFilter: noop }),
  'rec02-board-partial': () => <BoardDetail reading={checkFirst(2)} props={() => ({ reminder: noReminder(), tracking: TRACKED })} />,
  'rec02-board-reminder-set': () => <BoardDetail props={() => ({ reminder: withReminder(), tracking: TRACKED })} />,
  'rec02-board-verified': () => <BoardDetail reading={checkFirst(9)} over={{ verificationStatus: 'verified', progress: { total: 4, checked: 4, needAttention: 0 } }} props={() => ({ tracking: TRACKED, linked: [{ id: 'b-bill', title: 'Bill · Wellness Pharmacy', meta: '22 Nov 2026 · ₹1,284' }] })} />,
  'rec02-board-linked-reminders': () => <BoardDetail reading={checkFirst(9)} props={() => ({ tracking: TRACKED, trackingNotes: NOTES, linked: LINKED_ROWS })} />,
  'rec02-board-remind-sheet': () => <BoardDetail props={() => ({ reminder: withReminder(true), tracking: TRACKED })} />,
  'rec02-board-menu': () => <BoardDetail props={() => ({ reminder: noReminder(), menuOpen: true })} />,
  'rec02-board-type-pick': () => <BoardDetail props={() => ({ reminder: noReminder(), typePickOpen: true })} />,
  'rec02-board-type-confirm': () => <BoardDetail props={() => ({ reminder: noReminder(), typeConfirm: 'laboratory_report' })} />,
  'rec02-board-delete': () => <BoardDetail props={() => ({ reminder: noReminder(), tracking: TRACKED, deleteOpen: true, linked: [{ id: 'a', title: 'Bill', meta: '' }, { id: 'b', title: 'Bill', meta: '' }] })} />,
  'rec02-board-share': () => <BoardDetail props={() => ({ reminder: noReminder(), originalMode: 'share' })} />,
  'rec02-board-affected': () => (
    <BoardDetail
      props={() => ({ reminder: noReminder(), tracking: TRACKED })}
      reading={(r) => ({ ...r, items: r.items.map((i) => (i.id === 'it-med-1' ? { ...i, state: 'needs_check' as const, fields: i.fields.map((f) => (f.key === 'frequency' ? { ...f, history: [{ value: 'once a day', source: 'read', changedAt: '2026-11-24T08:00:00Z' }] } : f)) } : i)) })}
    />
  ),
  'rec02-board-restricted': () => <BoardDetail scenario="geneticTyped" over={{ isRestricted: true, verificationStatus: 'verified', documentDate: '2026-10-12', progress: { total: 1, checked: 1, needAttention: 0 }, savedAt: '2026-10-12T09:00:00Z' }} props={() => ({})} />,
  'rec02-unverified': () => detail({ ...DETAIL_ONE_PAGE, readingStatus: 'read', saved: true, typeConfirmed: true, documentType: 'prescription', verificationStatus: 'unverified' }, { onContinue: noop }),
  'rec02-partial': () => detail({ ...DETAIL_ONE_PAGE, readingStatus: 'read', saved: true, typeConfirmed: true, documentType: 'prescription', verificationStatus: 'partially_verified', progress: { total: 4, checked: 3, needAttention: 1 } }, { onContinue: noop }),
  'rec02-verified': () => detail({ ...DETAIL_ONE_PAGE, readingStatus: 'read', saved: true, typeConfirmed: true, documentType: 'prescription', verificationStatus: 'verified' }, { onContinue: noop }),
  'rec02-reading': () => detail({ ...DETAIL_ONE_PAGE, readingStatus: 'reading' }),
  'rec02-not-saved': () => detail({ ...DETAIL_ONE_PAGE, readingStatus: 'read', typeConfirmed: true, documentType: 'prescription' }, { onContinue: noop }),
  'rec02-locked': () => detail({ ...DETAIL_ONE_PAGE, saved: true, typeConfirmed: true, documentType: 'genetic_report', isRestricted: true }, { locked: true, onUnlock: noop }),
  'rec02-unlock-failed': () => detail({ ...DETAIL_ONE_PAGE, saved: true, typeConfirmed: true, documentType: 'genetic_report', isRestricted: true }, { locked: true, unlockFailed: true, onUnlock: noop }),
  'rd3a-reading': () => flow('reading'),
  'rd3a-failed': () => flow('failed'),
  'rd3a-offline': () => flow('reading', undefined, true),
  'rd3b-suggested': () => flow('prescription'),
  'rd3b-lab': () => flow('lab'),
  'rd3b-cant-tell': () => flow('cantTell'),
  'rd3b-mixed': () => flow('mixedFile'),
  'rd3b-genetic': () => flow('genetic'),
  'rd3c-prescription': () => flow('prescription', SAVED),
  'rd3c-prescription-checked': () => flow('prescription', { ...SAVED, checked: true }),
  'rd3c-no-medicines': () => flow('noMedicines', SAVED),
  'rd3c-unreadable-medicines': () => flow('unreadableMedicines', SAVED),
  'rd3c-lab': () => flow('lab', SAVED),
  'rd3c-verify': () => flow('prescription', { saved: true }),
  'rd3c-bill': () => flow('bill', SAVED),
  'rd3c-genetic': () => flow('genetic', SAVED),
  // Phase 5 T3: every type's review and its states.
  'rd3c-lab-no-results': () => flow('labNoResults', SAVED),
  'rd3c-lab-verify': () => flow('lab', { saved: true }),
  'rd3c-imaging': () => flow('imaging', SAVED),
  'rd3c-imaging-no-impression': () => flow('imagingNoImpression', SAVED),
  'rd3c-consultation': () => flow('consultation', SAVED),
  'rd3c-hospital': () => flow('hospital', SAVED),
  'rd3c-vaccination': () => flow('vaccination', SAVED),
  'rd3c-vaccination-no-doses': () => flow('vaccinationNoDoses', SAVED),
  'rd3c-bill-unclear-total': () => flow('billUnclearTotal', SAVED),
  'rd3c-genetic-typed': () => flow('geneticTyped', SAVED),
  'rd3c-other': () => flow('other', SAVED),
  'rd3c-other-unreadable': () => flow('otherUnreadable', SAVED),
  'rd3b-vaccination': () => flow('vaccination'),
  'rd-sheet-kept-restricted': () => <KeptRestrictedSheet visible onDone={noop} />,
  'rd-sheet-type': () => <TypeSheet visible suggested="prescription" onPick={noop} onClose={noop} />,
  'rd-sheet-type-cant-tell': () => <TypeSheet visible suggested={null} onPick={noop} onClose={noop} />,
  'rd-sheet-pending': () => <PendingSheet visible summary={SUMMARY} groupTitles={{ medicines: 'Medicines' }} busy={false} onSaveLater={noop} onKeep={noop} />,
  'rd-sheet-duplicate': () => <DuplicateSheet visible candidate={LOOK_ALIKE} thisThumb={undefined} thisIsPdf={false} thisDate="2026-11-18" thisPages={1} candidateThumb={undefined} busy={false} error={null} onOpenSaved={noop} onUpdatedCopy={noop} onDifferent={noop} onClose={noop} />,
  'rd-sheet-mismatch': () => <MismatchSheet visible name="Meera Sample" busy={false} error={null} onMine={noop} onNotMine={noop} onClose={noop} />,
  'rd-sheet-leave': () => <LeaveSheet visible busy={false} error={null} onSaveLater={noop} onDiscard={noop} onKeep={noop} />,
  'rec02-images': () => detail(DETAIL_IMAGES),
  'rec02-pdf': () => detail(DETAIL_PDF),
  'rec02-pdf-failed': () => detail(DETAIL_PDF, { pdfFailed: true }),
  'rec02-loading': () => detail(null),
  'rec02-failed': () => detail(null, { load: 'failed' }),
  'rec02-not-found': () => detail(null, { load: 'notFound' }),
  'rec02-thumbs-loading': () => detail(DETAIL_IMAGES, { thumbs: {} }),
  'rec02-thumb-failed': () => detail(DETAIL_IMAGES, { thumbs: { ...ready(DETAIL_IMAGES), 'page-2': { state: 'failed' } } }),
  'rec02-menu': () => detail(DETAIL_IMAGES, { menuOpen: true }),
  'rec02-rename': () => detail(DETAIL_IMAGES, { renameOpen: true }),
  'rec02-rename-error': () => detail(DETAIL_IMAGES, { renameOpen: true, renameValue: '   ', renameError: t('record.renameEmpty') }),
  'rec02-delete': () => detail(DETAIL_IMAGES, { deleteOpen: true }),
  'rec02-viewer': () => <ViewerPreview />,
  'rec02-viewer-pdf': () => <PdfViewerPreview />,
  'rec02-viewer-pdf-failed': () => <PdfViewerPreview failed />,
  'srx02-ready': () => review(),
  'srx02-flagged': () => review({ selection: FLAGGED, index: 1 }),
  'srx02-uploading': () => review({ upload: { kind: 'uploading', done: 1, total: 3 } }),
  'srx02-stop': () => review({ upload: { kind: 'uploading', done: 1, total: 3 }, stopAsk: true }),
  'srx02-duplicate': () => review({ duplicate: { recordId: 'rec-old', title: 'Prescription', dated: '12 Oct 2026', pages: '2 pages', saved: '14 Oct 2026' } }),
  'srx02-duplicate-untitled': () => review({ duplicate: { recordId: 'rec-old', title: 'Prescription', dated: null, pages: '1 page', saved: '10 Dec 2026' } }),
  'srx02-remove': () => review({ index: 1, removeAsk: true }),
  'srx02-pdf': () => review({ selection: { pages: [{ ...drawn(1), mimeType: 'application/pdf', pdfPages: 2, width: undefined, height: undefined }] } }),
  'srx02-failed': () => review({ upload: { kind: 'failed', rejected: false } }),
  'srx02-offline': () => review({ offline: true }),
  'srx02-waiting': () => review({ offline: true, upload: { kind: 'waiting' } }),
  'srx02-crop': () => review({ cropOpen: true }),
  'srx02-undo': () => review({ undo: { message: 'Page rotated', onUndo: noop, onDismiss: noop } }),
  'srx01-empty': () => add(),
  'srx01-pages': () => add({ selection: THREE_PAGES }),
  'srx01-ten': () => add({ selection: TEN_PAGES }),
  'srx01-pdf': () => add({ selection: ONE_PDF }),
  'srx01-preparing': () => add({ selection: THREE_PAGES, preparing: true }),
  'srx01-camera-off': () => add({ accessOff: 'camera' }),
  'srx01-too-large': () => add({ notice: { tone: 'error', title: t('srx01.tooLargeTitle'), body: t('srx01.tooLargeBody') } }),
  'srx01-already-added': () => add({ selection: THREE_PAGES, notice: { tone: 'info', title: t('srx01.alreadyAdded') } }),
  'srx01-uploading': () => add({ selection: THREE_PAGES, upload: { kind: 'uploading', done: 1, total: 3 } }),
  'srx01-saving': () => add({ selection: THREE_PAGES, upload: { kind: 'uploading', done: 3, total: 3 } }),
  'srx01-failed': () => add({ selection: THREE_PAGES, upload: { kind: 'failed', rejected: false } }),
  'srx01-rejected': () => add({ selection: THREE_PAGES, upload: { kind: 'failed', rejected: true } }),
  'srx01-waiting': () => add({ selection: THREE_PAGES, offline: true, upload: { kind: 'waiting' } }),
  'srx01-photos-off': () => add({ accessOff: 'photos' }),
  'srx01-offline': () => add({ selection: THREE_PAGES, offline: true }),
  'srx01-tips': () => add({ tipsOpen: true }),
  'srx01-add-sheet': () => add({ selection: THREE_PAGES, addSheetOpen: true }),
  'srx01-storage-full': () => add({ storageFullOpen: true }),
  'srx01-discard': () => add({ selection: THREE_PAGES, discardOpen: true }),
  'srx01-removed': () => add({ selection: { pages: THREE_PAGES.pages.slice(0, 2) }, undoRemoved: noop }),
};

export const LIBRARY_PREVIEW_NAMES = Object.keys(LIBRARY_PREVIEW_STATES);

export function LibraryPreview({ state, theme, fontScale = 1 }: { state: string; theme: ThemeName; fontScale?: number }) {
  // Scale the text before the first render, as the tab preview does.
  const [ready, setReady] = useState(fontScale <= 1);
  useEffect(() => {
    const undo = applyPreviewFontScale(fontScale);
    setReady(true);
    return undo;
  }, [fontScale]);
  const render = LIBRARY_PREVIEW_STATES[state] ?? LIBRARY_PREVIEW_STATES['rdoc-grouped']!;
  if (!ready) return null;
  return (
    <ThemeProvider scheme={theme}>
      <Wrapper state={state}>{render()}</Wrapper>
    </ThemeProvider>
  );
}

function Wrapper({ state, children }: { state: string; children: React.ReactNode }) {
  return <Frame>{children}</Frame>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
