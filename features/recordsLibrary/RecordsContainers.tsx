// Data for Documents (R-DOC-01) and Record detail (R-DOC-02), Plan v2 Phase 4. Each container
// loads from the live records API (api.md "Health records"), keeps its view's state and hands
// navigation to its route. Nothing here logs titles or links (rule 8).
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { unlockWithDevice } from '../../services/security/app-lock';
import { useConnectivity } from '../../services/network/useConnectivity';
import { healthRecordsApi, type HealthRecord, type HealthRecordDetail, type HealthRecordsApi } from '../../services/records/health-records-service';
import { DocumentsList } from './DocumentsList';
import { RecordReminder } from '../notifications/RecordReminder';
import { RecordDetail, type DetailLoad, type ThumbState } from './RecordDetail';
import { RecordViewer } from './RecordViewer';
import { PageUrlCache } from './pageUrls';
import { pendingDelete, type PendingDeleteStore } from './pendingDelete';
import { checkTitle, type DocumentsFilter } from './recordsModel';
import { pdfViewRange } from './viewerMath';
import { RecordVitals, checkedVitals, type VitalItem } from './RecordVitals';
import type { FromRecordApi } from '../../services/measurements/lab-service';

export function RecordsFrame({ children, edges = ['top'] }: { children: React.ReactNode; edges?: ('top' | 'bottom')[] }) {
  const { color: c } = useTheme();
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: c.bg.screen }]}>
      {children}
    </SafeAreaView>
  );
}

export interface RecordsNav {
  /** Documents, All. `sort: 'added'` is See All under Recently added; `search` opens the search at once. */
  openDocuments: (opts?: { sort?: 'added'; search?: boolean }) => void;
  openRecord: (id: string) => void;
  /** The reading flow: Continue Verification, or finishing a record left half-checked. */
  openReview: (id: string) => void;
  /** S-RX-04 Review medicines. */
  openReconcile?: (id: string) => void;
  /** R-00: the Medical Timeline row (Plan v2 Phase 9 T10). */
  openTimeline?: () => void;
  /** R-00: the Medical Conditions row (Plan v2 Phase 9 T7). */
  openConditions?: () => void;
  openMeasurements?: () => void;
  addRecord: () => void;
  back: () => void;
}

function usePendingDelete(store: PendingDeleteStore) {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

// ---- R-DOC-01 ---------------------------------------------------------------------------------

export function DocumentsScreen({
  nav,
  api = healthRecordsApi,
  store = pendingDelete,
  initialFilter = 'all',
  initialSort,
  initialSearch = false,
  resetKey,
}: {
  /** `back` is absent when Documents is the Records landing. */
  nav: Pick<RecordsNav, 'openRecord' | 'addRecord'> & Partial<Pick<RecordsNav, 'openReview' | 'back'>>;
  api?: Pick<HealthRecordsApi, 'listRecords'>;
  store?: PendingDeleteStore;
  /** Pending Verification starts selected when Today's Records to Review opens Documents (S06 v1.1). */
  initialFilter?: DocumentsFilter;
  /** 'added' when opened by See All Documents on Records home. */
  initialSort?: 'added';
  /** Opens with search already open (the search icon on Records home). */
  initialSearch?: boolean;
  /** Changes when the Records tab is tapped again (Documents as the landing): All, no search, top. */
  resetKey?: number;
}) {
  const offline = useConnectivity().status === 'offline';
  const [records, setRecords] = useState<HealthRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState<string | null>(initialSearch ? '' : null);
  const [filter, setFilter] = useState<DocumentsFilter>(initialFilter);
  const [sort, setSort] = useState<'added' | undefined>(initialSort);
  useEffect(() => {
    if (!resetKey) return;
    setFilter('all');
    setSearch(null);
    setSort(undefined);
  }, [resetKey]);
  const seq = useRef(0);
  const pending = usePendingDelete(store);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setFailed(false);
    try {
      const list = await api.listRecords();
      if (mine === seq.current) setRecords(list);
    } catch {
      if (mine === seq.current) setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming back to the list (after a rename, say) and getting back online both refresh it.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) void load();
      focused.current = true;
    }, [load]),
  );
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void load();
    wasOffline.current = offline;
  }, [offline, load]);

  // A delete that failed brings the record back: ask again for the true list.
  useEffect(() => {
    if (pending.failed) void load();
  }, [pending.failed, load]);

  const visible = useMemo(() => (records ? records.filter((r) => !pending.hiddenIds.has(r.id)) : null), [records, pending.hiddenIds]);

  return (
    <DocumentsList
      records={visible}
      failed={failed}
      offline={offline}
      deleteFailed={pending.failed}
      onDismissDeleteFailed={() => store.dismissFailure()}
      onRetry={() => void load()}
      onBack={nav.back}
      sort={sort}
      scrollToTopKey={resetKey}
      onOpenRecord={(record) => nav.openRecord(record.id)}
      onContinue={nav.openReview ? (record) => nav.openReview?.(record.id) : undefined}
      filter={filter}
      onFilter={setFilter}
      onAdd={nav.addRecord}
      search={search}
      onOpenSearch={() => setSearch('')}
      onSearchChange={setSearch}
      onCloseSearch={() => setSearch(null)}
    />
  );
}

