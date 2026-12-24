// M04 Record a Medicine Taken: one screen. A past dose is recorded as the person says it: exact or
// approximate, never in the future, never a time they did not give. It makes no schedule and no
// reminder. `reactionSlot` is the Phase 7 hook for the reaction warning; it is empty here.
import { useCrampedRow } from '../../design/useFontScale';
import { KeyboardAvoider } from '../../design/components/Containers/KeyboardAvoider';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Accordion } from '../../design/components/Containers/Accordion';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Text } from '../../design/components/Foundations/Text';
import { PrimaryButton } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { DateField } from '../../design/components/Inputs/DateField';
import { MultilineField } from '../../design/components/Inputs/MultilineField';
import { SelectSheet } from '../../design/components/Inputs/SelectSheet';
import { Checkbox } from '../../design/components/Inputs/Checkbox';
import { TextField } from '../../design/components/Inputs/TextField';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { Kind } from '../../services/medicines/medicine-types';
import { NoteCard, PageHeader, PinnedFooter, partStyles } from './MedicineParts';
import {
  APPROX_LABELS,
  SUGGESTED_BY,
  fewDaysCount,
  recordIsDirty,
  recordMissingText,
  type ApproxLabel,
  type HowLong,
  type RecordDraft,
  type RecordIssue,
  type SuggestedBy,
} from './recordModel';
import { ForLine, TimePickRow } from './ScheduleView';
import { FORMS, UNITS, amountNeedsUnit, amountOk, unitAfterForm, unitLabel, type FormKey, type UnitKey } from './scheduleModel';
import { FieldError } from '../signin/SigninParts';

export interface RecordViewProps {
  draft: RecordDraft;
  onDraft: (next: RecordDraft) => void;
  issue: RecordIssue;
  /** The name matches a medicine already in the list: information only. */
  sameName: string | null;
  firstName: string;
  onBack: () => void;
  onSave: () => void;
  saving: boolean;
  saveFailed: boolean;
  offline: boolean;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** The reaction card for the typed name (M04 §4.2): shown, never blocks Save. */
  reactionSlot?: React.ReactNode;
  /** "How you felt" appears only while a reaction is on record for the name (M04-OD-2). */
  reactionOnRecord?: boolean;
}

