// 4B Set up tracking and 4E Review stop / Review pause (S-RX-04 §6, v1.1 §4). Both only fill in a
// draft; nothing is saved until 4D Confirm. On 4B the dose time slots start EMPTY: the prescribed
// timing ("after breakfast") is a hint beside the slot and is never turned into a clock time (D4).
// Reminders are a switch, off by default; delivery is a coming update (D6), so no permission is asked.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { DateField } from '../../design/components/Inputs/DateField';
import { FieldLabel } from '../../design/components/Inputs/FieldBox';
import { Switch } from '../../design/components/Inputs/Switch';
import { TextField } from '../../design/components/Inputs/TextField';
import { TimeField } from '../../design/components/Inputs/TimeField';
import type { Time24 } from '../../design/components/Inputs/time';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { Change, CourseRef, Decision, Line } from '../../services/reconcile/reconcile-types';
import { isoToPartial, partialToIso, shortDate, weekdayName } from '../medicines/medicineFormat';
import { amountAt, withAddedSlot, withAmount, withoutSlot, type ScheduleDraft } from '../medicines/scheduleModel';
import { TimeAmountField } from '../medicines/TimeAmountField';
import { formatDocumentDate, typeName } from '../reading/readingModel';
import type { DocumentType } from '../../services/records/reading-types';
import { dayPattern, draftEnd, draftLine, fromPrescription, lineTitle, timesLine, trackingMissing, verifiedValue } from './reconcileModel';
import { NextDosesPreview } from '../medicines/NextDosesPreview';
import { Stepperish } from '../medicines/ScheduleView';
import { ActionButton, FieldRow, Frame, Note } from './ReconcileParts';

// ---- 4B -----------------------------------------------------------------------------------------------------------

export interface SetupViewProps {
  line: Line;
  decision: Decision;
  draft: ScheduleDraft;
  onDraft: (next: ScheduleDraft) => void;
  today: string;
  /** The course a change or restart is about, as it is now. */
  existing: CourseRef | null;
  savedText: string;
  forLine: string;
  onBack: () => void;
  onAdd: () => void;
  /** Several lines as one medicine (T04-12): what each slot came from, and what is still missing. */
  combined?: { hints: string[]; missing: string | null };
}

const TITLE: Partial<Record<Decision, StringKey>> = {
  track: 'rx4.b.titleTrack',
  change: 'rx4.b.titleChange',
  restart: 'rx4.b.titleRestart',
  new_course: 'rx4.b.titleNewCourse',
};

type EndChoice = 'duration' | 'untilStopped' | 'onDate';

