// M03 Schedule a Medicine or Supplement: three pages (Medicine, Schedule, Review), the How often and
// End date sheets, and the discard dialog. A view: the container owns the draft and the save.
// Nothing is pre-filled that the person did not choose: dose times start empty (B1, D5), the
// "every few hours" from and to start empty. The reminders switch starts on; permission is asked at Confirm. The reaction
// warning for a recorded reaction is Phase 7; `reactionSlot` is its hook and is empty here.
import { useCrampedRow } from '../../design/useFontScale';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { KeyboardAvoider } from '../../design/components/Containers/KeyboardAvoider';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Button } from '../../design/components/Actions/Button';
import { Accordion } from '../../design/components/Containers/Accordion';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard, PrimaryButton, RadioOptionRow, TimeWheel } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Checkbox } from '../../design/components/Inputs/Checkbox';
import { DateField } from '../../design/components/Inputs/DateField';
import { MultilineField } from '../../design/components/Inputs/MultilineField';
import { SelectSheet } from '../../design/components/Inputs/SelectSheet';
import { Switch } from '../../design/components/Inputs/Switch';
import { TextField } from '../../design/components/Inputs/TextField';
import { TimeField } from '../../design/components/Inputs/TimeField';
import { FieldLabel } from '../../design/components/Inputs/FieldBox';
import { fieldLayout } from '../../design/components/Inputs/inputStyle';
import type { Time24 } from '../../design/components/Inputs/time';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { FoodTiming, Kind } from '../../services/medicines/medicine-types';
import { partialToIso, clock } from './medicineFormat';
import { ReminderStateLine } from '../notifications/ReminderStateLine';
import { NextDosesPreview } from './NextDosesPreview';
import { LabelledSteps, NoteCard, PageHeader, PinnedFooter, partStyles } from './MedicineParts';
import { TimeAmountField } from './TimeAmountField';
import {
  FORMS,
  SPECIALS,
  UNITS,
  amountAt,
  amountNeedsUnit,
  amountOk,
  unitAfterForm,
  unitChoicesForForm,
  amountText,
  endIso,
  endValue,
  hoursTimes,
  howOftenValue,
  instructionsText,
  missingText,
  page1Missing,
  page2Missing,
  startEndValue,
  timeToHhmm,
  timesValue,
  scheduleTimesOf,
  nextDoses,
  unitLabel,
  withAddedSlot,
  withAmount,
  withoutSlot,
  type DurationUnit,
  type EndMode,
  type FormKey,
  type HowOften,
  type ScheduleDraft,
  type SpecialKey,
  type UnitKey,
} from './scheduleModel';

export type SchedulePage = 1 | 2 | 3;

/** What the same-name check found on the Review page. */
export type DuplicateCheck =
  | { kind: 'checking' }
  | { kind: 'none' }
  | { kind: 'failed' }
  | { kind: 'found'; status: string; courseId: string }
  /** An active medicine with the same name, form and strength: the person chooses (M03). */
  | { kind: 'match'; status: string; courseId: string; addTimeBlocked: string | null };

/** The person's answer to a duplicate, and what it blocks. Owned by the container. */
export interface DuplicateGate {
  choice: 'addTime' | 'separate' | null;
  onChoice: (c: 'addTime' | 'separate') => void;
  /** The comparison failed: the person ticks to add anyway. */
  ack: boolean;
  onAck: (v: boolean) => void;
  onRetry: () => void;
}

