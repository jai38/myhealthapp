// R-00 Records home (LOCKED 2026-11-24, designes/design/specs/R-00-records-home.md). A view.
// Four rows in the approved order; only Documents is live, the other three read "Coming soon"
// and do nothing (R00-OD-1). No verification filters or pending count here (RX-VER-07,
// R00-OD-4). Recently added shows the three newest by added date.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { DocumentRow, RecordsSummary } from '../../services/records/records-types';
import { documentsCountText } from './recordsModel';
import {
  AddRecordPill,
  DocumentRowView,
  HeaderIcon,
  NoteCard,
  OfflineLine,
  RowsCard,
  ScreenHeader,
  TypeTile,
  recordsStyles,
} from './RecordsParts';

export interface RecordsHomeProps {
  /** null while loading. */
  summary: RecordsSummary | null;
  failed: boolean;
  offline: boolean;
  onRetry: () => void;
  onOpenDocuments: () => void;
  onSeeAll: () => void;
  onOpenRecord: (row: DocumentRow) => void;
  onSearch: () => void;
  onAdd: () => void;
}

export function RecordsHome({ summary, failed, offline, onRetry, onOpenDocuments, onSeeAll, onOpenRecord, onSearch, onAdd }: RecordsHomeProps) {
  const loading = !summary && !failed;
  const empty = summary !== null && summary.documentsCount === 0;
  return (
    <View style={styles.fill} testID="r00">
      <ScreenHeader
        title={t('r00.title')}
        large
        actions={<HeaderIcon testID="r00-search" icon="search" label={t('r00.search')} onPress={onSearch} />}
      />
      <ScrollView contentContainerStyle={recordsStyles.page}>
        {offline ? <OfflineLine testID="r00-offline" text={t('records.offline')} /> : null}
        <RowsCard testID="r00-sections">
          <SectionRow testID="r00-timeline" icon="time-outline" title={t('r00.timeline')} />
          <SectionRow
            testID="r00-documents"
            icon="document-text-outline"
            title={t('r00.documents')}
            summary={summary ? documentsCountText(summary.documentsCount) : null}
            loading={loading}
            onPress={onOpenDocuments}
          />
          <SectionRow testID="r00-conditions" icon="pulse-outline" title={t('r00.conditions')} />
          <SectionRow testID="r00-measurements" icon="body-outline" title={t('r00.measurements')} />
        </RowsCard>

        {failed ? (
          <NoteCard testID="r00-failed" icon="warning-outline" title={t('r00.loadFailed')} action={{ label: t('common.retry'), onPress: onRetry, testID: 'r00-retry' }} />
        ) : empty ? (
          <NoteCard
            testID="r00-empty"
            icon="document-text-outline"
            title={t('r00.emptyTitle')}
            action={{ label: t('records.addHealthRecord'), onPress: onAdd, testID: 'r00-empty-add' }}
          />
        ) : (
          <Recent summary={summary} onOpenRecord={onOpenRecord} onSeeAll={onSeeAll} />
        )}
      </ScrollView>
      {/* First time: the card's button is the way in, so no floating pill (R-00 §6). */}
      {summary && !empty ? <AddRecordPill onPress={onAdd} /> : null}
    </View>
  );
}

function Recent({ summary, onOpenRecord, onSeeAll }: { summary: RecordsSummary | null; onOpenRecord: (row: DocumentRow) => void; onSeeAll: () => void }) {
  const { color: c } = useTheme();
  return (
    <View style={recordsStyles.section} testID="r00-recent">
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {t('r00.recent')}
      </Text>
      {summary ? (
        <RowsCard>
          {summary.recent.map((row) => (
            <DocumentRowView key={row.id} row={row} onOpen={onOpenRecord} testID={`r00-recent-${row.id}`} />
          ))}
        </RowsCard>
      ) : (
        <View style={styles.skeletons} testID="r00-loading">
          <Skeleton shape="block" height={72} />
          <Skeleton shape="block" height={72} />
          <Skeleton shape="block" height={72} />
        </View>
      )}
      {summary ? (
        <Pressable testID="r00-see-all" accessibilityRole="button" onPress={onSeeAll} style={({ pressed }) => [styles.seeAll, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('r00.seeAll')}
          </Text>
          <Icon name="chevron-forward" size="sm" color={c.text.link} />
        </Pressable>
      ) : null}
    </View>
  );
}

function SectionRow({
  icon,
  title,
  summary,
  loading = false,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  summary?: string | null;
  loading?: boolean;
  /** Absent: not built yet, "Coming soon", not tappable (R00-OD-1). */
  onPress?: () => void;
  testID: string;
}) {
  const { color: c } = useTheme();
  const live = Boolean(onPress);
  const line = live ? summary : t('r00.comingSoon');
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={live ? `${title}${line ? `, ${line}` : ''}` : t('r00.comingSoonA11y', { name: title })}
      accessibilityState={{ disabled: !live }}
      disabled={!live}
      onPress={onPress}
      style={({ pressed }) => [styles.section, pressed && styles.dim]}
    >
      <View style={!live && styles.soon}>
        <TypeTile icon={icon} />
      </View>
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: live ? c.text.primary : c.text.secondary }}>
          {title}
        </Text>
        {loading ? (
          <Skeleton shape="line" width="40%" />
        ) : line ? (
          <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`${testID}-summary`}>
            {line}
          </Text>
        ) : null}
      </View>
      {live ? <Icon name="chevron-forward" size="md" color={c.text.tertiary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.md, paddingVertical: space.sm },
  words: { flex: 1, gap: 2 },
  soon: { opacity: 0.6 },
  skeletons: { gap: space.sm },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, alignSelf: 'flex-start' },
  dim: { opacity: 0.7 },
});
