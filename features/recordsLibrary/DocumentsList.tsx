// R-DOC-01 Documents (Plan v2 Phase 4): the person's records grouped by document month, with
// "Date unknown" last, search by title and the "Not read yet" status on every row. A view: the
// container owns the data. Waits for reading (Phase 5): the All / Pending / Verified filter,
// type filters, Verify actions and restricted records.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { recordsSearchText } from '../family/familyModel';
import { t } from '../../design/strings';
import type { HealthRecord } from '../../services/records/health-records-service';
import { Icon } from '../../design/components/Foundations/Icon';
import { isPending } from '../reading/readingModel';
import { DocumentsFilterSheet } from './DocumentsFilterSheet';
import { NO_FACETS, addedGroup, applyFacets, dateFacetLabel, facetCount, filterByStatus, filterByTitle, groupRecords, hasFacets, providerChoices, recordTitle, typeShortName, type DocumentsFacets, type DocumentsFilter } from './recordsModel';
import { AddRecordPill, HeaderIcon, NoteCard, OfflineLine, RecordRow, RowSegment, ScreenHeader } from './RecordsParts';

export interface DocumentsListProps {
  /** null until the first load finishes. */
  records: HealthRecord[] | null;
  failed: boolean;
  offline: boolean;
  /** A delete that didn't go through: the record is back. */
  deleteFailed?: boolean;
  onDismissDeleteFailed?: () => void;
  onRetry: () => void;
  /** T3-25: older records are still on the server. */
  hasMore?: boolean;
  loadingMore?: boolean;
  /** The next page didn't load. */
  moreFailed?: boolean;
  onLoadMore?: () => void;
  /** Absent when Documents is the Records landing: there is nowhere to go back to. */
  onBack?: () => void;
  onOpenRecord: (record: HealthRecord) => void;
  /** Continue Verification / Verify Record on a row: opens the reading flow. */
  onContinue?: (record: HealthRecord) => void;
  onAdd: () => void;
  /** All, Pending Verification or Verified. Defaults to All. */
  filter?: DocumentsFilter;
  onFilter?: (filter: DocumentsFilter) => void;
  /** null when search is closed. */
  search: string | null;
  onOpenSearch: () => void;
  onSearchChange: (q: string) => void;
  onCloseSearch: () => void;
  /** The Filter Documents choices (R-DOC-01 §6). Kept by the container while the person stays in Records. */
  facets?: DocumentsFacets;
  onFacets?: (facets: DocumentsFacets) => void;
  /** Preview only: start with the Filter Documents sheet open. */
  openFilterSheet?: boolean;
  /** 'added': one list, newest added first ("See All Documents" on Records home). Default: by document month. */
  sort?: 'added';
  /** Changes when the Records tab is tapped again: back to the top. */
  scrollToTopKey?: number;
  /** E02: where the list was when the person left for a record; restored once the rows are drawn. */
  restoreScrollY?: number;
  onScrollY?: (y: number) => void;
}

type ListItem =
  | { key: string; group: string; title: string }
  | { key: string; record: HealthRecord; first: boolean; last: boolean };