export interface ScheduleViewProps {
  page: SchedulePage;
  draft: ScheduleDraft;
  onDraft: (next: ScheduleDraft) => void;
  today: string;
  firstName: string;
  mode: 'add' | 'edit' | 'new' | 'start';
  /** Edit Schedule keeps the course's details: page 1 is skipped. */
  onPage: (page: SchedulePage) => void;
  onBack: () => void;
  onConfirm: () => void;
  saving: boolean;
  saveFailed: string | null;
  offline: boolean;
  duplicate: DuplicateCheck;
  onViewDuplicate: (courseId: string) => void;
  dupGate?: DuplicateGate;
  /** Phase 7 hook: the reaction warning for a recorded reaction. Always null in this phase. */
  reactionSlot?: React.ReactNode;
  /** The phone has not been asked for notification permission yet: say that Confirm may ask. */
  askPermissionNote?: boolean;
  /** M03-OD-1 v1.1: the "I’ve checked with my doctor or pharmacist" tick, only for a match that is not a side effect. Null otherwise. */
  reactionTick?: { checked: boolean; onChange: (next: boolean) => void } | null;
  /** D15: the "Updated on another device" banner and its refresh sheet (Edit Schedule only). */
  changedSlot?: React.ReactNode;
  howOpen: boolean;
  onOpenHow: () => void;
  onCloseHow: () => void;
  endOpen: boolean;
  onOpenEnd: () => void;
  onCloseEnd: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

const stepNames = () => [t('med.m03.step.medicine'), t('med.m03.step.schedule'), t('med.m03.step.review')];

/** Confirm waits while a duplicate is unresolved: checking, a choice not made yet, or a failed check not accepted (M03). */
function dupBlocked(p: ScheduleViewProps): boolean {
  if (p.mode !== 'add') return false;
  if (p.duplicate.kind === 'checking') return true;
  if (p.duplicate.kind === 'match') return !p.dupGate || p.dupGate.choice === null;
  if (p.duplicate.kind === 'failed') return !p.dupGate || !p.dupGate.ack;
  return false;
}

function DuplicateChoice({ dup, name, gate, onView }: { dup: Extract<DuplicateCheck, { kind: 'match' }>; name: string; gate: DuplicateGate; onView: (id: string) => void }) {
  const { color: c } = useTheme();
  const blocked = dup.addTimeBlocked;
  const options: { key: 'addTime' | 'separate'; label: string; hint: string; disabled: boolean }[] = [
    { key: 'addTime', label: t('med.m03.dup.addTime'), hint: blocked ?? t('med.m03.dup.addTimeHint'), disabled: blocked !== null },
    { key: 'separate', label: t('med.m03.dup.separate'), hint: t('med.m03.dup.separateHint'), disabled: false },
  ];
  return (
    <View testID="med-dup-match" style={styles.gap2}>
      <NoteCard
        tone="caution"
        icon="information-circle-outline"
        title={t('med.m03.dup.matchTitle', { name })}
        body={`${dup.status} · ${t('med.m03.dup.matchBody')}`}
        action={{ label: t('med.m03.dup.view'), onPress: () => onView(dup.courseId), testID: 'med-dup-view' }}
      />
      {options.map((o) => {
        const selected = gate.choice === o.key;
        return (
          <Pressable
            key={o.key}
            testID={`med-dup-choice-${o.key}`}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityHint={o.hint}
            accessibilityState={{ selected, disabled: o.disabled }}
            disabled={o.disabled}
            onPress={() => gate.onChoice(o.key)}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 48, padding: space.md, borderRadius: radius.input, borderWidth: 1.5, borderColor: selected ? c.action.blue : c.bg.fieldEdge, opacity: o.disabled ? 0.7 : 1 }}
          >
            <Icon name={selected ? 'radio-button-on' : 'radio-button-off'} size="md" color={selected ? c.action.blue : c.text.secondary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {o.label}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }} testID={`med-dup-hint-${o.key}`}>
                {o.hint}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {gate.choice === null ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="med-dup-choose">
          {t('med.m03.dup.chooseFirst')}
        </Text>
      ) : null}
    </View>
  );
}

export function ScheduleView(p: ScheduleViewProps) {
  const title = p.mode === 'edit' ? t('med.m03.titleEdit') : p.mode === 'start' ? (p.page === 3 ? t('med.m03.reviewStartTitle', { name: p.draft.name.trim() }) : t('med.m03.titleStart')) : p.mode === 'new' ? t('med.m03.titleNew') : p.page === 3 ? t('med.m03.reviewTitle') : t('med.m03.title');
  return (
    <KeyboardAvoider style={partStyles.fill} testID={`med-m03-page${p.page}`}>
      <PageHeader title={title} onBack={p.onBack} />
      <View style={styles.stepper}>
        <LabelledSteps testID="med-m03-steps" steps={stepNames()} current={p.page - 1} />
      </View>
      {/* One scroll view per page (the key): each step opens at its top, not where the last one was left. */}
      <ScrollView key={p.page} testID="med-m03-scroll" style={partStyles.fill} contentContainerStyle={[partStyles.page, styles.tight]} keyboardShouldPersistTaps="handled">
        {p.page === 1 ? <Page1 {...p} /> : p.page === 2 ? <Page2 {...p} /> : <Page3 {...p} />}
      </ScrollView>
      {p.page === 1 ? <Page1Footer {...p} /> : p.page === 2 ? <Page2Footer {...p} /> : <Page3Footer {...p} />}
      <HowOftenSheet {...p} />
      <EndSheet {...p} />
      <Dialog
        visible={p.discardOpen}
        title={t('med.m03.discard.title')}
        body={t('med.m03.discard.body')}
        primaryLabel={t('med.m03.discard.confirm')}
        onPrimary={p.onDiscard}
        secondaryLabel={t('med.m03.discard.keep')}
        onSecondary={p.onKeepEditing}
        destructive
        onClose={p.onKeepEditing}
        testID="med-m03-discard"
      />
    </KeyboardAvoider>
  );
}

export function ForLine({ firstName }: { firstName: string }) {
  const { color: c } = useTheme();
  const { isManaged } = useCurrentProfile();
  return (
    <View style={styles.gap2}>
      <View style={[styles.forRow, { backgroundColor: c.dose.upcoming.bg }]}>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('med.f.for')}
        </Text>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="med-for">
          {isManaged ? firstName : t('med.f.forYou', { name: firstName })}
        </Text>
      </View>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('med.f.requiredNote')}
      </Text>
    </View>
  );
}

// ---- Page 1 ----------------------------------------------------------------------------------------

