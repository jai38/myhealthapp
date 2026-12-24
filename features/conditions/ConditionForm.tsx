// R-CON-01 Screen D, add or edit a condition (Plan v2 Phase 9 T7). A view: the container in
// Conditions.tsx owns the data and the saves. Nothing is preselected: the person answers "Do you have it
// now?" and "Did a doctor confirm it?" (rule 13), and Since is never prefilled. Save stays grey until
// Name and both answers are given (AT-CON-18). A condition exists only after Save (rule 10).
import { useHardwareBack } from '../shell/useHardwareBack';
import { saveErrorText } from '../../services/api/save-error';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { Dialog } from '../../design/components/Containers/Dialog';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Switch } from '../../design/components/Inputs/Switch';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ConditionCertainty, ConditionStatus } from '../../services/conditions/conditions-types';
import { ErrorNote, Field, InfoNote } from '../signin/SigninParts';
import { DetailLayout } from '../profile/ProfileParts';
import { YearMonthFields } from './ConditionParts';
import {
  CERTAINTIES,
  STATUSES,
  canSave,
  dateErrors,
  pickSuggestion,
  privateWasPreselected,
  showAddAsTyped,
  suggestConditions,
  typeName,
  type ConditionDraft,
  type SaveRefusal,
} from './conditionsModel';

export type FormWork = 'idle' | 'saving' | 'failed';

const NOW_KEYS = { CURRENT: 'con.form.nowCurrent', PAST: 'con.form.nowPast', NOT_SURE: 'con.form.nowNotSure' } as const;
const SURE_KEYS = { CONFIRMED: 'con.form.certaintyConfirmed', SUSPECTED: 'con.form.certaintyNotConfirmed' } as const;

export interface ConditionFormViewProps {
  draft: ConditionDraft;
  onDraftChange: (draft: ConditionDraft) => void;
  work: FormWork;
  /** 409: the name is already listed. */
  refusal: SaveRefusal | null;
  offline: boolean;
  now: Date;
  /** "First mentioned in your records: 12 Oct 2026": a hint under Since, never the Since itself. */
  firstMentioned: string | null;
  /** The exact words from linked records (editing a condition that came from a record). */
  asWritten?: string[];
  onSave: () => void;
  onAddAnyway: () => void;
  onViewExisting: (id: string) => void;
  /** Back. The container asks "Discard this condition?" when something would be lost. */
  onBack: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** Turning Keep private on by hand asks first (§6). */
  privateConfirmOpen: boolean;
  onAskPrivate: () => void;
  onConfirmPrivate: () => void;
  onCancelPrivate: () => void;
  /** D15: the "Updated on another device" banner and its refresh sheet. */
  changedSlot?: React.ReactNode;
}

