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
import { healthRecordsApi, type HealthRecord, type HealthRecordDetail, type HealthRecordPage, type HealthRecordsApi } from '../../services/records/health-records-service';
import { DocumentsList } from './DocumentsList';
import { useFinishReminder } from '../notifications/FinishReminder';
import { KeepRestrictedSheet, ReadAgainDialog } from '../reading/ReadingSheets';
import { errorText } from '../reading/ReadingFlow';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { RECONCILE_TYPES } from '../reconcile/entryModel';
import { reconcileApi, type ReconcileApi } from '../../services/reconcile/reconcile-service';
import { deviceOriginalDeps, runOriginal, type OriginalDeps } from '../../services/records/original-file';
import type { DocumentType, Reading } from '../../services/records/reading-types';
import { trackingMap, trackingNotes, type Tracking, type TrackingNote } from './recordDetailModel';
import { RecordDetail, type DetailLoad, type ThumbState } from './RecordDetail';
import { RecordViewer } from './RecordViewer';
import { PageUrlCache } from './pageUrls';
import { pendingDelete, type PendingDeleteStore } from './pendingDelete';
import { NO_FACETS, checkTitle, recordTitle, documentsView, linkedRows, type LinkedRow, type DocumentsFacets, type DocumentsFilter } from './recordsModel';
import { pdfViewRange } from './viewerMath';
import { RecordVitals, checkedVitals, type VitalItem } from './RecordVitals';
import type { FromRecordApi } from '../../services/measurements/lab-service';

export function RecordsFrame({ children, edges = ['top'] }: { children: React.ReactNode; edges?: ('top' | 'bottom')[] }) {
  return (
    <SafeAreaView edges={edges} style={styles.fill}>
      {children}
    </SafeAreaView>
  );
}