function Page1(p: ScheduleViewProps) {
  // T09-05: side by side on a 320 dp phone, "Select form" was cut.
  const stacked = useCrampedRow();
  const d = p.draft;
  const set = (patch: Partial<ScheduleDraft>) => p.onDraft({ ...d, ...patch });
  return (
    <>
      <ForLine firstName={p.firstName} />
      <ChipGroup
        testID="med-kind"
        label={t('med.f.kind')}
        variant="solid"
        options={[
          { value: 'medicine', label: t('med.f.medicine'), icon: (color) => <MedicineIcon form="tablet" size="sm" color={color} /> },
          { value: 'supplement', label: t('med.f.supplement'), icon: (color) => <MedicineIcon form="tablet" supplement size="sm" color={color} /> },
        ]}
        selected={d.kind ? [d.kind] : []}
        onChange={(next) => next[0] && set({ kind: next[0] as Kind })}
      />
      <TextField
        testID="med-name"
        label={t('med.f.name')}
        value={d.name}
        onChangeText={(name) => set({ name })}
        placeholder={t('med.f.namePlaceholder')}
        leadingIcon="search"
        maxLength={200}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {p.reactionSlot ?? null}
      <View testID="med-strength-form" style={[styles.pair, stacked && styles.pairStacked]}>
        <View style={stacked ? null : styles.fill}>
          <TextField testID="med-strength" label={t('med.f.strength')} value={d.strength} onChangeText={(strength) => set({ strength })} placeholder={t('med.f.strengthHelper')} maxLength={100} />
        </View>
        <View style={stacked ? null : styles.fill}>
          <SelectSheet
            testID="med-form"
            label={t('med.f.form')}
            title={t('med.f.formTitle')}
            placeholder={t('med.f.formPlaceholder')}
            options={FORMS.map((f) => ({ value: f, label: t(`med.form.${f}` as StringKey) }))}
            value={d.form}
            onChange={(form) => set({ form: form as FormKey, unit: unitAfterForm(d.unit, d.form, form as FormKey) })}
          />
        </View>
      </View>
      <AmountField draft={d} form={d.form} onChange={(amount, unit) => set({ amount, unit })} />
    </>
  );
}

function Page1Footer(p: ScheduleViewProps) {
  const missing = missingText(page1Missing(p.draft));
  return (
    <PinnedFooter hintTestID="med-m03-missing" hint={missing}>
      <PrimaryButton testID="med-m03-next" label={t('med.m03.nextSchedule')} onPress={() => p.onPage(2)} disabled={missing !== null} />
    </PinnedFooter>
  );
}

export function AmountField({
  draft,
  form = null,
  onChange,
  required = true,
}: {
  draft: { amount: string; unit: UnitKey | null };
  form?: FormKey | null;
  onChange: (amount: string, unit: UnitKey | null) => void;
  required?: boolean;
}) {
  const { color: c } = useTheme();
  const [showAll, setShowAll] = useState(false);
  const choices = unitChoicesForForm(form);
  // A form with one unit that is already chosen needs no second question: the unit sits in the box, with Change unit.
  const settled = !showAll && choices.length === 1 && draft.unit === choices[0];
  const shown = showAll || (draft.unit !== null && !choices.includes(draft.unit)) ? UNITS : choices;
  const typed = draft.amount.trim() !== '';
  const needsUnit = typed && amountNeedsUnit(draft);
  return (
    <View testID="med-amount" style={styles.gap2}>
      <TextField
        testID="med-amount-field"
        label={required ? t('med.f.amount') : t('med.f.amountOptional')}
        value={draft.amount}
        onChangeText={(text) => onChange(text, draft.unit)}
        keyboardType="decimal-pad"
        maxLength={40}
        helper={needsUnit ? t('med.f.pickUnit') : undefined}
        error={typed && !needsUnit && !amountOk(draft) ? t('med.f.amountInvalid') : undefined}
        trailing={
          settled ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="med-amount-suffix">
              {unitLabel(draft.unit as UnitKey)}
            </Text>
          ) : undefined
        }
      />
      {settled ? (
        <Button testID="med-amount-unit-change" label={t('med.f.changeUnit')} variant="text" onPress={() => setShowAll(true)} />
      ) : (
        <ChipGroup
          testID="med-amount-unit"
          label={t('input.unit')}
          columns={3}
          options={shown.map((u) => ({ value: unitLabel(u), label: unitLabel(u) }))}
          selected={draft.unit ? [unitLabel(draft.unit)] : []}
          allowNone
          onChange={(next) => onChange(draft.amount, UNITS.find((u) => unitLabel(u) === next[0]) ?? null)}
        />
      )}
      {!settled && shown.length < UNITS.length ? <Button testID="med-amount-unit-more" label={t('med.f.changeUnit')} variant="text" onPress={() => setShowAll(true)} /> : null}
    </View>
  );
}

// ---- Page 2 ----------------------------------------------------------------------------------------

