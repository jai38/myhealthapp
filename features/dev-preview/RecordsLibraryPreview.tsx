// DEV ONLY. Every Phase 8 state: R-00, R-DOC-01, R-DOC-02, S-RX-01, S-RX-02 and the S06 v1.1 row,
// drawn from the views with fixed synthetic data. No backend, no session.
// /dev/preview/library?state=…&theme=dark&fontScale=2
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { layout, space } from '../../design/tokens';
import { AppHeader } from '../../design/components/Glass';
import type { DocumentRow, RecordDetail as Detail } from '../../services/records/records-types';
import { RecordsHome } from '../recordsLibrary/RecordsHome';
import { DocumentsList, type DocumentsListProps } from '../recordsLibrary/DocumentsList';
import { RecordDetail, type RecordDetailProps } from '../recordsLibrary/RecordDetail';
import { RecordsToReviewRow } from '../recordsLibrary/RecordsToReview';
import { AddHealthRecord, type AddHealthRecordProps } from '../capture/AddHealthRecord';
import { ReviewDocument, type ReviewDocumentProps } from '../capture/ReviewDocument';
import { EMPTY_SELECTION, rotate, startEditing } from '../capture/captureModel';
import { WelcomeToday } from '../today/WelcomeToday';
import { applyPreviewFontScale } from './previewFontScale';
import { DETAIL, DETAIL_RESTRICTED, DETAIL_VERIFIED, ONE_PDF, PENDING, ROWS, SUMMARY, SUMMARY_EMPTY, TEN_PAGES, THREE_PAGES, VERIFIED } from './recordsFixtures';

const noop = () => {};

function Frame({ children }: { children: React.ReactNode }) {
  const { color: c } = useTheme();
  return <SafeAreaView style={[styles.fill, { backgroundColor: c.bg.screen }]}>{children}</SafeAreaView>;
}

const home = (over: Partial<React.ComponentProps<typeof RecordsHome>> = {}) => (
  <RecordsHome summary={SUMMARY} failed={false} offline={false} onRetry={noop} onOpenDocuments={noop} onSeeAll={noop} onOpenRecord={noop} onSearch={noop} onAdd={noop} {...over} />
);

const list = (over: Partial<DocumentsListProps> = {}) => (
  <DocumentsList
    filter="all"
    onFilterChange={noop}
    pendingCount={PENDING.length}
    types={[]}
    sort="documentDate"
    rows={ROWS}
    failed={false}
    offline={false}
    onRetry={noop}
    onBack={noop}
    onOpenRecord={noop}
    onAdd={noop}
    onRemoveType={noop}
    onResetFilters={noop}
    search={null}
    onOpenSearch={noop}
    onSearchChange={noop}
    onCloseSearch={noop}
    sheetOpen={false}
    onOpenSheet={noop}
    onCloseSheet={noop}
    sheetTypes={[]}
    sheetSort="documentDate"
    onSheetTypes={noop}
    onSheetSort={noop}
    onApplySheet={noop}
    onResetSheet={noop}
    {...over}
  />
);

const detail = (record: Detail | null, over: Partial<RecordDetailProps> = {}) => (
  <RecordDetail
    load={record ? 'ready' : 'loading'}
    record={record}
    onBack={noop}
    onRetry={noop}
    onViewOriginal={noop}
    originalFailed={false}
    onOpenLinked={noop}
    menuOpen={false}
    onOpenMenu={noop}
    onCloseMenu={noop}
    deleteOpen={false}
    onAskDelete={noop}
    onCancelDelete={noop}
    onConfirmDelete={noop}
    deleting={false}
    deleteFailed={false}
    {...over}
  />
);

const add = (over: Partial<AddHealthRecordProps> = {}) => (
  <AddHealthRecord
    name="Asha Test"
    selection={EMPTY_SELECTION}
    preparing={false}
    offline={false}
    message={null}
    accessOff={null}
    onOpenSettings={noop}
    onTakePhoto={noop}
    onChoosePhotos={noop}
    onUploadFile={noop}
    onRemove={noop}
    addSheetOpen={false}
    onOpenAddSheet={noop}
    onCloseAddSheet={noop}
    tipsOpen={false}
    onToggleTips={noop}
    onContinue={noop}
    onBack={noop}
    discardOpen={false}
    onDiscard={noop}
    onKeepEditing={noop}
    {...over}
  />
);

const review = (over: Partial<ReviewDocumentProps> = {}) => (
  <ReviewDocument
    name="Asha Test"
    edit={{ ...startEditing(THREE_PAGES), current: 1 }}
    onSelect={noop}
    onRotate={noop}
    onRetake={noop}
    onMove={noop}
    onAskRemove={noop}
    removeOpen={false}
    onConfirmRemove={noop}
    onCancelRemove={noop}
    undoMessage={null}
    onUndo={noop}
    onDismissUndo={noop}
    status="ready"
    progress={null}
    onContinue={noop}
    stopOpen={false}
    onAskStop={noop}
    onConfirmStop={noop}
    onKeepUploading={noop}
    duplicate={null}
    onViewSaved={noop}
    onSaveSeparate={noop}
    onCancelDuplicate={noop}
    onBack={noop}
    {...over}
  />
);

const today = (count: number, stale = false) => (
  <>
    <AppHeader />
    <ScrollView contentContainerStyle={styles.today}>
      <WelcomeToday
        firstName="Asha"
        profileCard={null}
        onOpenProfileCard={noop}
        onGetStarted={noop}
        onUpload={noop}
        onAddMedication={noop}
        reviewRow={<RecordsToReviewRow count={count} stale={stale} onPress={noop} />}
      />
    </ScrollView>
  </>
);

const rows = (r: DocumentRow[]) => r;

