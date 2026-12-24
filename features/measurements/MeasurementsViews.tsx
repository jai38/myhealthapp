// HM-01 H1 (readings by type) and H2 (one type: the chart and its history). Views only; the container
// is Measurements.tsx. Nothing here says high, low or normal, and no colour is chosen from a value.
import { useCrampedRow } from '../../design/useFontScale';
import { useHardwareBack } from '../shell/useHardwareBack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Icon } from '../../design/components/Foundations/Icon';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, EmptyBlock, LoadFailed, LoadingBlock, RowGroup, SectionLabel, StaleNote } from '../profile/ProfileParts';
import type { History, MeasurementsList, Range, Reading, ReadingType, Units } from '../../services/measurements/measurements-types';
import { ReadingChart } from './ReadingChart';
import { DetailsSheet, ReadingRow, TypeIcon, type DetailsSheetProps } from './MeasurementsParts';
import { buildChart } from './chartModel';
import {
  CHARTED,
  CONTEXTS,
  TYPE_KEYS,
  contextLabel,
  fixedUnitOf,
  groupByMonth,
  readingSpoken,
  sourceLine,
  typeTitle,
  unitLabel,
  valueText,
  whenText,
} from './measurementsModel';

const RANGE_LABELS: Record<Range, 'hm.detail.chartRange1M' | 'hm.detail.chartRange3M' | 'hm.detail.chartRange1Y' | 'hm.detail.chartRangeAll'> = {
  '1M': 'hm.detail.chartRange1M',
  '3M': 'hm.detail.chartRange3M',
  '1Y': 'hm.detail.chartRange1Y',
  ALL: 'hm.detail.chartRangeAll',
};

/** "+ Add Reading", at the right under the readings. It scrolls with them: a fixed footer squeezed the list (T10-03). */
function AddReadingPill({ onPress }: { onPress: () => void }) {
  const { color: c, shadow } = useTheme();
  return (
    <View style={styles.pillWrap}>
      <Pressable
        testID="hm-add"
        accessibilityRole="button"
        accessibilityLabel={t('hm.addReading')}
        onPress={onPress}
        style={({ pressed }) => [styles.pill, shadow.button ?? null, { backgroundColor: c.action.blueFill }, pressed && { opacity: 0.85 }]}
      >
        <Icon name="add" size="md" color={c.text.inverse} />
        <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
          {t('hm.addReading').replace(/^\+\s*/, '')}
        </Text>
      </Pressable>
    </View>
  );
}

// ---- H1 ------------------------------------------------------------------------------------------------------

export interface ListViewProps {
  list: MeasurementsList | null;
  failed: boolean;
  offline: boolean;
  now: Date;
  /** Readings waiting out an Undo window: not counted as the latest. */
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onOpenType: (type: ReadingType) => void;
  /** T10 puts the Lab results group here. */
  labSection?: React.ReactNode;
}