export function SetupView(p: SetupViewProps) {
  const { color: c } = useTheme();
  const { line, draft: d } = p;
  const [removed, setRemoved] = useState(0);
  const set = (patch: Partial<ScheduleDraft>) => p.onDraft({ ...d, ...patch });
  const whenNeeded = d.how === 'whenNeeded';
  const pattern = dayPattern(line.fields);
  const choose = pattern === 'choose';
  // M01: a weekly, alternate-day or unclear prescription starts with no pattern; Track stays off until one is chosen.
  const [showDays, setShowDays] = useState(d.how === 'weekdays' && d.weekdays.length > 0);
  const chosen: 'weekdays' | 'interval' | null = d.how === 'interval' ? 'interval' : d.how === 'weekdays' && (showDays || d.weekdays.length > 0) ? 'weekdays' : null;
  const missing = pattern === 'unsupported' ? t('rx4.b.unsupported') : choose && chosen === null ? t('rx4.b.needPattern') : (trackingMissing(d, p.today) ?? p.combined?.missing ?? null);
  const changing = p.decision === 'change' || p.decision === 'restart';
  const timing = verifiedValue(line.fields, 'timing');
  const freq = verifiedValue(line.fields, 'frequency');
  const prescribedEnd = verifiedValue(line.fields, 'duration');
  const endText = draftEnd(d);
  const hasPrescribedDuration = d.durationN !== '' && prescribedEnd !== null;
  const endChoice: EndChoice = d.endMode;
  const was = p.existing?.schedule ? (p.existing.schedule.asNeeded ? t('rx4.card.nowWhenNeeded') : timesLine(p.existing.schedule.times)) : '';
  const newText = draftLine(d);
  const startIso = partialToIso(d.start);
  const fields: Array<[StringKey, string]> = [
    ['rx4.b.field.name', line.name],
    ['rx4.b.field.strength', fromPrescription(line.fields, 'strength')],
    ['rx4.b.field.form', fromPrescription(line.fields, 'form')],
    ['rx4.b.field.route', fromPrescription(line.fields, 'route')],
    ['rx4.b.field.amount', fromPrescription(line.fields, 'amount')],
    ['rx4.b.field.frequency', fromPrescription(line.fields, 'frequency')],
    ['rx4.b.field.timing', fromPrescription(line.fields, 'timing')],
    ['rx4.b.field.duration', fromPrescription(line.fields, 'duration')],
    ['rx4.b.field.instructions', fromPrescription(line.fields, 'instructions')],
  ];
  const endOptions: { value: EndChoice; label: string }[] = [
    ...(hasPrescribedDuration && endText ? [{ value: 'duration' as const, label: t('rx4.b.endDuration', { duration: prescribedEnd as string, date: shortDate(endText, p.today) }) }] : []),
    { value: 'untilStopped', label: t('rx4.b.endNone') },
    { value: 'onDate', label: t('rx4.b.endOn') },
  ];
  return (
    <Frame
      title={t(TITLE[p.decision] ?? 'rx4.b.titleTrack')}
      onBack={p.onBack}
      saved={p.savedText}
      sub={lineTitle(line)}
      testID="rx4-setup"
      footer={
        <>
          {missing ? <Note testID="rx4-setup-missing" text={missing} /> : null}
          <ActionButton testID="rx4-setup-add" variant="primary" label={t('rx4.b.addToPlan')} disabled={missing !== null} onPress={p.onAdd} />
          <Text variant="caption" align="center" style={{ color: c.text.secondary }}>
            {t('rx4.b.nothingSaved')}
          </Text>
        </>
      }
    >
      <GlassCard testID="rx4-setup-from" style={styles.card}>
        <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('rx4.b.from')}
        </Text>
        {fields.map(([key, value]) => (
          <FieldRow key={key} label={t(key)} value={value} testID={`rx4-from-${key.split('.').pop()}`} />
        ))}
        {line.sourcePage ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="rx4-from-page">
            {t('rx4.b.source', { page: line.sourcePage })}
          </Text>
        ) : null}
      </GlassCard>

      {changing && was ? (
        <GlassCard testID="rx4-setup-strip" style={styles.card}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="rx4-setup-strip-text">
            {newText && startIso ? t('rx4.b.wasNow', { was, now: newText, date: shortDate(startIso, p.today) }) : t('rx4.b.was', { was })}
          </Text>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('rx4.b.historyStays')}
          </Text>
        </GlassCard>
      ) : null}

      <GlassCard testID="rx4-setup-yours" style={styles.card}>
        <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('rx4.b.yours')}
        </Text>
        <DateField testID="rx4-start" label={changing ? t('rx4.b.changesFrom') : t('rx4.b.start')} value={d.start} onChange={(start) => set({ start })} />

        {whenNeeded ? (
          <Note testID="rx4-asneeded" text={t('rx4.b.asNeeded')} />
        ) : (
          <View style={styles.gap} testID="rx4-times">
            <FieldLabel>{t('rx4.b.doseTimes')}</FieldLabel>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('rx4.b.timesNote')}
            </Text>
            {choose ? <Note testID="rx4-odd" icon="alert-circle-outline" tone="caution" text={t('rx4.b.oddFrequency', { freq: freq as string })} /> : null}
            {pattern === 'unsupported' ? <Note testID="rx4-unsupported" icon="alert-circle-outline" tone="caution" text={t('rx4.b.unsupportedWhy')} /> : null}
            {d.times.map((tm, i) => (
              <View key={`${removed}-${i}`} style={styles.slot}>
                <View style={styles.flex}>
                  <TimeField testID={`rx4-time-${i}`} label={t('rx4.b.doseN', { n: i + 1 })} value={tm} onChange={(v: Time24 | null) => set({ times: d.times.map((x, j) => (j === i ? v : x)) })} />
                  {p.combined ? (
                    <Text variant="caption" style={{ color: c.text.secondary }} testID={`rx4-hint-${i}`}>
                      {p.combined.hints[i] ?? ''}
                    </Text>
                  ) : timing ? (
                    <Text variant="caption" style={{ color: c.text.secondary }} testID={`rx4-hint-${i}`}>
                      {t('rx4.b.hint', { timing })}
                    </Text>
                  ) : null}
                  <TimeAmountField testID={`rx4-time-amount-${i}`} n={i + 1} value={amountAt(d, i)} onChange={(text) => set({ amounts: withAmount(d, i, text) })} helper={t('rx4.b.timeAmountHelper')} />
                </View>
                {d.times.length > 1 ? (
                  <Pressable
                    testID={`rx4-time-remove-${i}`}
                    accessibilityRole="button"
                    accessibilityLabel={t('rx4.b.removeTime', { n: i + 1 })}
                    onPress={() => {
                      setRemoved((r) => r + 1);
                      set(withoutSlot(d, i));
                    }}
                    style={styles.remove}
                  >
                    <Icon name="trash-outline" size="md" color={c.text.error} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {d.times.length < 12 ? <ActionButton testID="rx4-time-add" label={t('rx4.b.addTime')} onPress={() => set(withAddedSlot(d))} /> : null}
            {choose ? (
              <ChipGroup
                testID="rx4-pattern"
                label={t('rx4.b.pattern')}
                options={[
                  { value: 'weekdays', label: t('rx4.b.patternDays') },
                  { value: 'interval', label: t('med.m03.often.interval') },
                ]}
                selected={chosen ? [chosen] : []}
                onChange={(next) => {
                  const v = next[next.length - 1];
                  if (v === 'interval') set({ how: 'interval' });
                  else if (v === 'weekdays') {
                    setShowDays(true);
                    set({ how: 'weekdays' });
                  }
                }}
              />
            ) : null}
            {chosen === 'interval' ? (
              <Stepperish testID="rx4-interval" value={d.intervalDays} min={2} max={30} label={t('med.m03.often.days')} onChange={(n) => set({ intervalDays: n })} />
            ) : null}
            {!choose || chosen === 'weekdays' ? (
              <ChipGroup
                testID="rx4-days"
                label={choose ? t('rx4.b.days') : `${t('rx4.b.days')} · ${t('rx4.b.daysNote')}`}
                multi
                options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: weekdayName(n) }))}
                selected={d.weekdays.map(String)}
                onChange={(next) => {
                  const days = next.map(Number).sort();
                  // Only a prescription that says daily (or nothing unusual) may fall back to every day.
                  set({ weekdays: days, how: days.length > 0 || choose ? 'weekdays' : 'daily' });
                }}
              />
            ) : null}
          </View>
        )}

        {whenNeeded ? null : (
          <View style={styles.gap} testID="rx4-end">
            <ChipGroup
              testID="rx4-end-choice"
              label={t('rx4.b.end')}
              options={endOptions}
              selected={[endChoice]}
              onChange={(next) => {
                const v = (next[0] as EndChoice | undefined) ?? 'untilStopped';
                set({ endMode: v });
              }}
            />
            {endChoice === 'onDate' ? <DateField testID="rx4-end-date" label={t('rx4.b.endDate')} value={d.endDate} onChange={(endDate) => set({ endDate })} /> : null}
          </View>
        )}

        {whenNeeded || pattern === 'unsupported' ? null : <NextDosesPreview draft={d} today={p.today} testID="rx4-next-doses" />}

        <Switch
          testID="rx4-reminders"
          label={t('rx4.b.reminders')}
          value={whenNeeded ? false : d.remindersOn}
          disabled={whenNeeded}
          onValueChange={(remindersOn) => set({ remindersOn })}
          helper={d.remindersOn && !whenNeeded ? t('med.m03.remindersOnHelper') : t('rx4.b.remindersOffHelper')}
        />
        <Note testID="rx4-reminders-note" text={t('rx4.b.remindersNote')} />
      </GlassCard>
    </Frame>
  );
}

