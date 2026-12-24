// S06 Today parts (04b task 13), built from the v4 Glass components. Display only: every
// action is the caller's, and only an explicit tap reaches it.
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  GlassCard,
  GroupHeader,
  HeroCard,
  MarkTakenButton,
  MedicineRow,
  QuickActionTile,
} from '../../design/components/Glass';
import { Skeleton, SkeletonGroup } from '../../design/components/Feedback/Skeleton';
import { Icon } from '../../design/components/Foundations/Icon';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { layout, radius, space } from '../../design/tokens';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { useTheme } from '../../design/theme';
import { useCrampedRow } from '../../design/useFontScale';
import { t } from '../../design/strings';
import type { Dose, TodayCompact } from '../../services/medicines/medicine-types';
import { clock, shownDoseTime } from '../medicines/medicineFormat';
import {
  DAY_PART_TITLE,
  ROWS_BEFORE_SHOW_ALL,
  canOpenDoseUpdate,
  compactLine,
  doseAmount,
  doseDetail,
  doseKey,
  doseState,
  medicineFormFor,
} from './todayModel';
import type { DayPart, HeroModel } from './todayModel';

export function TodayGreetingV4({ text }: { text: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.greeting} testID="today-greeting">
      <Text variant="title1" style={{ color: c.text.primary }}>
        {text}
      </Text>
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {t('today.subtitle')}
      </Text>
    </View>
  );
}

export function TodayHero({ model, label }: { model: HeroModel; label?: string }) {
  // "1 needs confirming" is the hero's pill (S06); the next dose stays a line.
  const isNeeds = (l: HeroModel['lines'][number]) => l.key === 'today.heroNeedsConfirming' || l.key === 'today.heroNeedConfirming';
  const needs = model.lines.find(isNeeds);
  return (
    <HeroCard
      testID="today-hero"
      label={label ?? t('today.heroLabel')}
      headline={t(model.headlineKey, model.headlineParams)}
      lines={model.lines.filter((l) => !isNeeds(l)).map((l) => t(l.key, l.params))}
      pill={needs ? t(needs.key, needs.params) : undefined}
      taken={model.taken}
      total={model.total}
    />
  );
}

// Loading: a skeleton hero and rows, announced once as "Loading".
export function TodaySkeleton() {
  return (
    <View testID="today-loading" style={styles.stack}>
      <SkeletonGroup>
        <Skeleton shape="block" height={150} />
        <Skeleton shape="block" />
        <Skeleton shape="block" />
      </SkeletonGroup>
    </View>
  );
}

/** Morning sun, Afternoon sunset, Evening moon (S06 section icons). */
const DAY_PART_ICON: Record<DayPart, IconName> = {
  night: 'moon-outline',
  morning: 'sunny-outline',
  afternoon: 'partly-sunny-outline',
  evening: 'moon-outline',
};

export interface TodayGroupCardProps {
  part: DayPart;
  doses: Dose[];
  expanded: boolean;
  onToggle: () => void;
  /** The one dose that gets Mark as Taken under its row, or null. */
  markTakenKey: string | null;
  markTakenDisabledReason: string | null;
  onMarkTaken: (dose: Dose) => void;
  onOpen: (dose: Dose) => void;
  onMore: (dose: Dose) => void;
  formatTime: (d: Date) => string;
  zone?: string;
  /** Doses (doseKey) with an update waiting to send. */
  unsentKeys?: ReadonlySet<string>;
}

