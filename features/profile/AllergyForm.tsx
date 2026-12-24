// PR-02 Screen C (add or edit an entry) and the one-reaction form (Plan v2 Phase 7 T3). Views only:
// the container in Allergies.tsx owns the data and the saves. Nothing is preselected: the person
// chooses what kind and how sure (rule 13), and a reaction's date stays empty unless they give it.
import { useHardwareBack } from '../shell/useHardwareBack';
import { saveErrorText } from '../../services/api/save-error';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { Dialog } from '../../design/components/Containers/Dialog';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { AllergenSuggestion, AllergyKind, AllergyCertainty, Severity, WhatWasDone } from '../../services/profile/health-profile-types';
import { ErrorNote, Field, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout } from './ProfileParts';
import { MONTH_KEYS } from './profileModel';
import {
  CERTAINTIES,
  DONE_CHOICES,
  HAPPENED,
  KINDS,
  SEVERITIES,
  TYPE_CHOICES,
  canSaveEntry,
  canSaveReaction,
  missingLine,
  pickSuggestion,
  reactionErrors,
  reactionHasContent,
  showAddAsTyped,
  typeAllergen,
  type EntryDraft,
  type ReactionDraft,
  type SaveRefusal,
  type TypeChoice,
} from './allergyModel';
import { SEVERITY_KEYS } from '../healthProfile/healthProfileModel';

export type WorkStatus = 'idle' | 'saving' | 'failed';

const happenedLabel = (key: (typeof HAPPENED)[number]): string => t(`pr2.happened.${key}` as StringKey);

// ---- One reaction's fields (shared by Screen C and the reaction form) ------------------------------------------

export function ReactionFields({ draft, onChange, now, prefix }: { draft: ReactionDraft; onChange: (next: ReactionDraft) => void; now: Date; prefix: string }) {
  const { color: c } = useTheme();
  const errors = reactionErrors(draft, now);
  const labels = HAPPENED.map(happenedLabel);
  return (
    <View style={styles.fields}>
      <View style={styles.group}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('pr2.rx.what')}
        </Text>
        <ChipGroup
          testID={`${prefix}-what`}
          multi
          options={labels.map((l) => ({ value: l, label: l }))}
          selected={draft.happened}
          onChange={(happened) => onChange({ ...draft, happened })}
        />
        <Field testID={`${prefix}-other`} label={t('pr2.rx.other')} value={draft.other} onChangeText={(other) => onChange({ ...draft, other })} maxLength={100} />
      </View>

      <View style={styles.group}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('pr2.rx.severity')}
        </Text>
        <ChipGroup
          testID={`${prefix}-severity`}
          allowNone
          options={SEVERITIES.map((s) => ({ value: s, label: t(SEVERITY_KEYS[s]) }))}
          selected={draft.severity ? [draft.severity] : []}
          onChange={(next) => onChange({ ...draft, severity: (next[0] as Severity | undefined) ?? null })}
        />
      </View>

      <Field
        testID={`${prefix}-year`}
        label={`${t('pr2.rx.year')} · ${t('common.optional')}`}
        value={draft.year}
        onChangeText={(year) => onChange({ ...draft, year: year.replace(/\D/g, '').slice(0, 4) })}
        keyboardType="number-pad"
        maxLength={4}
        placeholder={t('pr3.yearPlaceholder')}
        error={errors.year ? t(errors.year) : null}
      />
      <View style={styles.group}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {`${t('pr2.rx.month')} · ${t('common.optional')}`}
        </Text>
        <ChipGroup
          testID={`${prefix}-month`}
          allowNone
          options={MONTH_KEYS.map((key, i) => ({ value: String(i + 1), label: t(key) }))}
          selected={draft.month === null ? [] : [String(draft.month)]}
          onChange={(next) => onChange({ ...draft, month: next[0] === undefined ? null : Number(next[0]) })}
        />
        {errors.month ? (
          <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID={`${prefix}-month-error`}>
            {t(errors.month)}
          </Text>
        ) : (
          <Text variant="caption" style={{ color: c.text.tertiary }}>
            {t('pr2.rx.whenHint')}
          </Text>
        )}
      </View>

      <View style={styles.group}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('pr2.rx.done')}
        </Text>
        <ChipGroup
          testID={`${prefix}-done`}
          allowNone
          options={DONE_CHOICES.map((d) => ({ value: d, label: t(`pr2.done.${d}` as StringKey) }))}
          selected={draft.done ? [draft.done] : []}
          onChange={(next) => onChange({ ...draft, done: (next[0] as WhatWasDone | undefined) ?? null })}
        />
        {draft.done === 'OTHER' ? (
          <Field testID={`${prefix}-done-note`} label={t('pr2.rx.doneNote')} value={draft.doneNote} onChangeText={(doneNote) => onChange({ ...draft, doneNote })} maxLength={200} />
        ) : null}
      </View>
    </View>
  );
}

// ---- Screen C ---------------------------------------------------------------------------------------------------------

