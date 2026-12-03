// Data for the Records library views (Phase 8, draft API in backend issue #15, behind the dev
// switch). Each container loads, keeps the view's state and hands navigation to its route.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { useConnectivity } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';
import { recordsApi, type RecordsApi } from '../../services/records/records-service';
import type { DocumentCategory, DocumentRow, DocumentSort, PrimaryFilter, RecordDetail as Detail, RecordsSummary } from '../../services/records/records-types';
import { RecordsHome } from './RecordsHome';
import { DocumentsList } from './DocumentsList';
import { RecordDetail, type DetailLoad } from './RecordDetail';

export function RecordsFrame({ children, edges = ['top'] }: { children: React.ReactNode; edges?: ('top' | 'bottom')[] }) {
  const { color: c } = useTheme();
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: c.bg.screen }]}>
      {children}
    </SafeAreaView>
  );
}

function useOffline(): boolean {
  return useConnectivity().status === 'offline';
}

export interface RecordsNav {
  openDocuments: (opts?: { filter?: PrimaryFilter; sort?: DocumentSort; search?: boolean }) => void;
  openRecord: (id: string) => void;
  addRecord: () => void;
  back: () => void;
}

// ---- R-00 -------------------------------------------------------------------------------------

export function RecordsHomeScreen({ nav, api = recordsApi }: { nav: RecordsNav; api?: RecordsApi }) {
  const offline = useOffline();
  const [summary, setSummary] = useState<RecordsSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setSummary(await api.summary());
    } catch {
      setFailed(true);
    }
  }, [api]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <RecordsHome
      summary={summary}
      failed={failed && !summary}
      offline={offline}
      onRetry={() => void load()}
      onOpenDocuments={() => nav.openDocuments({ filter: 'all' })}
      onSeeAll={() => nav.openDocuments({ filter: 'all', sort: 'addedAt' })}
      onOpenRecord={(row) => nav.openRecord(row.id)}
      onSearch={() => nav.openDocuments({ filter: 'all', search: true })}
      onAdd={nav.addRecord}
    />
  );
}

// ---- R-DOC-01 ---------------------------------------------------------------------------------

export function DocumentsScreen({
  nav,
  api = recordsApi,
  initialFilter = 'all',
  initialSort = 'documentDate',
  initialSearch = false,
  searchDelayMs = 300,
}: {
  nav: RecordsNav;
  api?: RecordsApi;
  initialFilter?: PrimaryFilter;
  initialSort?: DocumentSort;
  initialSearch?: boolean;
  searchDelayMs?: number;
}) {
  const offline = useOffline();
  const [filter, setFilter] = useState<PrimaryFilter>(initialFilter);
  const [types, setTypes] = useState<DocumentCategory[]>([]);
  const [sort, setSort] = useState<DocumentSort>(initialSort);
  const [search, setSearch] = useState<string | null>(initialSearch ? '' : null);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<DocumentRow[] | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTypes, setSheetTypes] = useState<DocumentCategory[]>([]);
  const [sheetSort, setSheetSort] = useState<DocumentSort>(initialSort);
  const seq = useRef(0);

  // Search waits for typing to stop.
  useEffect(() => {
    const id = setTimeout(() => setQuery(search?.trim() ?? ''), searchDelayMs);
    return () => clearTimeout(id);
  }, [search, searchDelayMs]);

  const searching = search !== null;
  const load = useCallback(async () => {
    const mine = ++seq.current;
    setFailed(false);
    setRows(null);
    try {
      // Search covers All whatever the filter (R-DOC-01 §7); with no text yet, nothing is listed.
      if (searching && !query) {
        if (mine === seq.current) setRows([]);
        return;
      }
      const list = await api.documents(searching ? { filter: 'all', types: [], sort, q: query } : { filter, types, sort });
      if (mine !== seq.current) return;
      setRows(list.items);
      setPendingCount(list.pendingCount);
    } catch {
      if (mine === seq.current) setFailed(true);
    }
  }, [api, filter, types, sort, searching, query]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <DocumentsList
      filter={filter}
      onFilterChange={setFilter}
      pendingCount={pendingCount}
      types={types}
      sort={sort}
      rows={rows}
      failed={failed}
      offline={offline}
      onRetry={() => void load()}
      onBack={nav.back}
      onOpenRecord={(row) => nav.openRecord(row.id)}
      onAdd={nav.addRecord}
      onRemoveType={(type) => setTypes((list) => list.filter((x) => x !== type))}
      // Reset clears the secondary filters only; the primary filter stays (VER-AC-10.3).
      onResetFilters={() => setTypes([])}
      search={search}
      onOpenSearch={() => setSearch('')}
      onSearchChange={setSearch}
      onCloseSearch={() => {
        setSearch(null);
        setQuery('');
      }}
      sheetOpen={sheetOpen}
      onOpenSheet={() => {
        setSheetTypes(types);
        setSheetSort(sort);
        setSheetOpen(true);
      }}
      onCloseSheet={() => setSheetOpen(false)}
      sheetTypes={sheetTypes}
      sheetSort={sheetSort}
      onSheetTypes={setSheetTypes}
      onSheetSort={setSheetSort}
      onApplySheet={() => {
        setTypes(sheetTypes);
        setSort(sheetSort);
        setSheetOpen(false);
      }}
      onResetSheet={() => {
        setSheetTypes([]);
        setSheetSort('documentDate');
      }}
    />
  );
}

