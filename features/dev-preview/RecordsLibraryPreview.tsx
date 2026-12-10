// DEV ONLY. Every Plan v2 Phase 4 state of Documents (R-DOC-01), Record detail (R-DOC-02) and
// Add Health Record (S-RX-01), drawn from the views with fixed synthetic data. No backend, no session.
// /dev/preview/library?state=…&theme=dark&fontScale=2
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { DocumentsList, type DocumentsListProps } from '../recordsLibrary/DocumentsList';
import { RecordDetail, type RecordDetailProps, type ThumbState } from '../recordsLibrary/RecordDetail';
import { RecordViewer } from '../recordsLibrary/RecordViewer';
import { PageUrlCache } from '../recordsLibrary/pageUrls';
import { AddHealthRecord, type AddHealthRecordProps } from '../capture/AddHealthRecord';
import { EMPTY_SELECTION } from '../capture/captureModel';
import { t } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import { applyPreviewFontScale } from './previewFontScale';
import { DETAIL_IMAGES, DETAIL_PDF, ONE_PDF, RECORDS, RECORDS_UNREAD, TEN_PAGES, THREE_PAGES, fixtureHealthRecordsApi } from './recordsFixtures';

const noop = () => {};

function Frame({ children }: { children: React.ReactNode }) {
  const { color: c } = useTheme();
  return <SafeAreaView style={[styles.fill, { backgroundColor: c.bg.screen }]}>{children}</SafeAreaView>;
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

export const LIBRARY_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  'rdoc-grouped': () => list(),
  'rdoc-date-unknown': () => list({ records: RECORDS_UNREAD }),
  'rdoc-loading': () => list({ records: null }),
  'rdoc-empty': () => list({ records: [] }),
  'rdoc-search': () => list({ search: 'blood' }),
  'rdoc-search-none': () => list({ search: 'thyroid' }),
  'rdoc-failed': () => list({ records: null, failed: true }),
  'rdoc-offline': () => list({ offline: true }),
  'rdoc-offline-none': () => list({ records: null, offline: true }),
  'rdoc-delete-failed': () => list({ deleteFailed: true, onDismissDeleteFailed: noop }),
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