export interface AllergyFormViewProps {
  draft: EntryDraft;
  onDraftChange: (draft: EntryDraft) => void;
  suggestions: readonly AllergenSuggestion[];
  work: WorkStatus;
  /** The server said this name is already listed, or says something different. */
  refusal: SaveRefusal | null;
  offline: boolean;
  now: Date;
  onSave: () => void;
  /** "Add Another Reaction to It": the reaction joins the entry already listed. */
  onMerge: () => void;
  onViewExisting: (id: string) => void;
  /** Back or Cancel. The container asks "Discard this entry?" when something would be lost. */
  onBack: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** D15: the "Updated on another device" banner and its refresh sheet (editing an entry only). */
  changedSlot?: React.ReactNode;
}

export function AllergyFormView(p: AllergyFormViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const { draft } = p;
  const editing = draft.editingId !== null;
  const typed = draft.typed.trim();
  // "Add as typed" closes the list without picking a suggestion.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const listOpen = typed.length >= 2 && draft.match === null && closedFor !== draft.typed;
  const saving = p.work === 'saving';
  const missing = missingLine(draft);
  const canSave = canSaveEntry(draft, p.now) && !saving && !p.offline;
  const listed = p.refusal && p.refusal.kind !== 'failed' ? p.refusal : null;
  const name = typed || t('pr2.thisAllergy');
  const set = (patch: Partial<EntryDraft>) => p.onDraftChange({ ...draft, ...patch });
  return (
    <>
      <DetailLayout
        testID="allergy-form"
        title={editing ? t('pr2.form.editTitle') : t('pr2.form.addTitle')}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.work === 'failed' && !listed ? <ErrorNote testID="allergy-save-failed" body={saveErrorText('pr2.form.saveFailed')} /> : null}
            {p.offline ? <InfoNote testID="allergy-offline" body={t('pr2.form.offline')} /> : null}
            {missing ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="allergy-missing">
                {missing}
              </Text>
            ) : null}
            <PrimaryButton testID="allergy-save" label={saving ? t('pr2.form.saving') : t('pr2.form.save')} onPress={p.onSave} disabled={!canSave} />
          </View>
        }
      >
        {p.changedSlot ?? null}
        <Text variant="caption" style={{ color: c.text.tertiary }} testID="allergy-required-note">
          {t('pr2.form.required')}
        </Text>

        <View style={styles.group}>
          <Field
            testID="allergy-allergen"
            label={t('pr2.form.cause')}
            value={draft.match?.name ?? draft.typed}
            onChangeText={(text) => {
              setClosedFor(null);
              p.onDraftChange(typeAllergen(draft, text));
            }}
            placeholder={t('s04.allergenPlaceholder')}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={100}
          />
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr2.form.causeHint')}
          </Text>
          {listOpen ? (
            <View testID="allergy-suggestions" style={[styles.suggestions, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
              {p.suggestions.map((s) => (
                <Pressable
                  key={`${s.name}-${s.category}`}
                  testID={`allergy-suggestion-${s.name}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}, ${t(`pr2.type.${s.category}` as StringKey)}`}
                  onPress={() => p.onDraftChange(pickSuggestion(draft, s))}
                  style={[styles.suggestion, { borderBottomColor: c.bg.divider }]}
                >
                  <Text variant="bodyStrong" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {s.name}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.tertiary }}>
                    {t(`pr2.type.${s.category}` as StringKey)}
                  </Text>
                </Pressable>
              ))}
              {showAddAsTyped(draft, p.suggestions) ? (
                <Pressable
                  testID="allergy-add-as-typed"
                  accessibilityRole="button"
                  accessibilityLabel={t('s04.addAsTyped', { text: typed })}
                  onPress={() => setClosedFor(draft.typed)}
                  style={styles.suggestion}
                >
                  <Text variant="body" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {t('s04.addAsTyped', { text: typed })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {listed ? (
          <GlassCard testID="allergy-listed" style={styles.listed}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('pr2.form.dupTitle', { name })}
            </Text>
            <Text variant="body" style={{ color: c.text.secondary }} testID="allergy-listed-body">
              {listed.kind === 'differs' ? t('pr2.form.dupDiffers') : reactionHasContent(draft.reaction) ? t('pr2.form.dupBody') : t('pr2.form.dupReactionNeeded')}
            </Text>
            {listed.kind === 'listed' ? (
              <Button
                testID="allergy-listed-merge"
                label={t('pr2.form.dupAdd')}
                variant="primary"
                fullWidth
                onPress={p.onMerge}
                disabled={!reactionHasContent(draft.reaction) || saving || p.offline}
              />
            ) : null}
            <Button testID="allergy-listed-view" label={t('pr2.form.dupView')} variant="secondary" fullWidth onPress={() => p.onViewExisting(listed.existingId)} />
          </GlassCard>
        ) : null}

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr2.form.type')}
          </Text>
          <ChipGroup
            testID="allergy-type"
            allowNone
            options={TYPE_CHOICES.map((v) => ({ value: v, label: t(`pr2.type.${v}` as StringKey) }))}
            selected={draft.type ? [draft.type] : []}
            onChange={(next) => set({ type: (next[0] as TypeChoice | undefined) ?? null })}
          />
        </View>

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr2.form.kind')}
          </Text>
          <ChipGroup
            testID="allergy-kind"
            options={KINDS.map((k) => ({ value: k, label: t(`pr2.kindFull.${k}` as StringKey) }))}
            selected={draft.kind ? [draft.kind] : []}
            onChange={(next) => set({ kind: (next[0] as AllergyKind | undefined) ?? null })}
          />
          <Text variant="caption" style={{ color: c.text.tertiary }}>
            {t('pr2.form.kindHelp')}
          </Text>
        </View>

        <View style={styles.group}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr2.form.sure')}
          </Text>
          <ChipGroup
            testID="allergy-sure"
            options={CERTAINTIES.map((k) => ({ value: k, label: t(`pr2.certaintyFull.${k}` as StringKey) }))}
            selected={draft.certainty ? [draft.certainty] : []}
            onChange={(next) => set({ certainty: (next[0] as AllergyCertainty | undefined) ?? null })}
          />
          <Text variant="caption" style={{ color: c.text.tertiary }}>
            {t('pr2.form.sureHelp')}
          </Text>
        </View>

        {editing ? null : (
          <View style={styles.group}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('pr2.form.firstReaction')}
            </Text>
            <ReactionFields draft={draft.reaction} onChange={(reaction) => set({ reaction })} now={p.now} prefix="allergy-rx" />
          </View>
        )}

        <Field testID="allergy-notes" label={t('pr2.form.notes')} value={draft.notes} onChangeText={(notes) => set({ notes })} maxLength={1000} multiline />
      </DetailLayout>

      <Dialog
        visible={p.discardOpen}
        testID="allergy-discard"
        title={t('pr2.discardTitle')}
        primaryLabel={t('pr2.keepEditing')}
        onPrimary={p.onKeepEditing}
        secondaryLabel={t('pr2.discard')}
        onSecondary={p.onDiscard}
        onClose={p.onKeepEditing}
      />
    </>
  );
}

// ---- One reaction (add another, or edit one) ------------------------------------------------------------------------------

export interface ReactionFormViewProps {
  draft: ReactionDraft;
  onDraftChange: (draft: ReactionDraft) => void;
  /** The entry's name, so the person knows whose reaction this is. */
  name: string;
  now: Date;
  work: WorkStatus;
  offline: boolean;
  onSave: () => void;
  onBack: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** Only when editing a saved reaction. */
  onDelete?: () => void;
  deleteOpen: boolean;
  deleting: boolean;
  deleteFailed: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

export function ReactionFormView(p: ReactionFormViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const editing = p.draft.id !== null;
  const saving = p.work === 'saving';
  return (
    <>
      <DetailLayout
        testID="reaction-form"
        title={editing ? t('pr2.rx.editTitle') : t('pr2.rx.addTitle')}
        lead={p.name}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.work === 'failed' ? <ErrorNote testID="reaction-save-failed" body={saveErrorText('pr2.rx.failed')} /> : null}
            {p.offline ? <InfoNote testID="reaction-offline" body={t('pr2.form.offline')} /> : null}
            {!reactionHasContent(p.draft) ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="reaction-empty">
                {t('pr2.rx.empty')}
              </Text>
            ) : null}
            <PrimaryButton
              testID="reaction-save"
              label={saving ? t('pr2.form.saving') : t('pr2.rx.save')}
              onPress={p.onSave}
              disabled={!canSaveReaction(p.draft, p.now) || saving || p.offline}
            />
          </View>
        }
      >
        <ReactionFields draft={p.draft} onChange={p.onDraftChange} now={p.now} prefix="reaction" />
        {editing && p.onDelete ? <LinkButton testID="reaction-delete" label={t('pr2.rx.delete')} tone="danger" onPress={p.onDelete} /> : null}
      </DetailLayout>
      <Dialog
        visible={p.discardOpen}
        testID="reaction-discard"
        title={t('pr2.discardTitle')}
        primaryLabel={t('pr2.keepEditing')}
        onPrimary={p.onKeepEditing}
        secondaryLabel={t('pr2.discard')}
        onSecondary={p.onDiscard}
        onClose={p.onKeepEditing}
      />
      <Dialog
        visible={p.deleteOpen}
        testID="reaction-delete-dialog"
        title={t('pr2.rx.delete') + '?'}
        body={p.deleteFailed ? saveErrorText('pr2.rx.deleteFailed') : undefined}
        primaryLabel={p.deleting ? t('pr2.removing') : t('pr2.removeConfirm')}
        onPrimary={p.onConfirmDelete}
        secondaryLabel={t('common.cancel')}
        onSecondary={p.onCancelDelete}
        destructive
        onClose={p.onCancelDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fields: { gap: space.md },
  group: { gap: space.xs },
  footer: { gap: space.sm },
  listed: { gap: space.sm },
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