export function DocumentsList(p: DocumentsListProps) {
  const { color: c } = useTheme();
  const { isManaged, current } = useCurrentProfile();
  const searching = p.search !== null;
  const q = p.search?.trim() ?? '';
  const filter = p.filter ?? 'all';
  const facets = p.facets ?? NO_FACETS;
  const [sheetOpen, setSheetOpen] = useState(p.openFilterSheet ?? false);
  const byStatus = p.records ? filterByStatus(p.records, filter) : null;
  const byFacets = byStatus ? applyFacets(byStatus, facets) : null;
  const shown = byFacets ? (searching ? filterByTitle(byFacets, q) : byFacets) : null;
  const asAdded = p.sort === 'added' || facets.sort === 'added';
  const groups = shown ? (asAdded ? addedGroup(shown) : groupRecords(shown)) : [];
  // The unique pending count, whatever the other filters are (R-DOC-01 §3.2, RX-VER-09).
  const pendingCount = p.records ? p.records.filter(isPending).length : 0;
  const filtering = hasFacets(facets);
  // Search and the filters run on the phone (GET /records takes neither), so they need every page first.
  // Until then nothing says "no match" and no count is shown.
  const incomplete = !!p.hasMore;
  const needAll = searching || filter !== 'all' || filtering || sheetOpen;
  const { onLoadMore, loadingMore, moreFailed } = p;
  useEffect(() => {
    if (needAll && incomplete && !loadingMore && !moreFailed) onLoadMore?.();
  }, [needAll, incomplete, loadingMore, moreFailed, onLoadMore, p.records]);
  const waiting = needAll && incomplete;

  const list = useRef<FlatList<ListItem>>(null);
  useEffect(() => {
    if (p.scrollToTopKey) list.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, [p.scrollToTopKey]);
  // E02: a virtualised list grows as it is drawn, so the old place is asked for until the content reaches it.
  const restoreY = useRef(p.scrollToTopKey ? 0 : (p.restoreScrollY ?? 0));
  const viewport = useRef(0);
  const offlineEmpty = p.offline && !p.records;

  // The states that stand in for the rows. null: the rows are drawn.
  const instead = offlineEmpty ? (
    <NoteCard testID="rdoc-offline-none" icon="cloud-offline-outline" title={t('documents.offlineNone')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rdoc-retry' }} />
  ) : p.failed && !p.records ? (
    <NoteCard testID="rdoc-failed" icon="warning-outline" title={t('documents.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rdoc-retry' }} />
  ) : !shown ? (
    <View style={styles.skeletons} testID="rdoc-loading">
      <Skeleton shape="block" height={72} />
      <Skeleton shape="block" height={72} />
      <Skeleton shape="block" height={72} />
    </View>
  ) : p.records && p.records.length === 0 && !incomplete ? (
    <EmptyState
      testID="rdoc-empty"
      icon="document-text-outline"
      title={t('documents.emptyTitle')}
      body={t('documents.emptyBody')}
      action={{ label: t('records.addHealthRecord'), onPress: p.onAdd }}
    />
  ) : waiting && shown.length === 0 ? null : !searching && filtering && shown.length === 0 ? (
    <NoteCard
      testID="rdoc-filter-empty"
      icon="funnel-outline"
      title={t('documents.filter.noMatch')}
      action={{ label: t('documents.filter.resetFilters'), onPress: () => p.onFacets?.({ ...NO_FACETS, sort: facets.sort }), testID: 'rdoc-filter-empty-reset' }}
    />
  ) : !searching && filter !== 'all' && shown.length === 0 ? (
    <EmptyState
      testID={filter === 'pending' ? 'rdoc-pending-empty' : 'rdoc-verified-empty'}
      icon="checkmark-circle-outline"
      title={filter === 'pending' ? t('documents.pendingEmptyTitle') : t('documents.verifiedEmptyTitle')}
      body={filter === 'pending' ? t('documents.pendingEmptyBody') : t('documents.verifiedEmptyBody')}
    />
  ) : searching && q && shown.length === 0 ? (
    <NoteCard
      testID="rdoc-search-empty"
      icon="search"
      title={t('documents.searchNoMatch', { q })}
      action={{ label: t('documents.clearSearch'), onPress: () => p.onSearchChange(''), testID: 'rdoc-clear-search' }}
    />
  ) : null;
  const items: ListItem[] =
    instead === null
      ? groups.flatMap((g) => [
          { key: `group-${g.key}`, group: g.key, title: g.title },
          ...g.records.map((record, i) => ({ key: record.id, record, first: i === 0, last: i === g.records.length - 1 })),
        ])
      : [];

  return (
    <View style={styles.fill} testID="rdoc">
      {searching ? (
        <View style={styles.searchBar}>
          <View style={styles.searchField}>
            <SearchField
              testID="rdoc-search-input"
              quiet
              hideClear
              label={t('documents.search')}
              placeholder={recordsSearchText('documents.searchPlaceholder', isManaged ? (current?.name ?? null) : null)}
              value={p.search ?? ''}
              onChangeText={p.onSearchChange}
              autoFocus
            />
          </View>
          <Pressable testID="rdoc-search-cancel" accessibilityRole="button" accessibilityLabel={t('documents.cancelSearch')} onPress={p.onCloseSearch} style={({ pressed }) => [styles.cancel, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('documents.cancelSearch')}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScreenHeader
          title={t('documents.title')}
          onBack={p.onBack}
          actions={
            p.records && p.records.length > 0 ? (
              <View style={styles.actions}>
                <HeaderIcon testID="rdoc-search" icon="search" label={t('documents.search')} onPress={p.onOpenSearch} />
                {p.onFacets ? (
                  <HeaderIcon
                    testID="rdoc-filter-open"
                    icon="funnel-outline"
                    label={filtering ? t('documents.filterIconActive', { count: facetCount(facets) }) : t('documents.filterIcon')}
                    onPress={() => setSheetOpen(true)}
                    badge={filtering ? facetCount(facets) : undefined}
                  />
                ) : null}
              </View>
            ) : undefined
          }
        />
      )}

      <FlatList<ListItem>
        ref={list}
        testID="rdoc-list"
        data={items}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={(e) => p.onScrollY?.(e.nativeEvent.contentOffset.y)}
        onLayout={(e) => {
          viewport.current = e.nativeEvent.layout.height;
        }}
        onScrollBeginDrag={() => {
          restoreY.current = 0;
        }}
        onContentSizeChange={(_, height) => {
          if (!restoreY.current || !p.records) return;
          list.current?.scrollToOffset?.({ offset: restoreY.current, animated: false });
          if (height - viewport.current >= restoreY.current) restoreY.current = 0;
        }}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (incomplete && !moreFailed) onLoadMore?.();
        }}
        ListHeaderComponent={
          <View style={styles.listHead}>
            {!searching && p.records && p.records.length > 0 && p.onFilter ? (
              <SegmentedControl
                testID="rdoc-filter"
                options={[
                  { value: 'all', label: t('documents.filterAll') },
                  { value: 'pending', label: t('documents.filterPending'), badge: pendingCount > 0 && !incomplete ? pendingCount : undefined },
                  { value: 'verified', label: t('documents.filterVerified') },
                ]}
                value={filter}
                onChange={p.onFilter}
              />
            ) : null}
            {p.offline && p.records ? <OfflineLine testID="rdoc-offline" text={t('documents.pendingMayBeOld')} /> : null}
            {!searching && filtering && p.onFacets ? (
              <View style={styles.activeRow} testID="rdoc-active-filters">
                {facets.types.map((type) => (
                  <ActiveChip key={type} testID={`rdoc-active-${type}`} label={typeShortName(type)} onRemove={() => p.onFacets?.({ ...facets, types: facets.types.filter((x) => x !== type) })} />
                ))}
                {facets.date !== 'any' ? <ActiveChip testID="rdoc-active-date" label={dateFacetLabel(facets.date)} onRemove={() => p.onFacets?.({ ...facets, date: 'any' })} /> : null}
                {facets.provider ? <ActiveChip testID="rdoc-active-provider" label={facets.provider} onRemove={() => p.onFacets?.({ ...facets, provider: null })} /> : null}
                <Pressable testID="rdoc-active-reset" accessibilityRole="button" accessibilityLabel={t('documents.filter.resetAll')} onPress={() => p.onFacets?.({ ...NO_FACETS, sort: facets.sort })} style={styles.resetLink}>
                  <Text variant="callout" style={{ color: c.text.link }}>
                    {t('documents.filter.resetAll')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {filter === 'pending' && shown && shown.length > 0 && !searching && !incomplete ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="rdoc-pending-note" accessibilityLiveRegion="polite">
                {shown.length === 1 ? t('documents.pendingNoteOne') : t('documents.pendingNote', { count: shown.length })}
              </Text>
            ) : null}

            {p.deleteFailed ? (
              <NoteCard
                testID="rdoc-delete-failed"
                icon="warning-outline"
                title={t('documents.deleteFailed')}
                action={p.onDismissDeleteFailed ? { label: t('common.close'), onPress: p.onDismissDeleteFailed, testID: 'rdoc-delete-failed-close' } : undefined}
              />
            ) : null}

            {searching && q && shown && !incomplete ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="rdoc-search-count" accessibilityLiveRegion="polite">
                {shown.length === 1 ? t('documents.resultsOne', { q }) : t('documents.results', { count: shown.length, q })}
              </Text>
            ) : null}

            {instead}
          </View>
        }
        ListFooterComponent={
          incomplete && moreFailed ? (
            <View style={styles.footer}>
              <NoteCard testID="rdoc-more-failed" icon="warning-outline" title={t('documents.moreFailed')} action={{ label: t('common.retry'), onPress: () => onLoadMore?.(), testID: 'rdoc-more-retry' }} />
            </View>
          ) : incomplete && (loadingMore || waiting) ? (
            <View style={[styles.footer, styles.loadingMore]} testID="rdoc-loading-more" accessibilityLiveRegion="polite">
              <ActivityIndicator color={c.text.link} />
              <Text variant="callout" style={{ color: c.text.secondary }}>
                {t('documents.loadingMore')}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) =>
          'record' in item ? (
            <RowSegment first={item.first} last={item.last}>
              <RecordRow record={item.record} onOpen={p.onOpenRecord} onContinue={p.onContinue} />
            </RowSegment>
          ) : (
            <View style={styles.groupTitle} testID={`rdoc-group-${item.group}`}>
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {item.title}
              </Text>
            </View>
          )
        }
      />

      {!searching && p.records && p.records.length > 0 ? <AddRecordPill onPress={p.onAdd} /> : null}
      {p.onFacets && p.records ? (
        <DocumentsFilterSheet
          visible={sheetOpen}
          facets={facets}
          providers={providerChoices(p.records)}
          countFor={(f) => (byStatus ? applyFacets(byStatus, f).length : 0)}
          onApply={(next) => {
            setSheetOpen(false);
            p.onFacets?.(next);
          }}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </View>
  );
}

function ActiveChip({ label, onRemove, testID }: { label: string; onRemove: () => void; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('documents.filter.remove', { name: label })}
      onPress={onRemove}
      hitSlop={6}
      style={[styles.activeChip, { backgroundColor: c.action.blueFill }]}
    >
      <Text variant="chip" style={{ color: c.text.inverse }}>
        {label}
      </Text>
      <Icon name="close" size="sm" color={c.text.inverse} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // recordsStyles.page without its gap: the rows of one group touch.
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: 180 },
  listHead: { gap: space.lg },
  groupTitle: { marginTop: space.lg, marginBottom: space.sm },
  footer: { marginTop: space.lg },
  loadingMore: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  activeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  activeChip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, minHeight: 32, borderRadius: 16 },
  resetLink: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.xs },
  skeletons: { gap: space.sm },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
  searchField: { flex: 1, minWidth: 0 },
  cancel: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  dim: { opacity: 0.7 },
});
