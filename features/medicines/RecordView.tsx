// M04 Record a Medicine Taken: one screen. A past dose is recorded as the person says it: exact or
// approximate, never in the future, never a time they did not give. It makes no schedule and no
// reminder. `reactionSlot` is the Phase 7 hook for the reaction warning; it is empty here.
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
import { Switch } from '../../design/components/Inputs/Switch';
import { TextField } from '../../design/components/Inputs/TextField';
import { TimeField } from '../../design/components/Inputs/TimeField';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { Kind } from '../../services/medicines/medicine-types';
import { NoteCard, PageHeader, partStyles } from './MedicineParts';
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
import { AmountField } from './ScheduleView';
import { FORMS, unitForForm, type FormKey } from './scheduleModel';

export interface RecordViewProps {
  draft: RecordDraft;
  onDraft: (next: RecordDraft) => void;
  issue: RecordIssue;
  /** The name matches a medicine already in the list: information only. */
  sameName: string | null;
  onBack: () => void;
  onSave: () => void;
  saving: boolean;
  saveFailed: boolean;
  offline: boolean;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** Phase 7 hook: the reaction warning for a recorded reaction. Always null in this phase. */
  reactionSlot?: React.ReactNode;
}

export function RecordView(p: RecordViewProps) {
  const { color: c } = useTheme();
  const d = p.draft;
  const set = (patch: Partial<RecordDraft>) => p.onDraft({ ...d, ...patch });
  const missing = recordMissingText(p.issue);
  const count = d.how === 'fewDays' ? fewDaysCount(d) : null;
  const canSave = p.issue === null && !p.saving && !p.offline;
  return (
    <View style={partStyles.fill} testID="med-m04">
      <PageHeader title={t('med.m04.title')} onBack={p.onBack} />
      <ScrollView contentContainerStyle={partStyles.page} keyboardShouldPersistTaps="handled">
        <ChipGroup
          testID="rec-kind"
          variant="button"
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
          helper={t('med.f.nameHelper')}
          maxLength={200}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {p.sameName ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="rec-same-name">
            {t('med.m04.sameName', { name: p.sameName })}
          </Text>
        ) : null}
        {p.reactionSlot ?? null}

        <ChipGroup
          testID="rec-how"
          label={t('med.m04.howLong')}
          options={[
            { value: 'once', label: t('med.m04.once') },
            { value: 'fewDays', label: t('med.m04.fewDays') },
            { value: 'longer', label: t('med.m04.longer') },
          ]}
          selected={d.how ? [d.how] : []}
          onChange={(next) => next[0] && set({ how: next[0] as HowLong })}
        />

        {d.how === 'once' ? (
          <View style={styles.gap} testID="rec-once">
            <Switch testID="rec-not-sure" label={t('med.m04.notSureDate')} value={d.notSure} onValueChange={(notSure) => set({ notSure })} />
            {d.notSure ? (
              <>
                <ChipGroup
                  testID="rec-approx"
                  label={t('med.m04.aboutWhen')}
                  options={APPROX_LABELS.map((l) => ({ value: l, label: t(`med.m04.approx.${l}` as StringKey) }))}
                  selected={d.approx ? [d.approx] : []}
                  onChange={(next) => next[0] && set({ approx: next[0] as ApproxLabel })}
                />
                {d.approx === 'earlier' ? (
                  <DateField testID="rec-earlier" allowPartial label={t('med.m04.earlierMonth')} helper={t('med.m04.earlierMonthHelper')} value={d.earlierMonth} onChange={(earlierMonth) => set({ earlierMonth })} />
                ) : null}
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('med.m04.approxSaved')}
                </Text>
              </>
            ) : (
              <>
                <DateField testID="rec-date" label={t('med.m04.date')} value={d.date} onChange={(date) => set({ date })} />
                <TimeField testID="rec-time" label={t('med.m04.time')} value={d.time} onChange={(time) => set({ time })} />
              </>
            )}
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
            <Switch testID="rec-period-approx" label={t('med.m04.notSureDates')} value={d.periodApprox} onValueChange={(periodApprox) => set({ periodApprox })} />
          </View>
        ) : null}

        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('med.m04.noFuture.note')}
        </Text>

        <TextField testID="rec-strength" label={t('med.f.strength')} value={d.strength} onChangeText={(strength) => set({ strength })} helper={t('med.f.strengthHelper')} maxLength={100} />
        <SelectSheet
          testID="rec-form"
          label={t('med.f.form')}
          title={t('med.f.formTitle')}
          placeholder={t('med.f.formPlaceholder')}
          options={FORMS.map((f) => ({ value: f, label: t(`med.form.${f}` as StringKey) }))}
          value={d.form}
          onChange={(form) => set({ form: form as FormKey, unit: unitForForm(form as FormKey) })}
        />
        <AmountField required={false} draft={d} onChange={(amount, unit) => set({ amount, unit })} />
        <TextField testID="rec-taken-for" label={t('med.m04.takenFor')} value={d.takenFor} onChangeText={(takenFor) => set({ takenFor })} helper={t('med.m04.takenForHelper')} maxLength={200} />
        <MultilineField testID="rec-felt" label={t('med.m04.felt')} value={d.felt} onChangeText={(felt) => set({ felt })} maxLength={500} />

        <Accordion testID="rec-more" title={t('med.m04.moreDetails')}>
          <View style={styles.gap}>
            <ChipGroup
              testID="rec-by"
              label={t('med.m04.suggestedBy')}
              options={SUGGESTED_BY.map((s) => ({ value: s, label: t(`med.m04.by.${s}` as StringKey) }))}
              selected={d.suggestedBy ? [d.suggestedBy] : []}
              onChange={(next) => set({ suggestedBy: (next[0] as SuggestedBy | undefined) ?? null })}
            />
            <TextField testID="rec-route" label={t('med.m04.route')} value={d.route} onChangeText={(route) => set({ route })} maxLength={100} />
            <MultilineField testID="rec-notes" label={t('med.f.notes')} value={d.notes} onChangeText={(notes) => set({ notes })} maxLength={1000} />
          </View>
        </Accordion>

        {p.offline ? <NoteCard icon="cloud-offline-outline" title={t('med.m04.offline')} testID="rec-offline" /> : null}
        {p.saveFailed ? <NoteCard icon="warning-outline" title={t('med.m04.saveFailed')} tone="caution" testID="rec-failed" /> : null}
        {missing && recordIsDirty(d) ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="rec-missing" accessibilityLiveRegion="polite">
            {missing}
          </Text>
        ) : null}
        <PrimaryButton testID="rec-save" label={t('med.m04.save')} onPress={p.onSave} disabled={!canSave} />
      </ScrollView>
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
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
});
