// R-DOC-01 Documents list (LOCKED 2026-11-24, designes/design/specs/R-DOC-01-documents-list.md).
// A view: the container owns the query. Read-only: nothing here creates or changes a record.
//
// Built: primary filter (All / Pending Verification n / Verified), active type chips with Reset,
// the pending context line, month groups by document date with "Date unknown" last, rows with
// status words, empty and no-match states, offline and stale-count notes, search over All, the
// filter sheet (Type, Sort) and the floating Add pill.
// Waiting on the backend facets: Date, Doctor or provider and Condition in the sheet (§6.2–6.4).
// Waiting on S-RX-03 (Phase 9): the Verify / Continue pills on pending rows.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { PrimaryButton } from '../../design/components/Glass';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentRow,
  type DocumentSort,
  type PrimaryFilter,
} from '../../services/records/records-types';
import { categoryName, groupRows } from './recordsModel';
import { AddRecordPill, DocumentRowView, HeaderIcon, NoteCard, OfflineLine, RowsCard, ScreenHeader, recordsStyles } from './RecordsParts';

export interface DocumentsListProps {
  filter: PrimaryFilter;
  onFilterChange: (filter: PrimaryFilter) => void;
  pendingCount: number | null;
  types: DocumentCategory[];
  sort: DocumentSort;
  /** null while loading. */
  rows: DocumentRow[] | null;
  failed: boolean;
  offline: boolean;
  onRetry: () => void;
  onBack: () => void;
  onOpenRecord: (row: DocumentRow) => void;
  onAdd: () => void;
  onRemoveType: (type: DocumentCategory) => void;
  onResetFilters: () => void;
  /** null when search is closed. */
  search: string | null;
  onOpenSearch: () => void;
  onSearchChange: (q: string) => void;
  onCloseSearch: () => void;
  sheetOpen: boolean;
  onOpenSheet: () => void;
  onCloseSheet: () => void;
  /** Applies the sheet's choices (draft held by the container). */
  sheetTypes: DocumentCategory[];
  sheetSort: DocumentSort;
  onSheetTypes: (types: DocumentCategory[]) => void;
  onSheetSort: (sort: DocumentSort) => void;
  onApplySheet: () => void;
  onResetSheet: () => void;
}