export const LIBRARY_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  'r00-default': () => home(),
  'r00-loading': () => home({ summary: null }),
  'r00-empty': () => home({ summary: SUMMARY_EMPTY }),
  'r00-two': () => home({ summary: { documentsCount: 2, recent: [ROWS[0]!, ROWS[5]!] } }),
  'r00-offline': () => home({ offline: true }),
  'r00-failed': () => home({ summary: null, failed: true }),
  'rdoc-all': () => list(),
  'rdoc-pending': () => list({ filter: 'pending', rows: rows(PENDING) }),
  'rdoc-verified': () => list({ filter: 'verified', rows: rows(VERIFIED) }),
  'rdoc-recent': () => list({ sort: 'addedAt', rows: [...ROWS].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1)) }),
  'rdoc-loading': () => list({ rows: null }),
  'rdoc-empty': () => list({ rows: [], pendingCount: 0 }),
  'rdoc-pending-empty': () => list({ filter: 'pending', rows: [], pendingCount: 0 }),
  'rdoc-verified-empty': () => list({ filter: 'verified', rows: [] }),
  'rdoc-filtered': () => list({ types: ['PRESCRIPTION', 'LAB_REPORT'], rows: [ROWS[0]!, ROWS[1]!] }),
  'rdoc-no-match': () => list({ types: ['IMAGING_REPORT'], rows: [] }),
  'rdoc-sheet': () => list({ sheetOpen: true, sheetTypes: ['PRESCRIPTION'] }),
  'rdoc-search': () => list({ search: 'testlab', rows: [ROWS[1]!] }),
  'rdoc-search-empty': () => list({ search: 'thyroid', rows: [] }),
  'rdoc-offline': () => list({ offline: true, filter: 'pending', rows: rows(PENDING) }),
  'rdoc-failed': () => list({ rows: null, failed: true }),
  'rec02-partial': () => detail(DETAIL),
  'rec02-verified': () => detail(DETAIL_VERIFIED),
  'rec02-restricted': () => detail(DETAIL_RESTRICTED),
  'rec02-loading': () => detail(null),
  'rec02-failed': () => detail(null, { load: 'failed' }),
  'rec02-not-found': () => detail(null, { load: 'notFound' }),
  'rec02-menu': () => detail(DETAIL, { menuOpen: true }),
  'rec02-delete': () => detail(DETAIL, { deleteOpen: true }),
  'rec02-delete-plain': () => detail(DETAIL_VERIFIED, { deleteOpen: true }),
  'rec02-delete-failed': () => detail(DETAIL, { deleteOpen: true, deleteFailed: true }),
  'rec02-original-failed': () => detail(DETAIL, { originalFailed: true }),
  'srx01-empty': () => add(),
  'srx01-pages': () => add({ selection: THREE_PAGES }),
  'srx01-ten': () => add({ selection: TEN_PAGES }),
  'srx01-pdf': () => add({ selection: ONE_PDF }),
  'srx01-preparing': () => add({ selection: THREE_PAGES, preparing: true }),
  'srx01-camera-off': () => add({ accessOff: 'camera' }),
  'srx01-too-large': () => add({ message: 'This file is over 15 MB. Try a smaller file or take photos instead.' }),
  'srx01-offline': () => add({ selection: THREE_PAGES, offline: true }),
  'srx01-tips': () => add({ tipsOpen: true }),
  'srx01-add-sheet': () => add({ selection: THREE_PAGES, addSheetOpen: true }),
  'srx01-discard': () => add({ selection: THREE_PAGES, discardOpen: true }),
  'srx01-removed': () => add({ selection: { pages: THREE_PAGES.pages.slice(0, 2) }, undoRemoved: noop }),
  'srx02-ready': () => review(),
  'srx02-rotated': () => review({ edit: rotate({ ...startEditing(THREE_PAGES), current: 1 }, 1), undoMessage: 'Page rotated' }),
  'srx02-pdf': () => review({ edit: startEditing(ONE_PDF) }),
  'srx02-remove': () => review({ removeOpen: true }),
  'srx02-uploading': () => review({ status: 'uploading', progress: { sent: 1, total: 4 } }),
  'srx02-stop': () => review({ status: 'uploading', progress: { sent: 2, total: 4 }, stopOpen: true }),
  'srx02-failed': () => review({ status: 'failed' }),
  'srx02-rejected': () => review({ status: 'rejected' }),
  'srx02-offline': () => review({ status: 'offline' }),
  'srx02-uploaded': () => review({ status: 'uploaded' }),
  'srx02-duplicate': () =>
    review({ duplicate: { documentId: 'rx1', category: 'PRESCRIPTION', documentDate: '2026-11-21', addedAt: '2026-11-22T09:30:00Z', pageCount: 3, restricted: false } }),
  's06-review-3': () => <Frame>{today(3)}</Frame>,
  's06-review-1': () => <Frame>{today(1)}</Frame>,
  's06-review-stale': () => <Frame>{today(3, true)}</Frame>,
  's06-review-0': () => <Frame>{today(0)}</Frame>,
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
  const render = LIBRARY_PREVIEW_STATES[state] ?? LIBRARY_PREVIEW_STATES['r00-default']!;
  if (!ready) return null;
  return (
    <ThemeProvider scheme={theme}>
      <Wrapper state={state}>{render()}</Wrapper>
    </ThemeProvider>
  );
}

function Wrapper({ state, children }: { state: string; children: React.ReactNode }) {
  if (state.startsWith('s06')) return <View style={styles.fill}>{children}</View>;
  return <Frame>{children}</Frame>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  today: { paddingHorizontal: layout.screenMargin, paddingVertical: space.lg, gap: space.xl },
});