// ---- R-DOC-02 ---------------------------------------------------------------------------------

export function RecordDetailScreen({
  id,
  nav,
  api = healthRecordsApi,
  store = pendingDelete,
  onDeleted,
  vitalsApi,
}: {
  id: string;
  nav: Pick<RecordsNav, 'back'> & Partial<Pick<RecordsNav, 'openReview' | 'openReconcile'>>;
  api?: HealthRecordsApi;
  store?: PendingDeleteStore;
  /** After a delete is confirmed: the route leaves this screen; the Undo toast shows elsewhere. */
  onDeleted: () => void;
  /** The Add to Health Measurements call (T10). Tests pass a fake. */
  vitalsApi?: FromRecordApi;
}) {
  const [load, setLoad] = useState<DetailLoad>('loading');
  const [record, setRecord] = useState<HealthRecordDetail | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, ThumbState>>({});
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [unlockFailed, setUnlockFailed] = useState(false);
  const [vitals, setVitals] = useState<VitalItem[]>([]);
  const cache = useMemo(() => new PageUrlCache(api, id), [api, id]);
  const retried = useRef<Set<string>>(new Set());

  useEffect(() => () => cache.clear(), [cache]);

  const fetchRecord = useCallback(async () => {
    setLoad('loading');
    try {
      setRecord(await api.getRecord(id));
      setLoad('ready');
    } catch (e) {
      // Another person's record, a deleted one and a bad id all read the same (rule 4).
      setLoad(e instanceof ApiError && e.statusCode === 404 ? 'notFound' : 'failed');
    }
  }, [api, id]);
  useEffect(() => {
    void fetchRecord();
  }, [fetchRecord]);

  const loadThumb = useCallback(
    (pageId: string, force: boolean) => {
      setThumbs((m) => ({ ...m, [pageId]: { state: 'loading' } }));
      cache
        .get(pageId, force)
        .then((url) => setThumbs((m) => ({ ...m, [pageId]: { state: 'ready', uri: url.signedUrl } })))
        .catch(() => setThumbs((m) => ({ ...m, [pageId]: { state: 'failed' } })));
    },
    [cache],
  );
  const locked = !!record?.isRestricted && !unlocked;
  // R-DOC-02: the checked vitals of a saved consultation, for "Add to Health Measurements" (T10). Only read
  // once the record is open (a restricted record stays locked); nothing here is created without the person's Add.
  const isConsultation = record?.documentType === 'consultation' && record.saved && !record.isRestricted;
  useEffect(() => {
    if (!record || !isConsultation) {
      setVitals([]);
      return;
    }
    let live = true;
    api
      .getReading(record.id)
      .then((reading) => {
        if (live) setVitals(checkedVitals(reading, record));
      })
      .catch(() => {
        if (live) setVitals([]);
      });
    return () => {
      live = false;
    };
  }, [api, record, isConsultation]);
  const unlock = useCallback(() => {
    setUnlockFailed(false);
    void unlockWithDevice(t('record.unlockPrompt')).then((ok) => {
      if (ok) setUnlocked(true);
      else setUnlockFailed(true);
    });
  }, []);
  // A restricted record asks the device before anything of it shows (and no page link is fetched).
  const askedFor = useRef<string | null>(null);
  useEffect(() => {
    if (record?.isRestricted && !unlocked && askedFor.current !== record.id) {
      askedFor.current = record.id;
      unlock();
    }
  }, [record?.id, record?.isRestricted, unlocked, unlock]);
  const pageIds = record?.fileType === 'IMAGES' && !locked ? record.pages.map((p) => p.id).join(',') : '';
  useEffect(() => {
    if (pageIds) for (const pageId of pageIds.split(',')) loadThumb(pageId, false);
  }, [pageIds, loadThumb]);

  // A PDF opens in the in-app viewer, page by page through the render route (D17). It never leaves
  // the app and nothing is downloaded.
  const pdfRange = useMemo(() => (record?.fileType === 'PDF' ? pdfViewRange(record) : null), [record]);
  const pdfFile = record?.pages[0];
  const openPdf = () => {
    if (!pdfRange || !pdfFile) {
      setPdfFailed(true);
      return;
    }
    setPdfFailed(false);
    setViewerIndex(0);
  };

  const saveRename = () => {
    if (renaming) return;
    const check = checkTitle(renameValue);
    if (!check.ok) {
      setRenameError(check.message);
      return;
    }
    setRenaming(true);
    setRenameError(null);
    api
      .renameRecord(id, check.title)
      .then((updated) => {
        setRecord(updated);
        setRenameOpen(false);
      })
      .catch(() => setRenameError(t('record.renameFailed')))
      .finally(() => setRenaming(false));
  };

  return (
    <>
      <RecordDetail
        load={load}
        record={record}
        onBack={nav.back}
        onRetry={() => void fetchRecord()}
        thumbs={thumbs}
        onOpenPage={setViewerIndex}
        onRetryThumb={(pageId) => loadThumb(pageId, true)}
        onThumbError={(pageId) => {
          // The link may have run out: ask for a new one once, then show the retry tile.
          if (retried.current.has(pageId)) setThumbs((m) => ({ ...m, [pageId]: { state: 'failed' } }));
          else {
            retried.current.add(pageId);
            loadThumb(pageId, true);
          }
        }}
        onOpenPdf={openPdf}
        pdfFailed={pdfFailed}
        locked={locked}
        unlockFailed={unlockFailed}
        onUnlock={unlock}
        reminderSlot={record ? <RecordReminder recordId={id} serverAt={record.checkReminderAt} /> : undefined}
        vitalsSlot={vitals.length > 0 && !locked ? <RecordVitals vitals={vitals} api={vitalsApi} /> : undefined}
        onContinue={nav.openReview ? () => nav.openReview?.(id) : undefined}
        onReviewMedicines={nav.openReconcile ? () => nav.openReconcile?.(id) : undefined}
        menuOpen={menuOpen}
        onOpenMenu={() => setMenuOpen(true)}
        onCloseMenu={() => setMenuOpen(false)}
        onAskRename={() => {
          setMenuOpen(false);
          setRenameValue(record?.title ?? '');
          setRenameError(null);
          setRenameOpen(true);
        }}
        onAskDelete={() => {
          setMenuOpen(false);
          setDeleteOpen(true);
        }}
        renameOpen={renameOpen}
        renameValue={renameValue}
        renameError={renameError}
        renaming={renaming}
        onRenameChange={(v) => {
          setRenameValue(v);
          setRenameError(null);
        }}
        onSaveRename={saveRename}
        onCancelRename={() => setRenameOpen(false)}
        deleteOpen={deleteOpen}
        onCancelDelete={() => setDeleteOpen(false)}
        onConfirmDelete={() => {
          // Hidden at once; DELETE goes out only when the 5-second Undo window ends (D3).
          setDeleteOpen(false);
          store.start(id);
          onDeleted();
        }}
      />
      {record && record.fileType === 'IMAGES' && !locked ? (
        <RecordViewer visible={viewerIndex !== null} pages={record.pages} startIndex={viewerIndex ?? 0} cache={cache} onClose={() => setViewerIndex(null)} />
      ) : null}
      {record && record.fileType === 'PDF' && !locked && pdfRange && pdfFile ? (
        <RecordViewer
          visible={viewerIndex !== null}
          pages={record.pages}
          pdf={{ pageId: pdfFile.id, from: pdfRange.from, to: pdfRange.to }}
          startIndex={viewerIndex ?? 0}
          cache={cache}
          onClose={() => setViewerIndex(null)}
        />
      ) : null}
    </>
  );
}

/** "Record deleted · Undo" for 5 seconds after a delete confirms, on whatever screen is open. */
export function PendingDeleteToast({ store = pendingDelete }: { store?: PendingDeleteStore }) {
  const state = usePendingDelete(store);
  return (
    <UndoToast
      testID="records-deleted-toast"
      visible={state.pendingId !== null}
      message={t('record.deleted')}
      onUndo={() => store.undo()}
      onDismiss={() => store.flush()}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