/** One dose row: icon, name, dose · time, Supplement tag, status chip with the taken time, "Tap to update". */
export function DoseRow({
  dose,
  formatTime,
  zone,
  onOpen,
  onMore,
  unsent = false,
  testID,
}: {
  dose: Dose;
  formatTime: (d: Date) => string;
  /** The zone Today was asked for (the phone's). The dose shows at the moment it is due in it (D7). */
  zone?: string;
  onOpen: (dose: Dose) => void;
  onMore?: (dose: Dose) => void;
  /** This dose has an update waiting to send (D14): "Not sent yet". */
  unsent?: boolean;
  testID?: string;
}) {
  return (
    <MedicineRow
      testID={testID ?? `today-row-${doseKey(dose)}`}
      name={dose.nameAsWritten || t('today.unknownMedicine')}
      detail={doseDetail({ strength: dose.strength, amount: doseAmount(dose), time: zone ? shownDoseTime(dose, zone).time : clock(dose.displayTime) })}
      form={medicineFormFor(dose.form)}
      supplement={dose.kind === 'supplement'}
      reaction={dose.reactionOnRecord ? t('med.flag.reaction') : undefined}
      state={doseState(dose)}
      formatTime={formatTime}
      hint={dose.status === 'NOT_CONFIRMED' && canOpenDoseUpdate(dose) ? t('today.tapToUpdate') : undefined}
      unsentLabel={unsent ? t('edge.notSentYet') : undefined}
      by={dose.entry?.status === 'taken' && dose.entry.recordedBy && !dose.entry.recordedBy.isYou ? dose.entry.recordedBy.name : null}
      onPress={() => onOpen(dose)}
      onMore={onMore ? () => onMore(dose) : undefined}
    />
  );
}

/** Morning, Afternoon or Evening: up to ROWS_BEFORE_SHOW_ALL rows, then "Show all". */
export function TodayGroupCard({
  part,
  doses,
  expanded,
  onToggle,
  markTakenKey,
  markTakenDisabledReason,
  onMarkTaken,
  onOpen,
  onMore,
  formatTime,
  zone,
  unsentKeys,
}: TodayGroupCardProps) {
  const { color: c } = useTheme();
  const shown = expanded ? doses : doses.slice(0, ROWS_BEFORE_SHOW_ALL);
  return (
    <View style={styles.group} testID={`today-group-${part}`}>
      <GroupHeader
        title={t(DAY_PART_TITLE[part])}
        icon={DAY_PART_ICON[part]}
        count={doses.length === 1 ? t('today.groupCountOne') : t('today.groupCount', { count: String(doses.length) })}
      />
      <GlassCard padding={0} style={styles.groupCard}>
        {shown.map((dose, i) => (
          <View key={doseKey(dose)} style={[styles.doseRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bg.divider }]}>
            <DoseRow dose={dose} formatTime={formatTime} zone={zone} onOpen={onOpen} onMore={onMore} unsent={unsentKeys?.has(doseKey(dose)) ?? false} />
            {doseKey(dose) === markTakenKey ? (
              <View style={styles.markTaken}>
                <MarkTakenButton
                  testID="today-mark-taken"
                  onPress={() => onMarkTaken(dose)}
                  disabled={markTakenDisabledReason !== null}
                  disabledReason={markTakenDisabledReason ?? undefined}
                />
              </View>
            ) : null}
          </View>
        ))}
        {doses.length > ROWS_BEFORE_SHOW_ALL ? (
          <Pressable
            testID={`today-group-${part}-toggle`}
            accessibilityRole="button"
            accessibilityLabel={expanded ? t('today.showFewer') : t('today.showAll')}
            onPress={onToggle}
            style={styles.toggle}
          >
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {expanded ? t('today.showFewer') : t('today.showAll')}
            </Text>
          </Pressable>
        ) : null}
      </GlassCard>
    </View>
  );
}