export function ConditionFormView(p: ConditionFormViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const { draft } = p;
  const editing = draft.editingId !== null;
  const typed = draft.typed.trim();
  // "Add as typed" closes the list without picking a name.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const suggestions = draft.matched === null ? suggestConditions(draft.typed) : [];
  const listOpen = typed.length >= 2 && draft.matched === null && closedFor !== draft.typed && (suggestions.length > 0 || showAddAsTyped(draft.typed, suggestions));
  const saving = p.work === 'saving';
  const errors = dateErrors(draft, p.now);
  const enabled = canSave(draft, p.now) && !saving && !p.offline;
  const listed = p.refusal?.kind === 'listed' ? p.refusal : null;
  const set = (patch: Partial<ConditionDraft>) => p.onDraftChange({ ...draft, ...patch });
  return (
    <>
      <DetailLayout
        testID="con-form"
        title={editing ? t('con.form.editTitle') : t('con.form.addTitle')}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.refusal?.kind === 'private_not_shared' ? <ErrorNote testID="con-private-not-shared" body={t('con.privateNotShared')} /> : null}
            {p.work === 'failed' && !listed ? <ErrorNote testID="con-save-failed" body={saveErrorText('con.form.saveFailed')} /> : null}
            {p.offline ? <InfoNote testID="con-form-offline" body={t('con.form.offline')} /> : null}
            <PrimaryButton testID="con-save" label={saving ? t('con.form.saving') : t('con.form.save')} onPress={p.onSave} disabled={!enabled} />
          </View>
        }
      >
        {p.changedSlot ?? null}
        <Text variant="caption" style={{ color: c.text.tertiary }} testID="con-required-note">
          {t('con.form.required')}
        </Text>

        <View style={styles.group}>
          <Field
            testID="con-name"
            label={`${t('con.form.name')} *`}
            value={draft.typed}
            onChangeText={(text) => {
              setClosedFor(null);
              p.onDraftChange(typeName(draft, text, null));
            }}
            placeholder={t('con.form.namePlaceholder')}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={200}
          />
          {listOpen ? (
            <View testID="con-suggestions" style={[styles.suggestions, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
              {suggestions.map((name) => (
                <Pressable
                  key={name}
                  testID={`con-suggestion-${name}`}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  onPress={() => p.onDraftChange(pickSuggestion(draft, name))}
                  style={[styles.suggestion, { borderBottomColor: c.bg.divider }]}
                >
                  <Text variant="bodyStrong" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {name}
                  </Text>
                </Pressable>
              ))}
              {showAddAsTyped(draft.typed, suggestions) ? (
                <Pressable
                  testID="con-add-as-typed"
                  accessibilityRole="button"
                  accessibilityLabel={t('con.form.addAsTypedName', { text: typed })}
                  onPress={() => setClosedFor(draft.typed)}
                  style={styles.suggestion}
                >
                  <Text variant="body" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {t('con.form.addAsTypedName', { text: typed })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {listed ? (
          <GlassCard testID="con-listed" style={styles.group}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('con.form.duplicate', { name: typed })}
            </Text>
            <Button testID="con-listed-view" label={t('con.form.view')} variant="secondary" fullWidth onPress={() => p.onViewExisting(listed.existingId)} />
            <Button testID="con-listed-add-anyway" label={t('con.form.addAnyway')} variant="secondary" fullWidth onPress={p.onAddAnyway} disabled={saving || p.offline} />
          </GlassCard>
        ) : null}

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {`${t('con.form.nowQuestion')} *`}
          </Text>
          <ChipGroup
            testID="con-now"
            options={STATUSES.map((s) => ({ value: s, label: t(NOW_KEYS[s]) }))}
            selected={draft.status ? [draft.status] : []}
            onChange={(next) => set({ status: (next[0] as ConditionStatus | undefined) ?? null })}
          />
        </View>

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {`${t('con.form.certaintyQuestion')} *`}
          </Text>
          <ChipGroup
            testID="con-sure"
            options={CERTAINTIES.map((k) => ({ value: k, label: t(SURE_KEYS[k]) }))}
            selected={draft.certainty ? [draft.certainty] : []}
            onChange={(next) => set({ certainty: (next[0] as ConditionCertainty | undefined) ?? null })}
          />
        </View>

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('con.form.sinceQuestion')}
          </Text>
          <YearMonthFields
            prefix="con-since"
            year={draft.sinceYear}
            month={draft.sinceMonth}
            onYear={(sinceYear) => set({ sinceYear })}
            onMonth={(sinceMonth) => set({ sinceMonth })}
            yearError={errors.sinceYear}
            monthError={errors.sinceMonth}
          />
          {p.firstMentioned ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="con-first-mentioned">
              {t('con.form.firstMentioned', { date: p.firstMentioned })}
            </Text>
          ) : null}
        </View>

        {draft.status === 'PAST' ? (
          <View style={styles.group} testID="con-until-group">
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('con.form.untilQuestion')}
            </Text>
            <YearMonthFields
              prefix="con-until"
              year={draft.untilYear}
              month={draft.untilMonth}
              onYear={(untilYear) => set({ untilYear })}
              onMonth={(untilMonth) => set({ untilMonth })}
              yearError={errors.untilYear}
              monthError={errors.untilMonth}
              extraError={errors.untilOrder}
            />
          </View>
        ) : null}

        <Field testID="con-notes" label={t('con.form.notes')} value={draft.notes} onChangeText={(notes) => set({ notes })} maxLength={2000} multiline />

        <View style={styles.group}>
          <Switch
            testID="con-form-private"
            label={t('con.form.keepPrivate')}
            helper={t('con.form.keepPrivateHelp')}
            value={draft.isPrivate}
            onValueChange={(next) => {
              if (next) p.onAskPrivate();
              else set({ isPrivate: false, privateTouched: true });
            }}
          />
          {privateWasPreselected(draft) ? (
            <InfoNote testID="con-private-explain" body={t('con.form.keepPrivateOn')} />
          ) : null}
        </View>

        {p.asWritten && p.asWritten.length > 0 ? (
          <View style={styles.group} testID="con-as-written">
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('con.form.asWritten')}
            </Text>
            {p.asWritten.map((w, i) => (
              <Text key={`${i}-${w}`} variant="body" style={{ color: c.text.primary }}>
                {w}
              </Text>
            ))}
          </View>
        ) : null}
      </DetailLayout>

      <Dialog
        visible={p.discardOpen}
        testID="con-discard"
        title={t('con.form.discardTitle')}
        primaryLabel={t('con.form.keepEditing')}
        onPrimary={p.onKeepEditing}
        secondaryLabel={t('con.form.discard')}
        onSecondary={p.onDiscard}
        onClose={p.onKeepEditing}
      />
      <Dialog
        visible={p.privateConfirmOpen}
        testID="con-private-confirm"
        title={t('con.private.confirmTitle')}
        primaryLabel={t('con.private.confirmKeep')}
        onPrimary={p.onConfirmPrivate}
        secondaryLabel={t('con.private.confirmCancel')}
        onSecondary={p.onCancelPrivate}
        onClose={p.onCancelPrivate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.xs },
  footer: { gap: space.sm },
  suggestions: { borderWidth: 1, borderRadius: radius.input, overflow: 'hidden' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touchMin,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
