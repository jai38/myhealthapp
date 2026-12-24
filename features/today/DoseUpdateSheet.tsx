// S07 Dose update sheet (04b task 14; designes/design/screens.md). The patient says what
// happened to one dose: taken (as scheduled, just now or another time, never the future),
// skipped (with an optional reason) or missed. Nothing is recorded until Save, and Missed only
// ever comes from "No, I missed it". It updates the log only, never the schedule or reminders.
import React, { useEffect, useState } from 'react';
import { ApiError } from '../../services/api/client';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard, RadioOptionRow, TimeWheel } from '../../design/components/Glass';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { font, radius, space } from '../../design/tokens';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Dose, IntakeBody, SkipReason } from '../../services/medicines/medicine-types';
import { clock, shownDoseTime } from '../medicines/medicineFormat';
import { EMPTY_DRAFT, SKIP_REASONS, buildDoseUpdate, draftForDose, isAhead, tooEarly, canSave, latestTakenTime, medicineFormFor } from './todayModel';
import type { DoseChoice, DoseUpdateDraft, TakenWhen } from './todayModel';

export interface DoseUpdateSheetProps {
  /** The dose to update, or null when the sheet is closed. Only canOpenDoseUpdate, canRecordEarly or canChangeDose doses. */
  dose: Dose | null;
  nowMs: number;
  offline: boolean;
  /** The clock in Today's zone, for the times on the options. */
  formatTime?: (d: Date) => string;
  /** Today's zone (the phone's): the dose shows when it is due in it, with the schedule's own time as a note (D7). */
  zone?: string;
  onClose: () => void;
  /** Saves the update. Throws when it was not saved; the sheet then offers Retry. */
  onSave: (dose: Dose, body: IntakeBody) => Promise<void>;
  /** An answer already chosen when the sheet opens (the dev preview's S07 states). */
  initialDraft?: Partial<DoseUpdateDraft>;
}


function Overline({ children }: { children: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="overline" style={{ color: c.text.secondary }}>
      {children}
    </Text>
  );
}

/**
 * "When did you take it?": three segments, each a title with its time under it (9:00 AM As scheduled, Just now 1:42 PM,
 * Other time Pick a time). At large text the segments stack so every label keeps one line.
 */