// ---- R-DOC-02 ---------------------------------------------------------------------------------

export function RecordDetailScreen({
  id,
  nav,
  api = recordsApi,
  openUrl,
  onDeleted,
}: {
  id: string;
  nav: RecordsNav;
  api?: RecordsApi;
  /** Opens the original's short-lived link (Linking.openURL in the app). */
  openUrl: (url: string) => Promise<void>;
  /** After a delete: back to the list with the Undo toast (the route owns it). */
  onDeleted: (id: string) => void;
}) {
  const [load, setLoad] = useState<DetailLoad>('loading');
  const [record, setRecord] = useState<Detail | null>(null);
  const [originalFailed, setOriginalFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const fetch = useCallback(async () => {
    setLoad('loading');
    try {
      setRecord(await api.record(id));
      setLoad('ready');
    } catch (e) {
      // Another person's id and a deleted one read the same (rule 4).
      setLoad(e instanceof ApiError && e.statusCode === 404 ? 'notFound' : 'failed');
    }
  }, [api, id]);
  useEffect(() => {
    void fetch();
  }, [fetch]);

  return (
    <RecordDetail
      load={load}
      record={record}
      onBack={nav.back}
      onRetry={() => void fetch()}
      onViewOriginal={(page) => {
        setOriginalFailed(false);
        api
          .originalUrl(id, page)
          .then(openUrl)
          .catch(() => setOriginalFailed(true));
      }}
      originalFailed={originalFailed}
      onOpenLinked={(row) => nav.openRecord(row.id)}
      menuOpen={menuOpen}
      onOpenMenu={() => setMenuOpen(true)}
      onCloseMenu={() => setMenuOpen(false)}
      deleteOpen={deleteOpen}
      onAskDelete={() => {
        setMenuOpen(false);
        setDeleteFailed(false);
        setDeleteOpen(true);
      }}
      onCancelDelete={() => setDeleteOpen(false)}
      onConfirmDelete={() => {
        if (deleting) return;
        setDeleting(true);
        setDeleteFailed(false);
        api
          .deleteRecord(id)
          .then(() => {
            setDeleteOpen(false);
            onDeleted(id);
          })
          .catch(() => setDeleteFailed(true))
          .finally(() => setDeleting(false));
      }}
      deleting={deleting}
      deleteFailed={deleteFailed}
    />
  );
}

/** "Record deleted · Undo" for 5 seconds after a delete (R-DOC-02 §8). Undo restores it. */
export function DeletedToast({ id, onClear, api = recordsApi, onRestored }: { id: string | null; onClear: () => void; api?: RecordsApi; onRestored?: () => void }) {
  useEffect(() => {
    if (!id) return undefined;
    const timer = setTimeout(onClear, 5000);
    return () => clearTimeout(timer);
  }, [id, onClear]);
  return (
    <View pointerEvents="box-none" style={styles.toast}>
      <UndoToast
        testID="records-deleted-toast"
        visible={Boolean(id)}
        message={t('rec02.deleted')}
        onUndo={() => {
          if (!id) return;
          void api
            .restoreRecord(id)
            .then(() => onRestored?.())
            .catch(() => {});
          onClear();
        }}
        onDismiss={onClear}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toast: { position: 'absolute', left: 0, right: 0, bottom: 100 },
});