export function MeasurementsListView(p: ListViewProps) {
  const { color: c } = useTheme();
  const cramped = useCrampedRow();
  const stale = p.failed && p.list !== null;
  return (
    <DetailLayout
      testID="hm-list"
      title={t('hm.title')}
      onBack={p.onBack}
    >
      {p.offline && p.list !== null ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-offline">
          {t('hm.list.offline')}
        </Text>
      ) : null}
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
      {p.list === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="hm-loading" />
        )
      ) : (
        <>
          {p.list.types.length === 0 ? (
            <View style={styles.empty} testID="hm-empty">
              <EmptyBlock testID="hm-empty-text" title={t('hm.yourReadings')} body={t('hm.empty.body')} />
              <PrimaryButton testID="hm-empty-add" label={t('hm.addReadingButton')} onPress={p.onAdd} />
            </View>
          ) : (
            <>
              <SectionLabel>{t('hm.yourReadings')}</SectionLabel>
              <View style={styles.cards} testID="hm-types">
                {p.list.types.map((row) => (
                  <Pressable
                    key={row.type}
                    testID={`hm-type-${row.type}`}
                    accessibilityRole="button"
                    accessibilityLabel={t('hm.list.cardA11y', {
                      type: typeTitle(row.latest),
                      value: valueText(row.latest),
                      when: whenText(row.latest, p.now),
                      source: sourceLine(row.latest, p.now),
                      count: t(row.count === 1 ? 'hm.readingsCount.one' : 'hm.readingsCount.other', { count: row.count }),
                    })}
                    onPress={() => p.onOpenType(row.type)}
                  >
                    <GlassCard padding={space.md}>
                      <View style={[styles.card, cramped && styles.cardStacked]}>
                        <TypeIcon type={row.type} />
                        <View style={cramped ? styles.cardTextFull : styles.cardText}>
                          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                            {typeTitle(row.latest)}
                          </Text>
                          <Text variant="caption" style={{ color: c.text.secondary }} testID={`hm-type-${row.type}-meta`}>
                            {[whenText(row.latest, p.now), sourceLine(row.latest, p.now)].join(' · ')}
                          </Text>
                          <Text variant="caption" style={{ color: c.text.secondary }} testID={`hm-type-${row.type}-count`}>
                            {t(row.count === 1 ? 'hm.readingsCount.one' : 'hm.readingsCount.other', { count: row.count })}
                          </Text>
                        </View>
                        {/* The value and its unit at the right, as on the board (HM list). */}
                        <View style={styles.valueCol}>
                          <Text variant="title3" tabular align={cramped ? 'left' : 'right'} style={{ color: c.text.primary }} testID={`hm-type-${row.type}-value`}>
                            {valueText(row.latest)}
                          </Text>
                        </View>
                      </View>
                    </GlassCard>
                  </Pressable>
                ))}
              </View>
              <AddReadingPill onPress={p.onAdd} />
            </>
          )}
          {p.labSection ?? null}
        </>
      )}
    </DetailLayout>
  );
}

// ---- H2 ------------------------------------------------------------------------------------------------------

export interface TypeViewProps {
  type: ReadingType;
  /** The chart's range, from its own query. */
  chart: History | null;
  /** The whole history for the list, newest first. */
  history: History | null;
  failed: boolean;
  offline: boolean;
  now: Date;
  units: Units | null;
  range: Range;
  onRange: (r: Range) => void;
  context: string | null;
  onContext: (c: string | null) => void;
  /** Ids waiting out a delete's Undo window. */
  hiddenIds: ReadonlySet<string>;
  /** A delete did not go through: the reading is back. */
  deleteFailed: boolean;
  onDismissDeleteFailed: () => void;
  moreLoading: boolean;
  onMore: () => void;
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onOpenReading: (r: Reading) => void;
  sheet: DetailsSheetProps;
  /** Everything above the sheet that opens over it: dialogs and the unit fix. */
  overlays?: React.ReactNode;
}

