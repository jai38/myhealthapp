// HM-01 H3 · Add Reading: one screen. Type chips, the value fields with the unit shown as a fixed grey
// suffix inside the number box (the first reading sets it; only Units changes it), When with its quick
// chips, timing, notes, and Save with Save & Add Another. While a check card shows ("Check this number."
// or "You already added this reading.") the bottom buttons are hidden: only its own buttons remain
// (§13.3). Nothing here judges a value (AT-HM-08). The same form edits a reading the person added.
import { saveErrorText } from '../../services/api/save-error';
import { maxFontScaleFor } from '../../design/typography';
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { DateField } from '../../design/components/Inputs/DateField';
import { TimeField } from '../../design/components/Inputs/TimeField';
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import type { Time24 } from '../../design/components/Inputs/time';
import { PrimaryButton } from '../../design/components/Glass';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Flag, Reading, ReadingType, Units } from '../../services/measurements/measurements-types';
import { DetailLayout, LoadFailed, LoadingBlock } from '../profile/ProfileParts';
import { ErrorNote, Field, LinkButton } from '../signin/SigninParts';
import {
  CONTEXTS,
  TYPE_KEYS,
  TYPE_ORDER,
  cleanNumber,
  clampToNow,
  checkLines,
  contextLabel,
  hasFixedUnit,
  typeTitle,
  unitForNew,
  unitLabel,
  whenText,
  type ReadingDraft,
  type WhenKind,
} from './measurementsModel';

export type Notice =
  | { kind: 'check'; flags: Flag[] }
  | { kind: 'duplicate' }
  | { kind: 'failed' }
  | { kind: 'offline' }
  | { kind: 'time' }
  | { kind: 'unit' }
  | { kind: 'notEditable' }
  | null;

