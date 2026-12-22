// R-00 Records home (Plan v2 Phase 9, D20): one glass card of rows, one per section that works,
// then Recently added (the 3 newest records, with See All) and "+ Add Record". A view: the
// container owns the data. No All / Pending / Verified filters here (RX-VER-07), no values and no
// judgements in a summary (D1).
import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { recordsSearchText } from '../family/familyModel';
import type { HealthRecord } from '../../services/records/health-records-service';
import type { RecordsSummary } from '../../services/records/records-summary';
import { AddRecordPill, NoteCard, OfflineLine, RecordRow, RowsCard, TypeTile, recordsStyles } from '../recordsLibrary/RecordsParts';
import { orderedSections, type RecordsHomeNav, type RecordsSection } from './sections';

export interface RecordsHomeProps {
  /** null until the first load finishes. */
  summary: RecordsSummary | null;
  failed: boolean;
  offline: boolean;
  nav: RecordsHomeNav;
  onRetry: () => void;
  /** Which rows to draw: the sections that work. Defaults to the live list. */
  sections?: readonly RecordsSection[];
  /** Changes when the Records tab is tapped again: the screen goes back to the top. */
  scrollToTopKey?: number;
}

/** A restricted record shows no title, type or lab here (R-00 §3.3, DOC-08 §4). */
function neutral(record: HealthRecord): HealthRecord {
  return record.isRestricted ? { ...record, title: t('recordsHome.restrictedRow') } : record;
}

export function RecordsHome({ summary, failed, offline, nav, onRetry, sections, scrollToTopKey }: RecordsHomeProps) {
  const { color: c } = useTheme();
  const { isManaged, current } = useCurrentProfile();
  const searchText = recordsSearchText('recordsHome.search', isManaged ? (current?.name ?? null) : null);
  const rows = orderedSections(sections);
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    if (scrollToTopKey) scroll.current?.scrollTo?.({ y: 0, animated: true });
  }, [scrollToTopKey]);

  const loading = !summary && !failed;
  const firstTime = !!summary && summary.documents.count === 0 && (summary.documents.unsaved ?? 0) === 0;

  return (
    <View style={styles.fill} testID="r00">
      <View style={styles.top}>
        {/* A search bar across the row, not a lone icon under the title (Android device check, 16 Dec). */}
        <Pressable
          testID="r00-search"
          accessibilityRole="button"
          accessibilityLabel={searchText}
          onPress={() => nav.openDocuments({ search: true })}
          style={({ pressed }) => [styles.searchBar, { backgroundColor: c.bg.surface, borderColor: c.bg.glassEdge }, pressed && { opacity: 0.7 }]}
        >
          <Icon name="search" size="sm" color={c.text.secondary} />
          <Text variant="body" numberOfLines={1} style={{ color: c.text.secondary, flexShrink: 1 }}>
            {searchText}
          </Text>
        </Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={recordsStyles.page}>
        {offline && summary ? <OfflineLine testID="r00-offline" text={t('recordsHome.offline')} /> : null}

        {!summary && failed ? (
          offline ? (
            <NoteCard testID="r00-offline-none" icon="cloud-offline-outline" title={t('recordsHome.offlineNone')} action={{ label: t('common.retry'), onPress: onRetry, testID: 'r00-retry' }} />
          ) : (
            <NoteCard testID="r00-failed" icon="warning-outline" title={t('recordsHome.loadFailed')} action={{ label: t('common.retry'), onPress: onRetry, testID: 'r00-retry' }} />
          )
        ) : (
          <RowsCard testID="r00-rows">
            {rows.map((section) => (
              <SectionRow key={section.key} section={section} summary={summary} onOpen={() => section.open(nav)} />
            ))}
          </RowsCard>
        )}

        {loading ? (
          <View style={styles.skeletons} testID="r00-loading">
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
            <Skeleton shape="block" height={72} />
          </View>
        ) : null}

        {firstTime ? (
          <GlassCard testID="r00-first-time" style={styles.first}>
            <TypeTile icon="document-text-outline" />
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('recordsHome.firstTimeTitle')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('recordsHome.firstTimeBody')}
            </Text>
            <Button testID="r00-add-first" label={t('records.addHealthRecord')} onPress={nav.addRecord} />
          </GlassCard>
        ) : null}

        {/* Recently added holds saved records only: with nothing but unsaved uploads there is nothing to list. */}
        {summary && !firstTime && summary.documents.recent.length > 0 ? (
          <View style={recordsStyles.section} testID="r00-recent">
            <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
              {t('recordsHome.recentTitle')}
            </Text>
            <RowsCard>
              {summary.documents.recent.map((record) => (
                <RecordRow
                  key={record.id}
                  record={neutral(record)}
                  shortStatus
                  testID={`r00-recent-${record.id}`}
                  onOpen={() => nav.openRecord(record.id)}
                  onContinue={nav.openReview ? () => nav.openReview?.(record.id) : undefined}
                />
              ))}
            </RowsCard>
            <Pressable
              testID="r00-see-all"
              accessibilityRole="button"
              accessibilityLabel={t('recordsHome.seeAll')}
              onPress={() => nav.openDocuments({ sort: 'added' })}
              style={({ pressed }) => [styles.seeAll, pressed && styles.dim]}
            >
              <Text variant="bodyStrong" style={{ color: c.text.link }}>
                {t('recordsHome.seeAll')}
              </Text>
              <Icon name="chevron-forward" size="sm" color={c.text.link} />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {summary && !firstTime ? <AddRecordPill onPress={nav.addRecord} /> : null}
    </View>
  );
}

function SectionRow({ section, summary, onOpen }: { section: RecordsSection; summary: RecordsSummary | null; onOpen: () => void }) {
  const { color: c } = useTheme();
  const title = t(section.titleKey);
  const line = summary ? section.summary(summary) : null;
  return (
    <Pressable
      testID={`r00-row-${section.key}`}
      accessibilityRole="button"
      accessibilityLabel={line ? t('recordsHome.rowA11y', { title, summary: line }) : title}
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.dim]}
    >
      <TypeTile icon={section.icon} />
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        {line ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`r00-summary-${section.key}`}>
            {line}
          </Text>
        ) : (
          <View testID={`r00-summary-${section.key}-loading`} style={styles.summarySkeleton}>
            <Skeleton shape="line" />
          </View>
        )}
      </View>
      <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: space.lg, paddingTop: space.sm },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, borderRadius: 9999, borderWidth: 1, paddingHorizontal: space.md },
  skeletons: { gap: space.sm },
  first: { gap: space.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.md, paddingVertical: space.md },
  words: { flex: 1, gap: 2 },
  summarySkeleton: { width: 120 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, alignSelf: 'flex-start', minHeight: 48, paddingHorizontal: space.sm },
  dim: { opacity: 0.7 },
});