export function MeasurementTypeView(p: TypeViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const visible = (r: Reading) => !p.hiddenIds.has(r.id);
  const list = (p.history?.readings ?? []).filter(visible);
  const chartReadings = (p.chart?.readings ?? []).filter(visible);
  const latest = list[0] ?? (p.history?.latest && visible(p.history.latest) ? p.history.latest : null);
  const title = t(TYPE_KEYS[p.type]);
  const fixed = fixedUnitOf(p.type, p.units);
  const data = buildChart(p.type, chartReadings, fixed);
  const charted = CHARTED.includes(p.type);
  const contexts = CONTEXTS.BLOOD_SUGAR;
  const shownUnit = latest ? latest.unit : fixed;
  const stale = p.failed && p.history !== null;

  return (
    <>
      <DetailLayout
        testID="hm-type"
        title={title}
        onBack={p.onBack}
        action={<LinkButton testID="hm-type-add" label={t('hm.addReading')} onPress={p.onAdd} />}
      >
        {p.offline && p.history !== null ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-type-offline">
            {t('hm.list.offline')}
          </Text>
        ) : null}
        {stale ? <StaleNote onRetry={p.onRetry} /> : null}
        {p.deleteFailed ? (
          <View style={styles.history}>
            <ErrorNote testID="hm-delete-failed" body={t('hm.sheet.deleteFailed')} />
            <LinkButton testID="hm-delete-failed-ok" label={t('hm.sheet.close')} onPress={p.onDismissDeleteFailed} />
          </View>
        ) : null}
        {p.history === null ? (
          p.failed ? (
            <LoadFailed onRetry={p.onRetry} />
          ) : (
            <LoadingBlock testID="hm-type-loading" />
          )
        ) : (
          <>
            {latest ? (
              <GlassCard testID="hm-latest">
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('hm.type.latest')}
                </Text>
                <Text variant="title1" tabular style={{ color: c.text.primary }} testID="hm-latest-value" accessibilityLabel={readingSpoken(latest, p.now)}>
                  {valueText(latest)}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-latest-meta">
                  {[whenText(latest, p.now), sourceLine(latest, p.now)].join(' · ')}
                </Text>
              </GlassCard>
            ) : null}
            {shownUnit && (p.type === 'WEIGHT' || p.type === 'BLOOD_SUGAR' || p.type === 'TEMPERATURE') ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-unit-note">
                {t('hm.type.unitNote', { unit: unitLabel(shownUnit) })}
              </Text>
            ) : null}

            {charted ? (
              <View style={styles.chartBlock} testID="hm-chart-block">
                <SectionLabel>{t('hm.type.chartTitle')}</SectionLabel>
                <SegmentedControl<Range>
                  testID="hm-range"
                  value={p.range}
                  onChange={p.onRange}
                  options={(['1M', '3M', '1Y', 'ALL'] as const).map((r) => ({ value: r, label: t(RANGE_LABELS[r]) }))}
                />
                {p.type === 'BLOOD_SUGAR' && contexts ? (
                  <View style={styles.timing}>
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {t('hm.detail.contextFilter')}
                    </Text>
                    <ChipGroup
                      testID="hm-context"
                      allowNone
                      options={contexts.map((code) => ({ value: code, label: contextLabel(code)! }))}
                      selected={p.context ? [p.context] : []}
                      onChange={(next) => p.onContext(next[0] ?? null)}
                    />
                  </View>
                ) : null}
                {p.chart === null ? (
                  <LoadingBlock testID="hm-chart-loading" />
                ) : (
                  <ReadingChart data={data} now={p.now} onPoint={p.onOpenReading} />
                )}
              </View>
            ) : (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-no-chart">
                {t('hm.type.noChart')}
              </Text>
            )}

            <SectionLabel>{t('hm.detail.history')}</SectionLabel>
            {list.length === 0 ? (
              <EmptyBlock testID="hm-history-empty" title={t('hm.type.historyEmpty')} />
            ) : (
              <View style={styles.history} testID="hm-history">
                {groupByMonth(list).map((g) => (
                  <View key={g.key} style={styles.month}>
                    <Text variant="overline" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID={`hm-month-${g.key}`}>
                      {g.title}
                    </Text>
                    <RowGroup>
                      {g.items.map((r) => (
                        <ReadingRow key={r.id} reading={r} now={p.now} onPress={() => p.onOpenReading(r)} />
                      ))}
                    </RowGroup>
                  </View>
                ))}
                {p.history.nextCursor ? <LinkButton testID="hm-more" label={p.moreLoading ? t('common.loading') : t('hm.type.showMore')} onPress={p.onMore} /> : null}
              </View>
            )}
          </>
        )}
      </DetailLayout>
      <DetailsSheet {...p.sheet} />
      {p.overlays ?? null}
    </>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.lg },
  cards: { gap: space.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  cardTextFull: { alignSelf: 'stretch', gap: 2 },
  valueCol: { maxWidth: 130, alignItems: 'flex-end' },
  pillWrap: { alignItems: 'flex-end' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.xl, borderRadius: 9999 },
  chartBlock: { gap: space.sm },
  timing: { gap: space.xs },
  history: { gap: space.md },
  month: { gap: space.xs },
});