export function RecordView(p: RecordViewProps) {
  const stacked = useCrampedRow();
  const { color: c } = useTheme();
  const d = p.draft;
  const set = (patch: Partial<RecordDraft>) => p.onDraft({ ...d, ...patch });
  const missing = recordMissingText(p.issue);
  const count = d.how === 'fewDays' ? fewDaysCount(d) : null;
  const canSave = p.issue === null && !p.saving && !p.offline;
  const labels = UNITS.map(unitLabel);
  // The When fields are on screen from the start (board M04). Filling them before choosing How long means "Once".
  const showOnce = d.how === 'once' || d.how === null;
  const setOnce = (patch: Partial<RecordDraft>) => set({ ...patch, how: d.how ?? 'once' });
  const amountTyped = d.amount.trim() !== '';
  return (
    <KeyboardAvoider style={partStyles.fill} testID="med-m04">
      <PageHeader title={t('med.m04.title')} onBack={p.onBack} leading="close" />
      <ScrollView style={partStyles.fill} contentContainerStyle={partStyles.page} keyboardShouldPersistTaps="handled">
        <ForLine firstName={p.firstName} />
        <ChipGroup
          testID="rec-kind"
          variant="solid"
          label={t('med.f.kind')}
          options={[
            { value: 'medicine', label: t('med.f.medicine'), icon: (color) => <MedicineIcon form="tablet" size="sm" color={color} /> },
            { value: 'supplement', label: t('med.f.supplement'), icon: (color) => <MedicineIcon form="tablet" supplement size="sm" color={color} /> },
          ]}
          selected={d.kind ? [d.kind] : []}
          onChange={(next) => next[0] && set({ kind: next[0] as Kind })}
        />
        <TextField
          testID="rec-name"
          label={t('med.f.name')}
          value={d.name}
          onChangeText={(name) => set({ name })}
          placeholder={t('med.f.namePlaceholder')}
          leadingIcon="search"
          maxLength={200}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {p.sameName ? (
          <Text variant="callout" style={[styles.info, { color: c.text.secondary, backgroundColor: c.dose.upcoming.bg }]} testID="rec-same-name">
            {t('med.m04.sameName', { name: p.sameName })}
          </Text>
        ) : null}
        {p.reactionSlot ?? null}

        <ChipGroup
          testID="rec-how"
          variant="button"
          columns={3}
          label={t('med.m04.howLong')}
          options={[
            { value: 'once', label: t('med.m04.once') },
            { value: 'fewDays', label: t('med.m04.fewDays') },
            { value: 'longer', label: t('med.m04.longer') },
          ]}
          selected={d.how ? [d.how] : []}
          onChange={(next) => next[0] && set({ how: next[0] as HowLong })}
        />

        {showOnce ? (
          <View style={styles.gap} testID="rec-once">
            {d.notSure ? (
              <>
                <ChipGroup
                  testID="rec-approx"
                  label={t('med.m04.aboutWhen')}
                  options={APPROX_LABELS.map((l) => ({ value: l, label: t(`med.m04.approx.${l}` as StringKey) }))}
                  selected={d.approx ? [d.approx] : []}
                  onChange={(next) => next[0] && setOnce({ approx: next[0] as ApproxLabel })}
                />
                {d.approx === 'earlier' ? (
                  <DateField testID="rec-earlier" allowPartial label={t('med.m04.earlierMonth')} helper={t('med.m04.earlierMonthHelper')} value={d.earlierMonth} onChange={(earlierMonth) => setOnce({ earlierMonth })} />
                ) : null}
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('med.m04.approxSaved')}
                </Text>
              </>
            ) : (
              <>
                <DateField testID="rec-date" label={t('med.m04.when')} value={d.date} onChange={(date) => setOnce({ date })} />
                <View>
                  <TimePickRow testID="rec-time" n={0} label={t('med.m04.time')} value={d.time} onChange={(time) => setOnce({ time })} />
                </View>
              </>
            )}
            <Checkbox testID="rec-not-sure" label={t('med.m04.notSureDate')} checked={d.notSure} onChange={(notSure) => setOnce({ notSure })} />
          </View>
        ) : null}

        {d.how === 'fewDays' ? (
          <View style={styles.gap} testID="rec-few">
            <DateField testID="rec-from" label={t('med.m04.from')} value={d.from} onChange={(from) => set({ from })} />
            <DateField testID="rec-to" label={t('med.m04.to')} value={d.to} onChange={(to) => set({ to })} />
            <ChipGroup
              testID="rec-times"
              label={t('med.m04.timesPerDay')}
              options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
              selected={d.timesPerDay ? [String(d.timesPerDay)] : []}
              onChange={(next) => next[0] && set({ timesPerDay: Number(next[0]) as 1 | 2 | 3 | 4 })}
            />
            {count !== null ? (
              <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="rec-count">
                {count === 1 ? t('med.m04.savesDose') : t('med.m04.savesDoses', { count })}
              </Text>
            ) : null}
          </View>
        ) : null}

        {d.how === 'longer' ? (
          <View style={styles.gap} testID="rec-longer">
            <DateField testID="rec-from-month" allowPartial label={t('med.m04.fromMonth')} value={d.fromMonth} onChange={(fromMonth) => set({ fromMonth })} />
            <DateField testID="rec-to-month" allowPartial label={t('med.m04.toMonth')} value={d.toMonth} onChange={(toMonth) => set({ toMonth })} />
            <Checkbox testID="rec-period-approx" label={t('med.m04.notSureDates')} checked={d.periodApprox} onChange={(periodApprox) => set({ periodApprox })} />
          </View>
        ) : null}

        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('med.m04.noFuture.note')}
        </Text>

        <View style={[styles.pair, stacked && styles.pairStacked]}>
          <View style={stacked ? null : styles.half}>
            <TextField testID="rec-strength" label={t('med.f.strength')} value={d.strength} onChangeText={(strength) => set({ strength })} placeholder={t('med.m04.strengthPlaceholder')} maxLength={100} />
          </View>
          <View style={stacked ? null : styles.half}>
            <TextField testID="med-amount" label={t('med.f.amountOptional')} value={d.amount} onChangeText={(amount) => set({ amount })} placeholder={t('med.m04.amountPlaceholder')} maxLength={40} />
          </View>
        </View>
        {/* Nothing is preselected (rule 13): a unit is chosen here, or written in the amount ("1 tablet"). */}
        <ChipGroup
          testID="med-amount-unit"
          columns={3}
          label={t('input.unit')}
          options={labels.map((u) => ({ value: u, label: u }))}
          selected={d.unit ? [unitLabel(d.unit)] : []}
          allowNone
          onChange={(next) => set({ unit: (UNITS[labels.indexOf(next[0] ?? '')] as UnitKey | undefined) ?? null })}
        />
        {amountTyped && !amountNeedsUnit(d) && !amountOk(d) ? <FieldError message={t('med.f.amountInvalid')} /> : null}
        <TextField testID="rec-taken-for" label={t('med.m04.takenFor')} value={d.takenFor} onChangeText={(takenFor) => set({ takenFor })} placeholder={t('med.m04.takenForHelper')} maxLength={200} />
        {p.reactionOnRecord ? <MultilineField testID="rec-felt" label={t('med.m04.felt')} value={d.felt} onChangeText={(felt) => set({ felt })} maxLength={500} /> : null}

        <Accordion testID="rec-more" title={t('med.m04.moreDetails')}>
          <View style={styles.gap}>
            <ChipGroup
              testID="rec-by"
              label={t('med.m04.suggestedBy')}
              options={SUGGESTED_BY.map((s) => ({ value: s, label: t(`med.m04.by.${s}` as StringKey) }))}
              selected={d.suggestedBy ? [d.suggestedBy] : []}
              onChange={(next) => set({ suggestedBy: (next[0] as SuggestedBy | undefined) ?? null })}
            />
            <SelectSheet
              testID="rec-form"
              label={t('med.f.form')}
              title={t('med.f.formTitle')}
              placeholder={t('med.f.formPlaceholder')}
              options={FORMS.map((f) => ({ value: f, label: t(`med.form.${f}` as StringKey) }))}
              value={d.form}
              onChange={(form) => set({ form: form as FormKey, unit: unitAfterForm(d.unit, d.form, form as FormKey) })}
            />
            <TextField testID="rec-route" label={t('med.m04.route')} value={d.route} onChangeText={(route) => set({ route })} maxLength={100} />
            <MultilineField testID="rec-notes" label={t('med.f.notes')} value={d.notes} onChangeText={(notes) => set({ notes })} maxLength={1000} />
          </View>
        </Accordion>

        {p.offline ? <NoteCard icon="cloud-offline-outline" title={t('med.m04.offline')} testID="rec-offline" /> : null}
        {p.saveFailed ? <NoteCard icon="warning-outline" title={t('med.m04.saveFailed')} tone="caution" testID="rec-failed" /> : null}
      </ScrollView>
      <PinnedFooter hintTestID="rec-missing" hint={missing && recordIsDirty(d) ? missing : p.issue ? t('med.m04.missing') : null}>
        <PrimaryButton testID="rec-save" label={t('med.m04.save')} onPress={p.onSave} disabled={!canSave} />
      </PinnedFooter>
      <Dialog
        visible={p.discardOpen}
        title={t('med.m04.discard.title')}
        body={t('med.m04.discard.body')}
        primaryLabel={t('med.m04.discard.confirm')}
        onPrimary={p.onDiscard}
        secondaryLabel={t('med.m04.discard.keep')}
        onSecondary={p.onKeepEditing}
        destructive
        onClose={p.onKeepEditing}
        testID="med-m04-discard"
      />
    </KeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
  pair: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  pairStacked: { flexDirection: 'column', alignItems: 'stretch' },
  half: { flex: 1 },
  info: { padding: space.md, borderRadius: 14 },
});