export function DocumentsList(p: DocumentsListProps) {
  const { color: c } = useTheme();
  const searching = p.search !== null;
  const q = p.search?.trim() ?? '';
  const filtered = p.types.length > 0;
  const groups = p.rows ? groupRows(p.rows, p.sort) : [];
  const pendingLabel =
    p.pendingCount === null
      ? t('rdoc.filterPending')
      : p.offline
        ? t('rdoc.staleCount', { count: p.pendingCount })
        : t('rdoc.filterPendingCount', { count: p.pendingCount });

  return (
    <View style={styles.fill} testID="rdoc">
      {searching ? (
        <View style={styles.searchBar}>
          <TextInput
            testID="rdoc-search-input"
            autoFocus
            value={p.search ?? ''}
            onChangeText={p.onSearchChange}
            placeholder={t('rdoc.searchPlaceholder')}
            accessibilityLabel={t('rdoc.searchPlaceholder')}
            placeholderTextColor={c.text.tertiary}
            returnKeyType="search"
            style={[styles.searchInput, { color: c.text.primary, backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
          />
          <HeaderIcon testID="rdoc-search-close" icon="close" label={t('rdoc.closeSearch')} onPress={p.onCloseSearch} />
        </View>
      ) : (
        <ScreenHeader
          title={t('rdoc.title')}
          onBack={p.onBack}
          actions={
            <>
              <HeaderIcon testID="rdoc-search" icon="search" label={t('r00.search')} onPress={p.onOpenSearch} />
              <HeaderIcon
                testID="rdoc-filter"
                icon="funnel-outline"
                label={filtered ? t('rdoc.filtersActive', { count: p.types.length }) : t('rdoc.filters')}
                badge={filtered ? p.types.length : undefined}
                onPress={p.onOpenSheet}
              />
            </>
          }
        />
      )}

      <ScrollView contentContainerStyle={recordsStyles.page} keyboardShouldPersistTaps="handled">
        {/* Search covers All, whatever the filter (§7), so the filter steps aside while searching. */}
        {!searching ? (
          <View style={styles.wrapControl}>
            <WrapSegments<PrimaryFilter>
              testID="rdoc-filter-primary"
              idPrefix="rdoc-filter"
              value={p.filter}
              onChange={p.onFilterChange}
              options={[
                { value: 'all', label: t('rdoc.filterAll') },
                { value: 'pending', label: pendingLabel },
                { value: 'verified', label: t('rdoc.filterVerified') },
              ]}
            />
          </View>
        ) : null}

        {filtered && !searching ? (
          <View style={styles.chips} testID="rdoc-active">
            {p.types.map((type) => (
              <Pressable
                key={type}
                testID={`rdoc-active-${type}`}
                accessibilityRole="button"
                accessibilityLabel={t('rdoc.removeFilter', { name: categoryName(type) })}
                onPress={() => p.onRemoveType(type)}
                style={({ pressed }) => [styles.activeChip, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}
              >
                <Text variant="chip" style={{ color: c.text.link }}>
                  {categoryName(type)}
                </Text>
                <Icon name="close" size="sm" color={c.text.link} />
              </Pressable>
            ))}
            <Pressable testID="rdoc-reset" accessibilityRole="button" onPress={p.onResetFilters} style={({ pressed }) => [styles.reset, pressed && styles.dim]}>
              <Text variant="bodyStrong" style={{ color: c.text.link }}>
                {t('rdoc.reset')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {p.offline ? <OfflineLine testID="rdoc-offline" text={t('records.offline')} /> : null}

        {p.filter === 'pending' && !searching && p.pendingCount ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="rdoc-pending-context">
            {p.pendingCount === 1 ? t('rdoc.pendingContextOne') : t('rdoc.pendingContext', { count: p.pendingCount })}
          </Text>
        ) : null}

        {p.failed ? (
          <NoteCard testID="rdoc-failed" icon="warning-outline" title={t('rdoc.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rdoc-retry' }} />
        ) : !p.rows ? (
          <View style={styles.skeletons} testID="rdoc-loading">
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
          </View>
        ) : groups.length === 0 ? (
          <Empty {...p} searching={searching} q={q} filtered={filtered} />
        ) : (
          groups.map((g) => (
            <View key={g.key} style={recordsStyles.section} testID={`rdoc-group-${g.key}`}>
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {g.title}
              </Text>
              <RowsCard>
                {g.rows.map((row) => (
                  <DocumentRowView key={row.id} row={row} onOpen={p.onOpenRecord} />
                ))}
              </RowsCard>
            </View>
          ))
        )}
      </ScrollView>

      {!searching && p.rows && !(p.filter === 'all' && !filtered && p.rows.length === 0) ? <AddRecordPill onPress={p.onAdd} /> : null}

      <FilterSheet {...p} />
    </View>
  );
}

/**
 * A segmented choice whose segments size to their labels and move to a second line when they
 * don't fit: the approved names stay whole at 360 and at the largest text size, never cut with "…".
 */
function WrapSegments<T extends string>({
  value,
  onChange,
  options,
  testID,
  idPrefix,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  testID: string;
  idPrefix: string;
}) {
  const { color: c, shadow } = useTheme();
  return (
    <View testID={testID} accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: c.bg.divider }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`${idPrefix}-${o.value}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && [{ backgroundColor: c.bg.surface }, shadow.card]]}
          >
            <Text variant="callout" tabular style={[styles.segmentText, { color: on ? c.text.primary : c.text.secondary, fontWeight: on ? '600' : '400' }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Empty(p: DocumentsListProps & { searching: boolean; q: string; filtered: boolean }) {
  if (p.searching) {
    if (!p.q) return null;
    return (
      <NoteCard
        testID="rdoc-search-empty"
        icon="search"
        title={t('rdoc.searchNoMatch', { q: p.q })}
        action={{ label: t('rdoc.clearSearch'), onPress: () => p.onSearchChange(''), testID: 'rdoc-clear-search' }}
      />
    );
  }
  if (p.filtered) {
    return <NoteCard testID="rdoc-no-match" icon="funnel-outline" title={t('rdoc.noMatch')} action={{ label: t('rdoc.resetFilters'), onPress: p.onResetFilters, testID: 'rdoc-reset-filters' }} />;
  }
  if (p.filter === 'pending') return <NoteCard testID="rdoc-empty-pending" icon="checkmark-circle-outline" title={t('rdoc.emptyPending')} />;
  if (p.filter === 'verified') return <NoteCard testID="rdoc-empty-verified" icon="document-text-outline" title={t('rdoc.emptyVerified')} />;
  return (
    <NoteCard
      testID="rdoc-empty"
      icon="document-text-outline"
      title={t('rdoc.emptyAll')}
      action={{ label: t('records.addHealthRecord'), onPress: p.onAdd, testID: 'rdoc-empty-add' }}
    />
  );
}

function FilterSheet(p: DocumentsListProps) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={p.sheetOpen} onClose={p.onCloseSheet} title={t('rdoc.filterSheet')} testID="rdoc-sheet">
      <View style={styles.sheet}>
        <ChipGroup
          testID="rdoc-sheet-types"
          label={t('rdoc.filterType')}
          multi
          options={DOCUMENT_CATEGORIES.map((type) => ({ value: type, label: categoryName(type) }))}
          selected={p.sheetTypes}
          onChange={(next) => p.onSheetTypes(next as DocumentCategory[])}
        />
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('rdoc.sort')}
        </Text>
        <WrapSegments<DocumentSort>
          testID="rdoc-sheet-sort"
          idPrefix="rdoc-sheet-sort"
          options={[
            { value: 'documentDate', label: t('rdoc.sortDate') },
            { value: 'addedAt', label: t('rdoc.sortAdded') },
          ]}
          value={p.sheetSort}
          onChange={p.onSheetSort}
        />
        <PrimaryButton testID="rdoc-sheet-show" label={t('rdoc.show')} onPress={p.onApplySheet} />
        <Pressable testID="rdoc-sheet-reset" accessibilityRole="button" onPress={p.onResetSheet} style={({ pressed }) => [styles.sheetReset, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('rdoc.reset')}
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrapControl: { alignSelf: 'stretch' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  activeChip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, paddingHorizontal: space.md, borderRadius: radius.full },
  reset: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  skeletons: { gap: space.sm },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
  segments: { flexDirection: 'row', flexWrap: 'wrap', padding: 3, borderRadius: radius.input, gap: 2 },
  segment: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', maxWidth: '100%', minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs, paddingVertical: space.xs, borderRadius: radius.full },
  segmentText: { textAlign: 'center' },
  searchInput: { flex: 1, minWidth: 0, minHeight: 48, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: space.md, fontSize: 17 },
  sheet: { gap: space.md, paddingVertical: space.sm },
  sheetReset: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.7 },
});