/** An every-few-hours medicine as one compact row ("every 6 hours · 2 of 4 taken · Next: 6:00 PM"). It opens the full list. */
export function CompactRow({ row, onOpen }: { row: TodayCompact; onOpen: (row: TodayCompact) => void }) {
  const { color: c } = useTheme();
  const line = compactLine(row);
  const next = row.nextDose
    ? row.nextDose.status === 'DUE_NOW'
      ? t('today.compactDueNow')
      : t('today.compactNext', { time: clock(row.nextDose.displayTime) })
    : null;
  const needs = row.needsConfirming > 0 ? t('today.compactNeeds', { count: String(row.needsConfirming) }) : null;
  return (
    <Pressable
      testID={`today-compact-${row.courseId}`}
      accessibilityRole="button"
      accessibilityLabel={`${row.nameAsWritten}. ${row.reactionOnRecord ? `${t('med.flag.reaction')}. ` : ''}${t('today.compactOpen')}`}
      onPress={() => onOpen(row)}
      style={({ pressed }) => [styles.compact, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.compactIcon, { backgroundColor: row.kind === 'supplement' ? c.bg.tintTeal : c.bg.tintBlue }]}>
        <MedicineIcon form="tablet" supplement={row.kind === 'supplement'} size="md" color={row.kind === 'supplement' ? c.text.teal : c.action.blue} />
      </View>
      <View style={styles.compactWords}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {row.nameAsWritten}
        </Text>
        <Text variant="callout" tabular style={{ color: c.text.secondary }} testID={`today-compact-${row.courseId}-line`}>
          {[t(line.key, line.params), next, needs].filter((x): x is string => x !== null).join(' · ')}
        </Text>
        {row.reactionOnRecord ? (
          <Text variant="chip" style={{ color: c.dose.notConfirmed.fg }} testID={`today-compact-${row.courseId}-reaction`}>
            {t('med.flag.reaction')}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" size="md" color={c.text.secondary} />
    </Pressable>
  );
}

export function TodayQuickActionsV4({
  onUpload,
  onAdd,
  onAddReading,
  disabled,
}: {
  onUpload?: () => void;
  onAdd: () => void;
  /** HM-01: Add Reading (Plan v2 Phase 9 T9). Opens the Add Reading screen. */
  onAddReading?: () => void;
  disabled: boolean;
}) {
  // 2×2 as the board draws it (Appointment is not built, so its place stays empty). One tile per row at large text
  // and on a 320 dp phone, where "Add Medication" runs past a half-width tile (T09-06).
  const stacked = useCrampedRow();
  // T02-25: under 400 dp a half-width tile with the icon beside the words breaks "Medication" inside the word, so the
  // icon goes above.
  const { width } = useWindowDimensions();
  const tileLayout = !stacked && width < 400 ? 'stack' : 'row';
  const cell = stacked ? styles.tileFull : styles.tileHalf;
  return (
    <View style={styles.group} testID="today-quick-actions">
      <GroupHeader title={t('today.quickActions')} />
      <View style={[styles.tiles, stacked && styles.tilesStacked]}>
        {onUpload ? (
          <View style={cell}>
            <QuickActionTile
              layout={tileLayout}
              testID="today-quick-upload"
              label={t('today.uploadRecord')}
              icon="cloud-upload-outline"
              onPress={onUpload}
              disabled={disabled}
            />
          </View>
        ) : null}
        <View style={cell}>
          <QuickActionTile
            layout={tileLayout}
            testID="today-quick-add"
            label={t('today.addMedication')}
            icon="add-circle-outline"
            tone="teal"
            onPress={onAdd}
          />
        </View>
        {onAddReading ? (
          <View style={cell}>
            <QuickActionTile
              layout={tileLayout}
              testID="today-quick-reading"
              label={t('hm.quickAdd')}
              icon="pulse-outline"
              tone="teal"
              onPress={onAddReading}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  greeting: { gap: space.xs, paddingTop: space.sm },
  stack: { gap: space.md },
  group: { gap: space.md },
  markTaken: { paddingBottom: space.md },
  groupCard: { overflow: 'hidden' },
  doseRow: { paddingLeft: space.md, paddingRight: space.xs },
  toggle: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap },
  tileHalf: { width: '48%', flexGrow: 1, flexBasis: '45%', maxWidth: '50%' },
  tileFull: { width: '100%' },
  tilesStacked: { flexDirection: 'column' },
  compact: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: layout.rowMinHeight, paddingVertical: space.sm },
  compactIcon: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  compactWords: { flex: 1, gap: space.xs },
});