export interface RecordsNav {
  /** Documents, All. `sort: 'added'` is See All under Recently added; `search` opens the search at once. */
  openDocuments: (opts?: { sort?: 'added'; search?: boolean }) => void;
  openRecord: (id: string) => void;
  /** The reading flow: Continue Verification, or finishing a record left half-checked. */
  openReview: (id: string, opts?: { manual?: boolean }) => void;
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

/** The next page after the ones held. A record already held (added or moved between reads) is not listed twice. */
function appendRecords(held: HealthRecord[], page: HealthRecord[]): HealthRecord[] {
  const seen = new Set(held.map((r) => r.id));
  return [...held, ...page.filter((r) => !seen.has(r.id))];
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
  api?: Pick<HealthRecordsApi, 'listRecordsPage'>;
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
  // E02: a filter named by the route (Today's Records to Review) wins; otherwise the one kept from the last visit.
  const [filter, setFilterState] = useState<DocumentsFilter>(initialFilter !== 'all' ? initialFilter : documentsView.get().filter);
  const setFilter = (next: DocumentsFilter) => {
    documentsView.set({ filter: next });
    setFilterState(next);
  };
  const [sort, setSort] = useState<'added' | undefined>(initialSort);
  // Filter Documents: kept while the person stays in Records, gone when the app closes (R01-OD-2).
  const [facets, setFacetsState] = useState<DocumentsFacets>(documentsView.get().facets);
  const setFacets = (next: DocumentsFacets) => {
    documentsView.set({ facets: next });
    setFacetsState(next);
  };
  useEffect(() => {
    if (!resetKey) return;
    documentsView.reset();
    setFilterState('all');
    setSearch(null);
    setSort(undefined);
    setFacetsState(NO_FACETS);
  }, [resetKey]);
  const seq = useRef(0);
  const pending = usePendingDelete(store);
  // T3-25: the list comes a page at a time. `cursor` is what is still to fetch; `shownCount` is how far the person has got.
  const [cursor, setCursorState] = useState<string | null>(null);
  const cursorRef = useRef<string | null>(null);
  const shownCount = useRef(0);
  const loading = useRef(false);
  const loadingMoreRef = useRef(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  const commit = useCallback((list: HealthRecord[], next: string | null) => {
    shownCount.current = list.length;
    cursorRef.current = next;
    setRecords(list);
    setCursorState(next);
  }, []);

  // A refresh reads again as many pages as were on screen, so the person's place is still there.
  const load = useCallback(async () => {
    const mine = ++seq.current;
    loading.current = true;
    setFailed(false);
    setMoreFailed(false);
    try {
      let list: HealthRecord[] = [];
      let next: string | null = null;
      do {
        const page: HealthRecordPage = await api.listRecordsPage({ cursor: next });
        if (mine !== seq.current) return;
        list = appendRecords(list, page.records);
        next = page.nextCursor;
      } while (next && list.length < shownCount.current);
      commit(list, next);
    } catch {
      if (mine === seq.current) setFailed(true);
    } finally {
      if (mine === seq.current) loading.current = false;
    }
  }, [api, commit]);

  const held = useRef<HealthRecord[]>([]);
  held.current = records ?? [];
  const loadMore = useCallback(async () => {
    const from = cursorRef.current;
    if (!from || loading.current || loadingMoreRef.current) return;
    const mine = seq.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await api.listRecordsPage({ cursor: from });
      // A refresh that started meanwhile replaces the whole list: this page belongs to the old one.
      if (mine === seq.current) commit(appendRecords(held.current, page.records), page.nextCursor);
    } catch {
      if (mine === seq.current) setMoreFailed(true);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [api, commit]);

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
      hasMore={cursor !== null}
      loadingMore={loadingMore}
      moreFailed={moreFailed}
      onLoadMore={() => void loadMore()}
      failed={failed}
      offline={offline}
      deleteFailed={pending.failed}
      onDismissDeleteFailed={() => store.dismissFailure()}
      onRetry={() => void load()}
      onBack={nav.back}
      sort={sort}
      scrollToTopKey={resetKey}
      restoreScrollY={documentsView.get().scrollY}
      onScrollY={(y) => documentsView.set({ scrollY: y })}
      onOpenRecord={(record) => nav.openRecord(record.id)}
      onContinue={nav.openReview ? (record) => nav.openReview?.(record.id) : undefined}
      filter={filter}
      onFilter={setFilter}
      facets={facets}
      onFacets={setFacets}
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
  reconcile = reconcileApi,
  originalDeps = deviceOriginalDeps,
}: {
  id: string;
  nav: Pick<RecordsNav, 'back'> & Partial<Pick<RecordsNav, 'openReview' | 'openReconcile' | 'openRecord'>>;
  api?: HealthRecordsApi;
  /** S-RX-04's answer, for each medicine's tracking word. Tests pass a fake. */
  reconcile?: Pick<ReconcileApi, 'get'>;
  /** The phone's file and share pieces for Share Original and Save to Files. Tests pass fakes. */
  originalDeps?: OriginalDeps;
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
  const [reading, setReading] = useState<Reading | null>(null);
  const [tracking, setTracking] = useState<Record<string, Tracking> | null>(null);
  const [notes, setNotes] = useState<Record<string, TrackingNote> | null>(null);
  const [linked, setLinked] = useState<LinkedRow[]>([]);
  const [typePickOpen, setTypePickOpen] = useState(false);
  const [typeConfirm, setTypeConfirm] = useState<DocumentType | null>(null);
  const [keepAsk, setKeepAsk] = useState<DocumentType | null>(null);
  const [removeRestriction, setRemoveRestriction] = useState(false);
  const [typeBusy, setTypeBusy] = useState(false);
  const [typeError, setTypeError] = useState(false);
  const [originalMode, setOriginalMode] = useState<'share' | 'save' | null>(null);
  const [originalBusy, setOriginalBusy] = useState(false);
  const [originalError, setOriginalError] = useState<string | null>(null);
  const offline = useConnectivity().status === 'offline';
  const reminder = useFinishReminder({ recordId: id, serverAt: record?.checkReminderAt });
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
  // The saved reading tells What you checked, the medicines and History. Only for a saved record that is open
  // (a restricted record stays locked until the device confirms; nothing is read before).
  // A failed reading is also asked for on an unsaved record: only the reading says whether it failed or was never read.
  const canRead = !!record && ((record.saved && record.typeConfirmed) || record.readingStatus === 'failed') && !locked;
  const readingKey = record ? `${record.id}|${record.updatedAt}|${record.documentType ?? ''}` : '';
  useEffect(() => {
    if (!record || !canRead) {
      setReading(null);
      setTracking(null);
      setNotes(null);
      return;
    }
    let live = true;
    api
      .getReading(record.id)
      .then(async (rd) => {
        if (!live) return;
        setReading(rd);
        if (rd && rd.readingStatus === 'read' && record.documentType && RECONCILE_TYPES.includes(record.documentType) && !record.isRestricted) {
          try {
            const rec = await reconcile.get(record.id);
            if (live) {
              setTracking(trackingMap(rd, rec));
              setNotes(trackingNotes(rd, rec));
            }
          } catch {
            if (live) {
              setTracking(null);
              setNotes(null);
            }
          }
        } else if (live) {
          setTracking(null);
          setNotes(null);
        }
      })
      .catch(() => {
        if (live) {
          setReading(null);
          setTracking(null);
          setNotes(null);
        }
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, reconcile, readingKey, canRead]);
  // R-DOC-02 Linked records: the person's own saved records tied to this one. Any failure (a 404 included) hides the
  // section; it never shows an error page. A restricted record shows no links until it is unlocked.
  useEffect(() => {
    if (!record || !record.saved || locked) {
      setLinked([]);
      return;
    }
    let live = true;
    api
      .getRecordLinks(record.id)
      .then((links) => live && setLinked(linkedRows(links)))
      .catch(() => live && setLinked([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, record?.id, record?.saved, record?.updatedAt, locked]);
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
  // A restricted record shows no thumbnails until the person taps View Original (R-DOC-02 §9).
  const pageIds = record?.fileType === 'IMAGES' && !locked && !record.isRestricted ? record.pages.map((p) => p.id).join(',') : '';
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

  // Change Type (R-DOC-02 §5): pick, confirm, then the new type's 3C on the same original. Nothing is re-uploaded.
  const pickType = (next: DocumentType) => {
    setTypePickOpen(false);
    if (!record || next === record.documentType) return;
    setTypeError(false);
    if (record.isRestricted && record.documentType === 'genetic_report' && next !== 'genetic_report') {
      setKeepAsk(next);
      return;
    }
    setRemoveRestriction(false);
    setTypeConfirm(next);
  };
  const confirmType = () => {
    if (!typeConfirm || typeBusy) return;
    setTypeBusy(true);
    setTypeError(false);
    api
      .confirmType(id, typeConfirm, removeRestriction ? { removeRestriction: true } : undefined)
      .then(() => {
        setTypeConfirm(null);
        // Fresh record and reading, then the new type's check screen.
        void fetchRecord();
        nav.openReview?.(id);
      })
      .catch(() => setTypeError(true))
      .finally(() => setTypeBusy(false));
  };

  const canWrite = useCanWrite();
  const [readBusy, setReadBusy] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [readAsk, setReadAsk] = useState(false);
  // "Read this document": only a tap asks for a reading; the review screen then shows it.
  const readDocument = (discard = false) => {
    if (readBusy) return;
    setReadBusy(true);
    setReadError(null);
    setReadAsk(false);
    api
      .readAgain(id, discard ? { discardChecked: true } : undefined)
      .then(() => {
        void fetchRecord();
        nav.openReview?.(id);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.code === 'READING_HAS_CHECKED_ITEMS') setReadAsk(true);
        else setReadError(errorText(e));
      })
      .finally(() => setReadBusy(false));
  };

  const confirmOriginal = () => {
    if (!record || !originalMode || originalBusy) return;
    setOriginalBusy(true);
    setOriginalError(null);
    void runOriginal(originalMode, record, api, originalDeps)
      .then((result) => {
        if (result === 'done' || result === 'cancelled') setOriginalMode(null);
        else setOriginalError(t(result === 'unavailable' ? 'rec02.share.unavailable' : result === 'preparing' ? 'rec02.share.preparing' : 'rec02.share.failed'));
      })
      .finally(() => setOriginalBusy(false));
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
        reminder={record ? reminder : undefined}
        reading={reading}
        tracking={tracking}
        trackingNotes={notes}
        linked={linked}
        onOpenLinked={nav.openRecord}
        offline={offline}
        onOpenEarlierCopy={record?.previousVersionId && nav.openRecord ? () => nav.openRecord?.(record.previousVersionId!) : undefined}
        onViewOriginal={() => (record?.fileType === 'PDF' ? openPdf() : setViewerIndex(0))}
        typePickOpen={typePickOpen}
        onAskChangeType={() => {
          setMenuOpen(false);
          setTypePickOpen(true);
        }}
        onCloseTypePick={() => setTypePickOpen(false)}
        onPickType={pickType}
        typeConfirm={typeConfirm}
        typeBusy={typeBusy}
        typeError={typeError}
        onConfirmType={confirmType}
        onCancelType={() => setTypeConfirm(null)}
        originalMode={originalMode}
        originalBusy={originalBusy}
        originalError={originalError}
        onAskShare={() => {
          setMenuOpen(false);
          setOriginalError(null);
          setOriginalMode('share');
        }}
        onAskSave={() => {
          setMenuOpen(false);
          setOriginalError(null);
          setOriginalMode('save');
        }}
        onConfirmOriginal={confirmOriginal}
        onCancelOriginal={() => setOriginalMode(null)}
        vitalsSlot={vitals.length > 0 && !locked ? <RecordVitals vitals={vitals} api={vitalsApi} /> : undefined}
        onContinue={nav.openReview ? () => nav.openReview?.(id) : undefined}
        onRead={canWrite && nav.openReview ? () => readDocument() : undefined}
        onAddDetails={canWrite && nav.openReview ? () => nav.openReview?.(id, { manual: true }) : undefined}
        readBusy={readBusy}
        readError={readError}
        onReviewMedicines={nav.openReconcile ? () => nav.openReconcile?.(id) : undefined}
        menuOpen={menuOpen}
        onOpenMenu={() => setMenuOpen(true)}
        onCloseMenu={() => setMenuOpen(false)}
        onAskRename={() => {
          setMenuOpen(false);
          setRenameValue(record ? recordTitle(record) : '');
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
      <ReadAgainDialog notRead visible={readAsk} onConfirm={() => readDocument(true)} onCancel={() => setReadAsk(false)} />
      <KeepRestrictedSheet
        visible={keepAsk !== null}
        onKeep={() => {
          const next = keepAsk;
          setKeepAsk(null);
          setRemoveRestriction(false);
          if (next) setTypeConfirm(next);
        }}
        onRemove={() => {
          const next = keepAsk;
          setKeepAsk(null);
          setRemoveRestriction(true);
          if (next) setTypeConfirm(next);
        }}
        onCancel={() => setKeepAsk(null)}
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