export interface AddReadingViewProps {
  draft: ReadingDraft;
  onDraftChange: (d: ReadingDraft) => void;
  /** Editing a reading: the type is fixed. */
  editing: boolean;
  units: Units | null;
  now: Date;
  work: 'idle' | 'saving';
  notice: Notice;
  /** The reading to edit is still loading, or could not be loaded. */
  load: 'ready' | 'loading' | 'failed';
  canSave: boolean;
  /** The person's unit for this type is still being read (or could not be): no unit is shown and Save is off. */
  unitsPending?: boolean;
  unitsFailed?: boolean;
  onRetryUnits?: () => void;
  onSave: () => void;
  onSaveAndAnother: () => void;
  onSaveAnyway: () => void;
  onAddAnyway: () => void;
  /** Edit on the check card, and Cancel on the duplicate card: clear it and go back to the form. */
  onClearNotice: () => void;
  onBack: () => void;
  onRetry: () => void;
  onChangeUnits: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

/** A number box with its unit as a grey suffix inside it. */
function ValueBox({
  testID,
  label,
  value,
  unit,
  onChangeText,
  autoFocus,
  hasError,
}: {
  testID: string;
  label: string;
  value: string;
  unit: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
  hasError?: boolean;
}) {
  const { color: c } = useTheme();
  return (
    <View style={styles.fieldWrap}>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <View style={[styles.box, { backgroundColor: c.bg.surface, borderColor: hasError ? c.text.error : c.bg.divider }]}>
        <TextInput
          maxFontSizeMultiplier={maxFontScaleFor('body')}
          testID={testID}
          accessibilityLabel={`${label}, ${unit}`}
          value={value}
          onChangeText={(text) => onChangeText(cleanNumber(text))}
          keyboardType="decimal-pad"
          inputMode="decimal"
          autoFocus={autoFocus}
          maxLength={10}
          placeholderTextColor={c.text.tertiary}
          style={[styles.input, { color: c.text.primary }]}
        />
        <Text variant="body" style={{ color: c.text.tertiary }} testID={`${testID}-unit`}>
          {unit}
        </Text>
      </View>
    </View>
  );
}

const WHEN_CHIPS: { value: WhenKind; key: 'hm.add.whenNow' | 'hm.add.whenEarlierToday' | 'hm.add.whenYesterday' }[] = [
  { value: 'now', key: 'hm.add.whenNow' },
  { value: 'earlier', key: 'hm.add.whenEarlierToday' },
  { value: 'yesterday', key: 'hm.add.whenYesterday' },
];

export function AddReadingView(p: AddReadingViewProps) {
  const { color: c } = useTheme();
  const { draft: d } = p;
  const type = d.type;
  const [sheet, setSheet] = useState<'earlier' | 'picked' | null>(null);
  const [pickDate, setPickDate] = useState<PartialDate | null>(null);
  const [pickTime, setPickTime] = useState<Time24 | null>(null);
  const [whenNote, setWhenNote] = useState<'future' | 'incomplete' | null>(null);

  const unit = type === null || p.unitsPending ? '' : type === 'OTHER' ? d.otherUnit.trim() : unitLabel(d.editingId && d.unit ? d.unit : unitForNew(type, p.units));
  const set = (patch: Partial<ReadingDraft>) => p.onDraftChange({ ...d, ...patch });
  const showFirstUnitLink = !p.editing && type !== null && hasFixedUnit(type) && (type === 'WEIGHT' ? p.units?.weight : type === 'BLOOD_SUGAR' ? p.units?.bloodSugar : p.units?.temperature) == null;
  const contexts = type ? CONTEXTS[type] : undefined;
  const check = p.notice?.kind === 'check' ? p.notice : null;
  const duplicate = p.notice?.kind === 'duplicate';
  const cardShowing = check !== null || duplicate;

  const pickWhen = (kind: WhenKind) => {
    setWhenNote(null);
    if (kind === 'now') return set({ when: { kind: 'now', at: p.now } });
    if (kind === 'yesterday') return set({ when: { kind: 'yesterday', at: new Date(p.now.getTime() - 24 * 60 * 60 * 1000) } });
    // Earlier today opens a time picker for today, preset to one hour ago.
    const hourAgo = new Date(p.now.getTime() - 60 * 60 * 1000);
    setPickTime({ hour: hourAgo.getHours(), minute: hourAgo.getMinutes() });
    setSheet('earlier');
  };

  const confirmWhen = () => {
    if (pickTime === null || (sheet === 'picked' && pickDate?.day === undefined)) {
      setWhenNote('incomplete');
      return;
    }
    const base = sheet === 'picked' && pickDate ? new Date(pickDate.year, (pickDate.month ?? 1) - 1, pickDate.day ?? 1) : new Date(p.now);
    base.setHours(pickTime.hour, pickTime.minute, 0, 0);
    const clamped = clampToNow(base, p.now);
    setWhenNote(clamped.getTime() !== base.getTime() ? 'future' : null);
    set({ when: { kind: sheet === 'earlier' ? 'earlier' : 'picked', at: clamped } });
    setSheet(null);
  };

  const footer =
    p.load === 'ready' && !cardShowing ? (
      <View style={styles.footer}>
        {p.notice?.kind === 'failed' || p.notice?.kind === 'offline' ? <ErrorNote testID="hm-add-failed" body={saveErrorText('hm.add.saveFailed')} /> : null}
        <PrimaryButton testID="hm-add-save" label={p.work === 'saving' ? t('hm.add.saving') : t('hm.add.save')} onPress={p.onSave} disabled={!p.canSave || p.work === 'saving'} />
        {!p.editing ? <LinkButton testID="hm-add-another" label={t('hm.add.saveAndAddAnother')} onPress={() => (p.canSave && p.work !== 'saving' ? p.onSaveAndAnother() : undefined)} /> : null}
      </View>
    ) : undefined;

  return (
    <>
      <DetailLayout testID="hm-add" title={p.editing ? t('hm.add.editTitle') : t('hm.add.title')} onBack={p.onBack} footer={footer}>
        {p.load === 'loading' ? <LoadingBlock testID="hm-add-loading" /> : null}
        {p.load === 'failed' ? <LoadFailed onRetry={p.onRetry} testID="hm-add-load-failed" /> : null}
        {p.load === 'ready' ? (
          <>
            {p.editing ? (
              <Text variant="title3" style={{ color: c.text.primary }} testID="hm-add-type-fixed">
                {typeTitle({ type: type!, otherName: d.otherName })}
              </Text>
            ) : (
              <View style={styles.group}>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('hm.add.type')}
                </Text>
                <ChipGroup
                  testID="hm-add-type"
                  options={TYPE_ORDER.map((tp) => ({ value: tp, label: t(TYPE_KEYS[tp]) }))}
                  selected={type ? [type] : []}
                  onChange={(next) => set({ type: (next[0] as ReadingType | undefined) ?? null, context: null })}
                />
              </View>
            )}

            {type === null ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-add-pick">
                {t('hm.add.noType')}
              </Text>
            ) : (
              <>
                {type === 'BLOOD_PRESSURE' ? (
                  <>
                    {/* B-HM01-05: Upper and Lower side by side, as on the board. */}
                    <View style={styles.pair}>
                      <View style={styles.pairCell}>
                        <ValueBox testID="hm-add-systolic" label={t('hm.bp.upper')} value={d.systolic} unit={unit} autoFocus onChangeText={(systolic) => set({ systolic })} />
                      </View>
                      <View style={styles.pairCell}>
                        <ValueBox testID="hm-add-diastolic" label={t('hm.bp.lower')} value={d.diastolic} unit={unit} onChangeText={(diastolic) => set({ diastolic })} />
                      </View>
                    </View>
                    <ValueBox testID="hm-add-pulse" label={t('hm.bp.pulseOptional')} value={d.pulse} unit={unitLabel('beats/min')} onChangeText={(pulse) => set({ pulse })} />
                  </>
                ) : type === 'OTHER' ? (
                  <>
                    <Field testID="hm-add-other-name" label={t('hm.add.other')} value={d.otherName} onChangeText={(otherName) => set({ otherName })} maxLength={60} placeholder={t('hm.add.otherNamePlaceholder')} autoFocus />
                    <Field testID="hm-add-other-value" label={t('hm.add.otherValue')} value={d.value} onChangeText={(value) => set({ value: value.slice(0, 40) })} maxLength={40} />
                    <Field testID="hm-add-other-unit" label={t('hm.add.otherUnit')} value={d.otherUnit} onChangeText={(otherUnit) => set({ otherUnit: otherUnit.slice(0, 30) })} maxLength={30} autoCapitalize="none" />
                  </>
                ) : (
                  <ValueBox testID="hm-add-value" label={t(TYPE_KEYS[type])} value={d.value} unit={unit} autoFocus onChangeText={(value) => set({ value })} />
                )}
                {p.unitsPending && !p.unitsFailed ? (
                  <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-add-units-loading">
                    {t('hm.add.unitLoading')}
                  </Text>
                ) : null}
                {p.unitsPending && p.unitsFailed ? (
                  <>
                    <ErrorNote testID="hm-add-units-failed" body={t('hm.add.unitFailed')} />
                    <LinkButton testID="hm-add-units-retry" label={t('common.retry')} onPress={() => p.onRetryUnits?.()} />
                  </>
                ) : null}
                {showFirstUnitLink && !p.unitsPending ? <LinkButton testID="hm-add-change-units" label={t('hm.add.changeUnits')} onPress={p.onChangeUnits} /> : null}
                {p.notice?.kind === 'unit' ? <ErrorNote testID="hm-add-unit-refused" body={t('hm.add.unitIsFixed', { unit })} /> : null}

                {contexts ? (
                  <View style={styles.group}>
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {type === 'BLOOD_SUGAR' ? t('hm.add.timing') : t('hm.add.position')} · {t('common.optional')}
                    </Text>
                    <ChipGroup
                      testID="hm-add-context"
                      allowNone
                      options={contexts.map((code) => ({ value: code, label: contextLabel(code)! }))}
                      selected={d.context ? [d.context] : []}
                      onChange={(next) => set({ context: next[0] ?? null })}
                    />
                  </View>
                ) : null}

                <View style={styles.group}>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {t('hm.add.when')}
                  </Text>
                  <ChipGroup
                    testID="hm-add-when"
                    options={WHEN_CHIPS.map((w) => ({ value: w.value, label: t(w.key) }))}
                    selected={d.when.kind === 'picked' ? [] : [d.when.kind]}
                    onChange={(next) => next[0] && pickWhen(next[0] as WhenKind)}
                  />
                  <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID="hm-add-when-text">
                    {d.when.kind === 'now' ? t('hm.add.whenNow') : whenText({ takenAt: d.when.at.toISOString(), timeKnown: true }, p.now)}
                  </Text>
                  <LinkButton
                    testID="hm-add-when-pick"
                    label={t('hm.add.whenPick')}
                    onPress={() => {
                      setPickDate({ year: d.when.at.getFullYear(), month: d.when.at.getMonth() + 1, day: d.when.at.getDate() });
                      setPickTime({ hour: d.when.at.getHours(), minute: d.when.at.getMinutes() });
                      setSheet('picked');
                    }}
                  />
                  {whenNote === 'future' ? (
                    <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-add-when-future">
                      {t('hm.add.whenFuture')}
                    </Text>
                  ) : null}
                  {p.notice?.kind === 'time' ? <ErrorNote testID="hm-add-time-refused" body={t('hm.add.timeRefused')} /> : null}
                </View>

                <Field
                  testID="hm-add-notes"
                  label={`${t('hm.add.notes')} · ${t('common.optional')}`}
                  value={d.notes}
                  onChangeText={(notes) => set({ notes: notes.slice(0, 1000) })}
                  multiline
                  maxLength={1000}
                />
                {p.notice?.kind === 'notEditable' ? <ErrorNote testID="hm-add-not-editable" body={t('hm.add.notEditable')} /> : null}

                {check ? (
                  <View style={[styles.check, { backgroundColor: c.dose.notConfirmed.bg }]} testID="hm-check" accessibilityRole="alert">
                    <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }}>
                      {t('hm.check.title')}
                    </Text>
                    {checkLines(check.flags, d, unitCodeOf(d, p.units)).map((line) => (
                      <Text key={line} variant="body" style={{ color: c.text.primary }} testID="hm-check-line">
                        {line}
                      </Text>
                    ))}
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {t('hm.check.keepBelow')}
                    </Text>
                    <PrimaryButton testID="hm-check-edit" label={t('hm.check.edit')} onPress={p.onClearNotice} />
                    <LinkButton testID="hm-check-save-anyway" label={t('hm.check.saveAnyway')} onPress={p.onSaveAnyway} />
                  </View>
                ) : null}
                {duplicate ? (
                  <View style={[styles.check, { backgroundColor: c.dose.notConfirmed.bg }]} testID="hm-duplicate" accessibilityRole="alert">
                    <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }}>
                      {t('hm.duplicate.title')}
                    </Text>
                    <Text variant="body" style={{ color: c.text.primary }}>
                      {t('hm.duplicate.body')}
                    </Text>
                    <LinkButton testID="hm-duplicate-add-anyway" label={t('hm.duplicate.addAnyway')} onPress={p.onAddAnyway} />
                    <LinkButton testID="hm-duplicate-cancel" label={t('hm.duplicate.cancel')} tone="secondary" onPress={p.onClearNotice} />
                  </View>
                ) : null}
              </>
            )}
          </>
        ) : null}
      </DetailLayout>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet === 'earlier' ? t('hm.add.whenEarlierTitle') : t('hm.add.whenPickTitle')}
        testID="hm-when-sheet"
        confirm={{ label: t('hm.add.whenDone'), onPress: confirmWhen }}
      >
        <View style={styles.sheetBody}>
          {sheet === 'picked' ? <DateField testID="hm-when-date" label={t('hm.sheet.dateOnly')} value={pickDate} onChange={setPickDate} /> : null}
          <TimeField testID="hm-when-time" label={t('hm.sheet.when')} value={pickTime} onChange={setPickTime} />
          {whenNote === 'incomplete' ? (
            <Text variant="caption" style={{ color: c.text.error }} testID="hm-when-incomplete">
              {t('hm.add.whenIncomplete')}
            </Text>
          ) : null}
        </View>
      </BottomSheet>

      <Dialog
        visible={p.discardOpen}
        testID="hm-discard"
        title={t('hm.discard.title')}
        primaryLabel={t('hm.discard.keepEditing')}
        onPrimary={p.onKeepEditing}
        secondaryLabel={t('hm.discard.discard')}
        onSecondary={p.onDiscard}
        onClose={p.onKeepEditing}
      />
    </>
  );
}

/** The wire unit of the form (for the check wording): the saved one when editing, else the fixed or first-time unit. */
function unitCodeOf(d: ReadingDraft, units: Units | null): string {
  if (d.type === null) return '';
  if (d.type === 'OTHER') return d.otherUnit.trim();
  return d.editingId && d.unit ? d.unit : unitForNew(d.type, units);
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  pairCell: { flex: 1, minWidth: 0 },
  group: { gap: space.xs },
  fieldWrap: { gap: space.xs },
  box: { height: 52, borderRadius: radius.input, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.sm },
  input: { flex: 1, minWidth: 0, fontSize: 17, height: '100%' },
  footer: { gap: space.xs },
  check: { borderRadius: radius.card, padding: space.lg, gap: space.sm },
  sheetBody: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
});

export type { Reading };
