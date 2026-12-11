// R-DOC-01 Documents (Plan v2 Phase 4): the person's records grouped by document month, with
// "Date unknown" last, search by title and the "Not read yet" status on every row. A view: the
// container owns the data. Waits for reading (Phase 5): the All / Pending / Verified filter,
// type filters, Verify actions and restricted records.
import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecord } from '../../services/records/health-records-service';
import { addedGroup, filterByStatus, filterByTitle, groupRecords, type DocumentsFilter } from './recordsModel';
import { AddRecordPill, HeaderIcon, NoteCard, OfflineLine, RecordRow, RowsCard, ScreenHeader, recordsStyles } from './RecordsParts';

export interface DocumentsListProps {
  /** null until the first load finishes. */
  records: HealthRecord[] | null;
  failed: boolean;
  offline: boolean;
  /** A delete that didn't go through: the record is back. */
  deleteFailed?: boolean;
  onDismissDeleteFailed?: () => void;
  onRetry: () => void;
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
  /** 'added': one list, newest added first ("See All Documents" on Records home). Default: by document month. */
  sort?: 'added';
  /** Changes when the Records tab is tapped again: back to the top. */
  scrollToTopKey?: number;
}

export function DocumentsList(p: DocumentsListProps) {
  const { color: c } = useTheme();
  const searching = p.search !== null;
  const q = p.search?.trim() ?? '';
  const filter = p.filter ?? 'all';
  const byStatus = p.records ? filterByStatus(p.records, filter) : null;
  const shown = byStatus ? (searching ? filterByTitle(byStatus, q) : byStatus) : null;
  const groups = shown ? (p.sort === 'added' ? addedGroup(shown) : groupRecords(shown)) : [];
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    if (p.scrollToTopKey) scroll.current?.scrollTo?.({ y: 0, animated: true });
  }, [p.scrollToTopKey]);
  const offlineEmpty = p.offline && !p.records;

  return (
    <View style={styles.fill} testID="rdoc">
      {searching ? (
        <View style={styles.searchBar}>
          <View style={styles.searchField}>
            <SearchField
              testID="rdoc-search-input"
              label={t('documents.search')}
              placeholder={t('documents.searchPlaceholder')}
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
          actions={p.records && p.records.length > 0 ? <HeaderIcon testID="rdoc-search" icon="search" label={t('documents.search')} onPress={p.onOpenSearch} /> : undefined}
        />
      )}

      <ScrollView ref={scroll} contentContainerStyle={recordsStyles.page} keyboardShouldPersistTaps="handled">
        {!searching && p.records && p.records.length > 0 && p.onFilter ? (
          <SegmentedControl
            testID="rdoc-filter"
            options={[
              { value: 'all', label: t('documents.filterAll') },
              { value: 'pending', label: t('documents.filterPending') },
              { value: 'verified', label: t('documents.filterVerified') },
            ]}
            value={filter}
            onChange={p.onFilter}
          />
        ) : null}
        {p.offline && p.records ? <OfflineLine testID="rdoc-offline" text={filter === 'pending' ? t('documents.pendingMayBeOld') : t('documents.offlineSaved')} /> : null}
        {filter === 'pending' && shown && shown.length > 0 && !searching ? (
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

        {searching && q && shown ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="rdoc-search-count" accessibilityLiveRegion="polite">
            {shown.length === 1 ? t('documents.resultsOne', { q }) : t('documents.results', { count: shown.length, q })}
          </Text>
        ) : null}

        {offlineEmpty ? (
          <NoteCard testID="rdoc-offline-none" icon="cloud-offline-outline" title={t('documents.offlineNone')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rdoc-retry' }} />
        ) : p.failed && !p.records ? (
          <NoteCard testID="rdoc-failed" icon="warning-outline" title={t('documents.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rdoc-retry' }} />
        ) : !shown ? (
          <View style={styles.skeletons} testID="rdoc-loading">
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
          </View>
        ) : p.records && p.records.length === 0 ? (
          <EmptyState
            testID="rdoc-empty"
            icon="document-text-outline"
            title={t('documents.emptyTitle')}
            body={t('documents.emptyBody')}
            action={{ label: t('records.addHealthRecord'), onPress: p.onAdd }}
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
        ) : (
          groups.map((g) => (
            <View key={g.key} style={recordsStyles.section} testID={`rdoc-group-${g.key}`}>
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {g.title}
              </Text>
              <RowsCard>
                {g.records.map((record) => (
                  <RecordRow key={record.id} record={record} onOpen={p.onOpenRecord} onContinue={p.onContinue} />
                ))}
              </RowsCard>
            </View>
          ))
        )}
      </ScrollView>

      {!searching && p.records && p.records.length > 0 ? <AddRecordPill onPress={p.onAdd} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  skeletons: { gap: space.sm },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
  searchField: { flex: 1, minWidth: 0 },
  cancel: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  dim: { opacity: 0.7 },
});