function Page2(p: ScheduleViewProps) {
  const { color: c } = useTheme();
  const d = p.draft;
  const set = (patch: Partial<ScheduleDraft>) => p.onDraft({ ...d, ...patch });
  const [removed, setRemoved] = useState(0);
  const whenNeeded = d.how === 'whenNeeded';
  // T03-03: a medicine already being taken may start in the past. An edit starts from today or later.
  const key = page2Missing(d, p.today, { pastStartAllowed: p.mode !== 'edit' });
  const startsPast = p.mode !== 'edit' && !whenNeeded && (partialToIso(d.start) ?? p.today) < p.today;
  const missing = missingText(key);
  const hourTimes = d.how === 'hours' ? hoursTimes(d) : null;

  return (
    <>
      <View style={styles.gap2}>
        <FieldLabel>{t('med.m03.howOften')}</FieldLabel>
        <ValueRow testID="med-howoften" value={howOftenValue(d)} onPress={p.onOpenHow} />
        {hourTimes ? (
          <Text variant="caption" tabular style={{ color: c.text.secondary }} testID="med-hours-example">
            {hourTimes.map(clock).join(' · ')}
          </Text>
        ) : null}
      </View>

      {whenNeeded ? null : d.how === 'hours' ? null : (
        <View style={styles.gap2} testID="med-times">
          <FieldLabel>{t('med.m03.times')}</FieldLabel>
          {d.times.map((tm, i) => (
            <View key={`${removed}-${i}`} style={styles.timeRow}>
              <View style={styles.fill}>
                <TimePickRow
                  testID={`med-time-${i}`}
                  n={i + 1}
                  value={tm}
                  onChange={(v) => set({ times: d.times.map((x, j) => (j === i ? v : x)) })}
                />
                <TimeAmountField testID={`med-time-amount-${i}`} n={i + 1} value={amountAt(d, i)} fallback={amountOk(d) ? amountText(d) : undefined} onChange={(text) => set({ amounts: withAmount(d, i, text) })} />
              </View>
              {d.times.length > 1 ? (
                <Pressable
                  testID={`med-time-remove-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('med.m03.removeTime', { n: i + 1 })}
                  onPress={() => {
                    setRemoved((r) => r + 1);
                    set(withoutSlot(d, i));
                  }}
                  style={styles.removeTime}
                >
                  <Icon name="trash-outline" size="md" color={c.text.secondary} />
                </Pressable>
              ) : null}
            </View>
          ))}
          {d.times.length < 12 ? <Button testID="med-time-add" label={t('med.m03.addTime')} variant="text" onPress={() => set(withAddedSlot(d))} /> : null}
        </View>
      )}

      <ChipGroup
        testID="med-food"
        label={t('med.m03.food')}
        options={(['BEFORE_FOOD', 'WITH_FOOD', 'AFTER_FOOD', 'ANY_TIME'] as FoodTiming[]).map((f) => ({ value: f, label: t(`med.m03.food.${f}` as StringKey) }))}
        selected={d.food ? [d.food] : []}
        allowNone
        onChange={(next) => set({ food: (next[0] as FoodTiming | undefined) ?? null })}
      />

      <View style={styles.gap2}>
        <ChipGroup
          testID="med-special"
          label={t('med.m03.special')}
          multi
          options={SPECIALS.map((s) => ({ value: s, label: t(`med.m03.special.${s}` as StringKey) }))}
          selected={d.specials}
          onChange={(next) => set({ specials: next as SpecialKey[] })}
        />
        <TextField testID="med-special-text" label={t('med.m03.specialOwn')} value={d.specialText} onChangeText={(specialText) => set({ specialText })} helper={t('med.m03.specialOwnHelper')} maxLength={400} />
      </View>

      <DateField testID="med-start" label={t('med.m03.start')} value={d.start} onChange={(start) => set({ start })} helper={key === 'startPast' ? t('med.m03.start.past') : startsPast ? t('med.m03.start.earlier') : undefined} />

      {whenNeeded ? null : (
        <View style={styles.gap2}>
          <FieldLabel>{t('med.m03.end')}</FieldLabel>
          <ValueRow testID="med-end" value={endValue(d, p.today)} onPress={p.onOpenEnd} />
          {key === 'endBeforeStart' ? (
            <Text variant="caption" tone="danger">
              {t('med.m03.end.beforeStart')}
            </Text>
          ) : null}
        </View>
      )}

      {whenNeeded ? null : (
        <View style={styles.gap2}>
          <Switch
            testID="med-reminders"
            label={t('med.m03.reminders')}
            value={d.remindersOn}
            onValueChange={(remindersOn) => set({ remindersOn })}
            helper={d.remindersOn ? t('med.m03.remindersOnHelper') : t('med.m03.remindersOff')}
          />
          <Text variant="caption" style={{ color: c.text.secondary }} testID="med-reminders-note">
            {t('med.m03.remindersNote')}
          </Text>
          {d.remindersOn && p.askPermissionNote ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="med-permission-note">
              {t('med.m03.permissionNote')}
            </Text>
          ) : null}
        </View>
      )}

    </>
  );
}

function Page2Footer(p: ScheduleViewProps) {
  const missing = missingText(page2Missing(p.draft, p.today, { pastStartAllowed: p.mode !== 'edit' }));
  return (
    <PinnedFooter hintTestID="med-m03-missing" hint={missing} back={p.mode === 'edit' || p.mode === 'start' ? undefined : { label: t('med.m03.back'), onPress: () => p.onPage(1), testID: 'med-m03-back' }}>
      <PrimaryButton testID="med-m03-next" label={t('med.m03.nextReview')} onPress={() => p.onPage(3)} disabled={missing !== null} />
    </PinnedFooter>
  );
}

/** A time slot as the board draws it: a clock icon and "9:00 AM", or a dashed "Pick a time". It opens the wheel; nothing is set until Done (B1: never pre-filled). */
export function TimePickRow({ value, onChange, n, label: fieldLabel, testID }: { value: Time24 | null; onChange: (v: Time24) => void; n: number; label?: string; testID: string }) {
  const name = fieldLabel ?? t('med.m03.timeN', { n });
  const { color: c } = useTheme();
  const [open, setOpen] = useState(false);
  const [wheel, setWheel] = useState(() => new Date(2026, 0, 1, 9, 0));
  const label = value ? clock(timeToHhmm(value)) : t('med.m03.pickTime');
  const openWheel = () => {
    setWheel(new Date(2026, 0, 1, value ? value.hour : 9, value ? value.minute : 0));
    setOpen(true);
  };
  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${name}: ${label}`}
        onPress={openWheel}
        style={({ pressed }) => [styles.timePick, { borderColor: value ? c.text.tertiary : c.bg.divider, borderStyle: value ? 'solid' : 'dashed', backgroundColor: c.bg.glass }, pressed && partStyles.dim]}
      >
        <Icon name="time-outline" size="md" color={value ? c.text.primary : c.text.tertiary} />
        <Text variant="body" tabular style={{ color: value ? c.text.primary : c.text.tertiary }} testID={`${testID}-value`}>
          {label}
        </Text>
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={name} testID={`${testID}-sheet`}>
        <View style={styles.sheetBody}>
          <TimeWheel testID={`${testID}-wheel`} twelveHour value={wheel} onChange={setWheel} />
          <PrimaryButton
            testID={`${testID}-done`}
            label={t('med.m03.often.apply')}
            onPress={() => {
              onChange({ hour: wheel.getHours(), minute: wheel.getMinutes() });
              setOpen(false);
            }}
          />
        </View>
      </BottomSheet>
    </>
  );
}

function ValueRow({ value, onPress, testID }: { value: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={value}
      onPress={onPress}
      style={({ pressed }) => [styles.valueRow, { borderColor: c.text.tertiary, backgroundColor: c.bg.glass }, pressed && partStyles.dim]}
    >
      <Text variant="body" style={{ color: c.text.primary, flex: 1 }}>
        {value}
      </Text>
      <Icon name="chevron-forward" size="md" color={c.text.secondary} />
    </Pressable>
  );
}

// ---- Page 3 ----------------------------------------------------------------------------------------

function Page3(p: ScheduleViewProps) {
  const { color: c } = useTheme();
  const d = p.draft;
  const row = (label: string, value: string, page: SchedulePage, id: string) => (
    <Pressable
      key={id}
      testID={`med-sum-${id}`}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. ${t('med.m03.sum.edit', { field: label })}`}
      onPress={() => p.onPage(page)}
      style={({ pressed }) => [styles.sumRow, pressed && partStyles.dim]}
    >
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <Text variant="callout" tabular style={{ color: c.text.primary, flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </Pressable>
  );
  const meta = [d.form ? t(`med.form.${d.form}` as StringKey) : '', d.strength.trim(), d.kind === 'supplement' ? t('med.f.supplement') : t('med.f.medicine')].filter(Boolean).join(' · ');
  const instructions = instructionsText(d);
  return (
    <>
      {/* DA-14: a recorded reaction is the first thing on Review, above the summary and the duplicate note, with its tick. */}
      {p.reactionSlot || p.reactionTick ? (
        <View testID="med-reaction-top" style={styles.gap2}>
          {p.reactionSlot ?? null}
          {p.reactionTick ? <Checkbox testID="med-reaction-tick" label={t('med.m03.reactionTick')} checked={p.reactionTick.checked} onChange={p.reactionTick.onChange} /> : null}
        </View>
      ) : null}
      <GlassCard testID="med-summary" padding={0}>
        <View style={styles.sumHead}>
          <View style={[styles.sumTile, { backgroundColor: d.kind === 'supplement' ? c.bg.tintTeal : c.bg.tintBlue }]}>
            <MedicineIcon form="tablet" supplement={d.kind === 'supplement'} size="md" color={d.kind === 'supplement' ? c.text.teal : c.action.blue} />
          </View>
          <View style={styles.fill}>
            <Text variant="title3" style={{ color: c.text.primary }} testID="med-sum-name">
              {d.name.trim()}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {meta}
            </Text>
          </View>
        </View>
        {p.mode === 'edit' || p.mode === 'start' ? null : row(t('med.m03.sum.amount'), amountText(d), 1, 'amount')}
        {row(t('med.m03.sum.often'), howOftenValue(d), 2, 'often')}
        {row(t('med.m03.sum.times'), timesValue(d), 2, 'times')}
        {d.food ? row(t('med.m03.sum.food'), t(`med.m03.food.${d.food}` as StringKey), 2, 'food') : null}
        {instructions ? row(t('med.m03.sum.instructions'), instructions, 2, 'instructions') : null}
        {row(t('med.m03.sum.startEnd'), startEndValue(d, p.today), 2, 'startend')}
        {row(t('med.m03.sum.reminders'), d.remindersOn && d.how !== 'whenNeeded' ? t('med.m03.sum.remindersOn') : t('med.m03.sum.remindersOff'), 2, 'reminders')}
        {d.how === 'whenNeeded' ? null : (
          <View style={styles.sumNote}>
            <ReminderStateLine testID="med-reminder-state" remindersOn={d.remindersOn} times={scheduleTimesOf(d)} doses={nextDoses(d, p.today, 10)} today={p.today} />
          </View>
        )}
      </GlassCard>
      <NextDosesPreview draft={d} today={p.today} testID="med-next-doses" />

      {p.mode === 'add' ? (
        p.duplicate.kind === 'none' ? (
          <NoteCard testID="med-dup-none" tone="plain" icon="information-circle-outline" title={t('med.m03.dup.none')} body={t('med.m03.dup.noneBody')} />
        ) : p.duplicate.kind === 'found' ? (
          <NoteCard
            testID="med-dup-found"
            tone="caution"
            icon="information-circle-outline"
            title={t('med.m03.dup.some', { name: d.name.trim() })}
            body={t('med.m03.dup.someBody', { status: p.duplicate.status })}
            action={{ label: t('med.m03.dup.view'), onPress: () => p.onViewDuplicate((p.duplicate as { courseId: string }).courseId), testID: 'med-dup-view' }}
          />
        ) : p.duplicate.kind === 'match' && p.dupGate ? (
          <DuplicateChoice dup={p.duplicate} name={d.name.trim()} gate={p.dupGate} onView={p.onViewDuplicate} />
        ) : p.duplicate.kind === 'failed' ? (
          <View style={styles.gap2}>
            <NoteCard testID="med-dup-failed" tone="caution" icon="alert-circle-outline" title={t('med.m03.dup.failed')} action={{ label: t('med.m03.dup.failedRetry'), onPress: () => p.dupGate?.onRetry(), testID: 'med-dup-retry' }} />
            {p.dupGate ? <Checkbox testID="med-dup-ack" label={t('med.m03.dup.failedTick')} checked={p.dupGate.ack} onChange={p.dupGate.onAck} /> : null}
          </View>
        ) : (
          <NoteCard testID="med-dup-checking" icon="time-outline" title={t('med.m03.dup.checking')} />
        )
      ) : null}

      {p.changedSlot ?? null}

      {p.mode === 'edit' || p.mode === 'start' ? null : (
        <Accordion testID="med-additional" title={t('med.m03.details')}>
          <View style={styles.gap2}>
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('med.m03.detailsHelp')}
            </Text>
            <MultilineField testID="med-notes" label={t('med.f.notes')} value={d.notes} onChangeText={(notes) => p.onDraft({ ...d, notes })} maxLength={1000} helper={t('med.f.notesHelper')} />
          </View>
        </Accordion>
      )}

      {p.saveFailed ? (
        <Text variant="callout" style={{ color: c.text.error }} testID="med-m03-failed" accessibilityRole="alert">
          {p.saveFailed}
        </Text>
      ) : null}
      {p.offline ? (
        <Text variant="callout" style={{ color: c.text.secondary }} testID="med-m03-offline">
          {t('med.m03.offline')}
        </Text>
      ) : null}
      {p.mode === 'edit' ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('med.m03.editNote')}
        </Text>
      ) : p.mode === 'new' ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('med.m03.newNote')}
        </Text>
      ) : p.mode === 'start' ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="med-start-note">
          {t('med.m03.startNote')}
        </Text>
      ) : null}
    </>
  );
}

/** DA-14: why Confirm is off, said beside the button. Null when nothing blocks it (or only saving/offline, said elsewhere). */
export function confirmBlockedReason(p: Pick<ScheduleViewProps, 'mode' | 'reactionTick' | 'duplicate' | 'dupGate'>): string | null {
  if (p.reactionTick && !p.reactionTick.checked) return t('med.m03.reactionTickFirst');
  if (p.mode !== 'add') return null;
  if (p.duplicate.kind === 'checking') return t('med.m03.dup.checking');
  if (p.duplicate.kind === 'match' && (!p.dupGate || p.dupGate.choice === null)) return t('med.m03.dup.chooseFirst');
  if (p.duplicate.kind === 'failed' && (!p.dupGate || !p.dupGate.ack)) return t('med.m03.dup.failedTickFirst');
  return null;
}

function Page3Footer(p: ScheduleViewProps) {
  const confirmLabel = p.mode === 'edit' ? t('med.m03.confirmEdit') : p.mode === 'start' ? t('med.m03.confirmStart') : p.mode === 'new' ? t('med.m03.confirmNew') : t('med.m03.confirm');
  return (
    <PinnedFooter back={{ label: t('med.m03.back'), onPress: () => p.onPage(2), testID: 'med-m03-back' }} hint={p.saving ? null : confirmBlockedReason(p)} hintTestID="med-m03-blocked">
      <PrimaryButton testID="med-m03-confirm" label={p.saving ? t('med.m03.saving') : p.mode === 'add' && p.dupGate?.choice === 'addTime' ? t('med.m03.dup.addTimeGo') : confirmLabel} onPress={p.onConfirm} disabled={p.saving || p.offline || (p.reactionTick ? !p.reactionTick.checked : false) || dupBlocked(p)} />
    </PinnedFooter>
  );
}

// ---- Sheets ----------------------------------------------------------------------------------------

export function Stepperish({ value, onChange, label, min, max, testID }: { value: number; onChange: (n: number) => void; label: string; min: number; max: number; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.stepRow}>
      <Pressable testID={`${testID}-minus`} accessibilityRole="button" accessibilityLabel={t('med.m03.often.minus')} disabled={value <= min} onPress={() => onChange(value - 1)} style={[styles.stepBtn, { backgroundColor: c.bg.tintBlue }]}>
        <Text variant="title3" style={{ color: c.text.link }}>
          −
        </Text>
      </Pressable>
      <Text variant="title2" tabular style={{ color: c.text.primary }} testID={`${testID}-value`}>
        {value}
      </Text>
      <Pressable testID={`${testID}-plus`} accessibilityRole="button" accessibilityLabel={t('med.m03.often.plus')} disabled={value >= max} onPress={() => onChange(value + 1)} style={[styles.stepBtn, { backgroundColor: c.bg.tintBlue }]}>
        <Text variant="title3" style={{ color: c.text.link }}>
          +
        </Text>
      </Pressable>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {label}
      </Text>
    </View>
  );
}

function HowOftenSheet(p: ScheduleViewProps) {
  const { color: c } = useTheme();
  const d = p.draft;
  const [local, setLocal] = useState({ how: d.how, weekdays: d.weekdays, intervalDays: d.intervalDays, everyHours: d.everyHours, hoursFrom: d.hoursFrom, hoursTo: d.hoursTo });
  // Each time the sheet opens it starts from the draft.
  const [wasOpen, setWasOpen] = useState(false);
  if (p.howOpen && !wasOpen) {
    setWasOpen(true);
    setLocal({ how: d.how, weekdays: d.weekdays, intervalDays: d.intervalDays, everyHours: d.everyHours, hoursFrom: d.hoursFrom, hoursTo: d.hoursTo });
  } else if (!p.howOpen && wasOpen) {
    setWasOpen(false);
  }
  if (!p.howOpen) return null;
  const options: { how: HowOften; label: string; eg: string }[] = [
    { how: 'daily', label: t('med.m03.often.daily'), eg: t('med.m03.often.dailyEg') },
    { how: 'weekdays', label: t('med.m03.often.weekdays'), eg: t('med.m03.often.weekdaysEg') },
    { how: 'interval', label: t('med.m03.often.interval'), eg: t('med.m03.often.intervalEg') },
    { how: 'hours', label: t('med.m03.often.hours'), eg: t('med.m03.often.hoursEg') },
    { how: 'whenNeeded', label: t('med.m03.often.whenNeeded'), eg: t('med.m03.often.whenNeededEg') },
  ];
  const example = local.how === 'hours' ? hoursTimes({ everyHours: local.everyHours, hoursFrom: local.hoursFrom, hoursTo: local.hoursTo }) : null;
  const apply = () => {
    // A choice that needs times keeps its empty slots; one that doesn't drops them.
    p.onDraft({
      ...d,
      how: local.how,
      weekdays: local.weekdays,
      intervalDays: local.intervalDays,
      everyHours: local.everyHours,
      hoursFrom: local.hoursFrom,
      hoursTo: local.hoursTo,
      endMode: local.how === 'whenNeeded' ? 'untilStopped' : d.endMode,
      times: d.times.length === 0 ? [null] : d.times,
    });
    p.onCloseHow();
  };
  return (
    <BottomSheet visible onClose={p.onCloseHow} title={t('med.m03.howOftenSheet')} testID="med-how-sheet">
      <View style={styles.sheetBody}>
        {options.map((o) => (
          <RadioOptionRow key={o.how} testID={`med-how-${o.how}`} label={o.label} detail={o.eg} selected={local.how === o.how} onPress={() => setLocal({ ...local, how: o.how })} />
        ))}
        {local.how === 'weekdays' ? (
          <ChipGroup
            testID="med-how-days"
            label={t('med.m03.often.pickDays')}
            multi
            options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: t(`med.weekday.${n}` as StringKey) }))}
            selected={local.weekdays.map(String)}
            onChange={(next) => setLocal({ ...local, weekdays: next.map(Number).sort() })}
          />
        ) : null}
        {local.how === 'interval' ? (
          <Stepperish testID="med-how-interval" value={local.intervalDays} min={2} max={30} label={t('med.m03.often.days')} onChange={(n) => setLocal({ ...local, intervalDays: n })} />
        ) : null}
        {local.how === 'hours' ? (
          <View style={styles.gap2}>
            <Stepperish testID="med-how-hours" value={local.everyHours} min={1} max={12} label={t('med.m03.often.hoursLabel')} onChange={(n) => setLocal({ ...local, everyHours: n })} />
            <TimeField testID="med-hours-from" label={t('med.m03.often.from')} value={local.hoursFrom} onChange={(v: Time24 | null) => setLocal({ ...local, hoursFrom: v })} />
            <TimeField testID="med-hours-to" label={t('med.m03.often.to')} value={local.hoursTo} onChange={(v: Time24 | null) => setLocal({ ...local, hoursTo: v })} />
            <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="med-how-example">
              {example ? example.map(clock).join(' · ') : t('med.m03.often.exampleNeedFromTo')}
            </Text>
          </View>
        ) : null}
        <PrimaryButton testID="med-how-apply" label={t('med.m03.often.apply')} onPress={apply} />
      </View>
    </BottomSheet>
  );
}

function EndSheet(p: ScheduleViewProps) {
  const d = p.draft;
  const [mode, setMode] = useState<EndMode>(d.endMode);
  const [endDate, setEndDate] = useState(d.endDate);
  const [n, setN] = useState(d.durationN);
  const [unit, setUnit] = useState<DurationUnit>(d.durationUnit);
  const [wasOpen, setWasOpen] = useState(false);
  if (p.endOpen && !wasOpen) {
    setWasOpen(true);
    setMode(d.endMode);
    setEndDate(d.endDate);
    setN(d.durationN);
    setUnit(d.durationUnit);
  } else if (!p.endOpen && wasOpen) {
    setWasOpen(false);
  }
  if (!p.endOpen) return null;
  const candidate: ScheduleDraft = { ...d, endMode: mode, endDate, durationN: n, durationUnit: unit };
  const iso = endIso(candidate);
  const ok = mode === 'untilStopped' || (iso !== null && iso >= p.today);
  return (
    <BottomSheet visible onClose={p.onCloseEnd} title={t('med.m03.end.sheet')} testID="med-end-sheet">
      <View style={styles.sheetBody}>
        <RadioOptionRow testID="med-end-untilStopped" label={t('med.m03.end.untilStopped')} detail={t('med.m03.end.untilStoppedEg')} selected={mode === 'untilStopped'} onPress={() => setMode('untilStopped')} />
        <RadioOptionRow testID="med-end-onDate" label={t('med.m03.end.onDate')} detail={t('med.m03.end.onDateEg')} selected={mode === 'onDate'} onPress={() => setMode('onDate')} />
        <RadioOptionRow testID="med-end-duration" label={t('med.m03.end.duration')} detail={t('med.m03.end.durationEg')} selected={mode === 'duration'} onPress={() => setMode('duration')} />
        {mode === 'onDate' ? <DateField testID="med-end-date" label={t('med.m03.end.sheet')} value={endDate} onChange={setEndDate} helper={iso && iso < p.today ? t('med.m03.end.invalid') : undefined} /> : null}
        {mode === 'duration' ? (
          <View style={styles.gap2}>
            <TextField testID="med-end-n" label={t('med.m03.end.number')} value={n} onChangeText={(v) => setN(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" />
            <ChipGroup
              testID="med-end-unit"
              options={(['days', 'weeks', 'months'] as DurationUnit[]).map((u) => ({ value: u, label: t(`med.m03.end.${u}` as StringKey) }))}
              selected={[unit]}
              onChange={(next) => next[0] && setUnit(next[0] as DurationUnit)}
            />
          </View>
        ) : null}
        <PrimaryButton
          testID="med-end-apply"
          label={t('med.m03.often.apply')}
          disabled={!ok}
          onPress={() => {
            p.onDraft({ ...d, endMode: mode, endDate, durationN: n, durationUnit: unit });
            p.onCloseEnd();
          }}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  forRow: { minHeight: 48, borderRadius: radius.input, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pair: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  pairStacked: { flexDirection: 'column', alignItems: 'stretch' },
  timePick: { minHeight: fieldLayout.minHeight, borderWidth: 1, borderRadius: fieldLayout.borderRadius, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sumHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  sumTile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  stepper: { paddingHorizontal: space.lg },
  sumNote: { paddingHorizontal: space.lg, paddingBottom: space.md },
  gap2: { gap: space.sm },
  tight: { gap: space.md, paddingBottom: space.xl },
  footer: { gap: space.sm },
  buttons: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  removeTime: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  valueRow: { minHeight: fieldLayout.minHeight, borderWidth: 1, borderRadius: fieldLayout.borderRadius, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sumRow: { flexDirection: 'row', gap: space.md, justifyContent: 'space-between', minHeight: 48, alignItems: 'center', paddingHorizontal: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(120,130,150,0.18)' },
  sheetBody: { gap: space.md, paddingVertical: space.md },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepBtn: { width: size.touchMin, height: size.touchMin, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});

export { timeToHhmm };