// ---- 4E -----------------------------------------------------------------------------------------------------------

export interface StopViewProps {
  change: Change;
  mode: 'stop' | 'pause';
  /** The medicine the instruction is about (the matched one, or the one the person picked). */
  course: CourseRef | null;
  fromDate: string;
  reason: string;
  today: string;
  documentType: string | null;
  savedText: string;
  forLine: string;
  onFromDate: (iso: string) => void;
  onReason: (text: string) => void;
  onBack: () => void;
  onAdd: () => void;
}

export function StopView(p: StopViewProps) {
  const { color: c } = useTheme();
  const name = p.course?.nameAsWritten ?? p.change.medicineAsWritten;
  const stop = p.mode === 'stop';
  const future = p.fromDate > p.today;
  const source = `${typeName((p.documentType ?? 'prescription') as DocumentType)}${p.change.documentDate ? ` · ${formatDocumentDate(p.change.documentDate) ?? ''}` : ''}`;
  const will: StringKey[] = stop ? ['rx4.e.stop1', 'rx4.e.stop2', 'rx4.e.stop3', 'rx4.e.stop4'] : ['rx4.e.pause1', 'rx4.e.pause2', 'rx4.e.pause3'];
  return (
    <Frame
      title={t(stop ? 'rx4.e.stopTitle' : 'rx4.e.pauseTitle', { name })}
      onBack={p.onBack}
      saved={p.savedText}
      sub={p.forLine}
      testID="rx4-stopview"
      footer={
        <>
          {future ? <Note testID="rx4-stop-baddate" tone="error" text={t('rx4.e.badDate')} /> : null}
          <ActionButton testID="rx4-stop-add" variant="primary" label={t('rx4.e.addToPlan')} disabled={future} onPress={p.onAdd} />
          <Text variant="caption" align="center" style={{ color: c.text.secondary }}>
            {t('rx4.b.nothingSaved')}
          </Text>
        </>
      }
    >
      <GlassCard testID="rx4-stop-says" style={styles.card}>
        <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('rx4.e.says')}
        </Text>
        <Text variant="body" style={{ color: c.text.primary }}>
          {t('rx4.chg.source', { instruction: p.change.instruction, source })}
        </Text>
        {p.change.sourcePage ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('rx4.b.source', { page: p.change.sourcePage })}
          </Text>
        ) : null}
      </GlassCard>
      <GlassCard testID="rx4-stop-will" style={styles.card}>
        <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('rx4.e.will')}
        </Text>
        {will.map((k) => (
          <Note key={k} icon="checkmark-circle-outline" text={t(k, { name })} />
        ))}
      </GlassCard>
      <GlassCard style={styles.card}>
        {stop ? (
          <>
            <DateField testID="rx4-stop-from" label={t('rx4.e.from')} value={isoToPartial(p.fromDate)} onChange={(v) => p.onFromDate(partialToIso(v) ?? p.today)} />
            {p.change.documentDate ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="rx4-stop-hint">
                {t('rx4.e.hintDate', { date: shortDate(p.change.documentDate, p.today) })}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            <FieldRow label={t('rx4.e.from')} value={t('med.when.today')} testID="rx4-pause-from" />
            <Note testID="rx4-pause-condition" text={t('rx4.e.condition', { instruction: p.change.instruction })} />
          </>
        )}
        <TextField testID="rx4-stop-reason" label={t('rx4.e.reason')} value={p.reason} onChangeText={p.onReason} maxLength={500} />
      </GlassCard>
    </Frame>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  gap: { gap: space.sm },
  flex: { flex: 1 },
  slot: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  remove: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