function WhenSegments({
  value,
  onChange,
  times,
  testID,
}: {
  value: TakenWhen;
  onChange: (next: TakenWhen) => void;
  times: { scheduled: string; now: string | null };
  testID: string;
}) {
  const { color: c } = useTheme();
  const stacked = useFontScale() > STACK_AT_FONT_SCALE;
  const options: { value: TakenWhen; title: string; sub: string | null }[] = [
    { value: 'scheduled', title: times.scheduled, sub: t('doseUpdate.asScheduled') },
    { value: 'now', title: t('doseUpdate.justNow'), sub: times.now },
    { value: 'other', title: t('doseUpdate.otherTime'), sub: t('doseUpdate.pickTime') },
  ];
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      style={[styles.segments, { backgroundColor: c.dose.upcoming.bg }, stacked && styles.segmentsStacked]}
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            testID={`${testID}-${o.value}`}
            accessibilityRole="radio"
            accessibilityLabel={o.sub ? `${o.title}, ${o.sub}` : o.title}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && { backgroundColor: c.bg.surface, borderColor: c.bg.divider, borderWidth: 1 }]}
          >
            <Text variant="callout" tabular style={[styles.segmentTitle, { color: selected ? c.text.primary : c.text.secondary }]}>
              {o.title}
            </Text>
            {o.sub ? (
              <Text variant="chip" tabular style={{ color: c.text.tertiary }}>
                {o.sub}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function DoseUpdateSheet({
  dose,
  nowMs,
  offline,
  formatTime,
  zone,
  onClose,
  onSave,
  initialDraft,
}: DoseUpdateSheetProps) {
  const { color: c } = useTheme();
  const [draft, setDraft] = useState<DoseUpdateDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notStarted, setNotStarted] = useState(false);

  // A new dose starts from an empty answer.
  useEffect(() => {
    setDraft({ ...(dose ? draftForDose(dose) : EMPTY_DRAFT), ...(initialDraft ?? {}) });
    setSaving(false);
    setFailed(false);
    // Only a new dose resets the answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dose ? `${dose.courseId}-${dose.scheduledDate}-${dose.scheduledTime}` : null]);

  if (!dose) return <BottomSheet visible={false} onClose={onClose}>{null}</BottomSheet>;

  const scheduledMs = Date.parse(dose.scheduledAt);
  const max = latestTakenTime(nowMs);
  const name = dose.nameAsWritten || t('today.unknownMedicine');
  const shown = zone ? shownDoseTime(dose, zone) : null;
  const time = shown ? shown.time : clock(dose.displayTime);
  const strength = (dose.strength ?? '').trim();
  const supplement = dose.kind === 'supplement';
  // DA-11: an Upcoming dose recorded early: taken now or skipped; no "As scheduled" time (it is still ahead), no Missed.
  const early = isAhead(dose, nowMs);
  // R2-N2: changing a dose already recorded as taken keeps its time (buildDoseUpdate), so the note says that time.
  const keptAt = early && dose.entry?.status === 'taken' ? (dose.entry.actualAt ?? null) : null;

  const choose = (choice: DoseChoice) => {
    setFailed(false);
    setDraft((d) => ({ ...d, choice }));
  };
  const setWhen = (when: TakenWhen) => {
    setFailed(false);
    setDraft((d) => ({
      ...d,
      when,
      // "Other time" starts at the scheduled time, never later than now.
      otherTime: when === 'other' ? (d.otherTime ?? new Date(Math.min(scheduledMs, max.getTime()))) : d.otherTime,
    }));
  };

  const ready = canSave(draft) && buildDoseUpdate(draft, dose, nowMs) !== null && !saving;
  // T3-29: a time after the phone's clock can't be saved; say so instead of a silent, disabled Save.
  const clockBehind = draft.choice === 'took' && canSave(draft) && buildDoseUpdate(draft, dose, nowMs) === null;
  // The wheel can't know the early window, so a time before it is said, not just refused.
  const beforeWindow = draft.choice === 'took' && draft.when === 'other' && draft.otherTime !== null && tooEarly(draft.otherTime.getTime(), dose);
  const save = async () => {
    const request = buildDoseUpdate(draft, dose, nowMs);
    if (!request) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(dose, request);
    } catch (e) {
      setNotStarted(e instanceof ApiError && e.code === 'COURSE_NOT_STARTED');
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('doseUpdate.title')}
      confirm={{
        label: saving ? t('doseUpdate.saving') : failed ? t('common.retry') : t('doseUpdate.save'),
        onPress: () => void save(),
        disabled: !ready,
      }}
      testID="dose-update"
    >
      <View style={styles.body}>
        {clockBehind ? (
          <Text variant="callout" style={{ color: c.text.error }} testID="dose-update-clock" accessibilityRole="alert">
            {t(beforeWindow ? 'doseUpdate.tooEarly' : 'doseUpdate.timeAhead')}
          </Text>
        ) : null}
        <GlassCard testID="dose-update-medicine">
          <View style={styles.medicine}>
            <View style={[styles.tile, { backgroundColor: supplement ? c.bg.tintTeal : c.bg.tintBlue }]}>
              <MedicineIcon form={medicineFormFor(dose.form)} supplement={supplement} size="md" color={supplement ? c.text.teal : c.action.blue} />
            </View>
            <View style={styles.medicineWords}>
              <Text variant="title3" style={{ color: c.text.primary }}>
                {name}
              </Text>
              <Text variant="callout" tabular style={{ color: c.text.secondary }}>
                {strength
                  ? t('doseUpdate.scheduled', { dose: strength, time: time })
                  : t('doseUpdate.scheduledNoDose', { time: time })}
              </Text>
            </View>
          </View>
        </GlassCard>

        {early ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="dose-update-early-note">
            {t('doseUpdate.earlyNote', { time })}
          </Text>
        ) : null}
        <Text variant="title2" style={{ color: c.text.primary }}>
          {t('doseUpdate.question')}
        </Text>
        <View style={styles.options} accessibilityRole="radiogroup">
          <RadioOptionRow
            testID="dose-update-took"
            label={t('doseUpdate.took')}
            selected={draft.choice === 'took'}
            onPress={() => choose('took')}
          />
          {/* The follow-up sits directly under the answer it belongs to (A-S07-01). */}
          {draft.choice === 'took' && early ? (
            <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="dose-update-early-now">
              {keptAt
                ? formatTime
                  ? t('doseUpdate.earlyKeptAt', { time: formatTime(new Date(keptAt)) })
                  : t('doseUpdate.earlyKept')
                : formatTime
                  ? t('doseUpdate.earlyNowAt', { time: formatTime(new Date(nowMs)) })
                  : t('doseUpdate.earlyNow')}
            </Text>
          ) : null}
          {draft.choice === 'took' && !early ? (
            <View style={styles.section} testID="dose-update-took-detail">
              <Overline>{t('doseUpdate.whenTitle')}</Overline>
              <WhenSegments
                testID="dose-update-when"
                value={draft.when}
                onChange={setWhen}
                times={{ scheduled: time, now: formatTime ? formatTime(new Date(nowMs)) : null }}
              />
              {draft.when === 'other' && draft.otherTime ? (
                <TimeWheel
                  testID="dose-update-wheel"
                  value={draft.otherTime}
                  max={max}
                  twelveHour
                  onChange={(next) => setDraft((d) => ({ ...d, otherTime: next }))}
                />
              ) : null}
            </View>
          ) : null}
          <RadioOptionRow
            testID="dose-update-skipped"
            label={t('doseUpdate.skipped')}
            detail={t('doseUpdate.skippedDetail')}
            selected={draft.choice === 'skipped'}
            onPress={() => choose('skipped')}
          />
          {draft.choice === 'skipped' ? (
            <View style={styles.section} testID="dose-update-skipped-detail">
              <Overline>{t('doseUpdate.reasonTitle')}</Overline>
              <ChipGroup
                testID="dose-update-reason"
                variant="soft"
                options={SKIP_REASONS.map((r) => ({ value: r.value, label: t(r.labelKey) }))}
                selected={draft.reason ? [draft.reason] : []}
                allowNone
                onChange={(next) => setDraft((d) => ({ ...d, reason: (next[0] as SkipReason | undefined) ?? null }))}
              />
            </View>
          ) : null}
          {early ? null : (
            <RadioOptionRow
              testID="dose-update-missed"
              label={t('doseUpdate.missed')}
              detail={t('doseUpdate.missedDetail')}
              selected={draft.choice === 'missed'}
              onPress={() => choose('missed')}
            />
          )}
        </View>

        {failed ? (
          <Text variant="callout" style={{ color: c.text.error }} testID="dose-update-failed" accessibilityRole="alert">
            {t(notStarted ? 'med.err.notStarted' : 'doseUpdate.failed')}
          </Text>
        ) : null}
        {offline ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="dose-update-offline">
            {t('edge.offlineSaved')}
          </Text>
        ) : null}

        <Text variant="caption" style={{ color: c.text.tertiary }} testID="dose-update-footnote">
          {t('doseUpdate.footnote')}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingVertical: space.md },
  options: { gap: space.sm },
  medicine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  medicineWords: { flex: 1, gap: 1 },
  tile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space.sm, paddingTop: space.xs, paddingBottom: space.sm },
  segments: { flexDirection: 'row', borderRadius: radius.input, padding: 3, gap: 2 },
  segmentsStacked: { flexDirection: 'column' },
  segment: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.input - 3,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: space.xs,
    paddingHorizontal: space.xs,
  },
  segmentTitle: { fontFamily: font.semibold },
});
