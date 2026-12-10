// PR-02 · Allergies & Reactions, scoped to what the API stores today: the allergen (as typed, or
// matched from the bundled list), one reaction, a severity, and the answer to "any known
// allergies?" (has / none known / not sure). Add, edit and remove.
//
// Not here yet, because the API has no field for it: allergy kind, "how sure", several
// reactions, notes, dates, sources, the Removed list and Restore.
//
// Allergies are stored and shown, never acted on (D3): every row looks the same whatever its
// severity, and nothing outside this screen reads them.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Dialog } from '../../design/components/Containers/Dialog';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { Allergy, AllergenSuggestion, AllergyStatus, HealthProfile, Severity } from '../../services/profile/health-profile-types';
import { suggestAllergens } from '../healthProfile/allergenList';
import {
  CATEGORY_KEYS,
  EMPTY_ALLERGY,
  SEVERITIES,
  SEVERITY_KEYS,
  allergenFieldText,
  allergyBody,
  canSaveAllergy,
  draftFromAllergy,
  pickSuggestion,
  showAddAsTyped,
  typeAllergen,
  type AllergyDraft,
} from '../healthProfile/healthProfileModel';
import { ErrorNote, Field, LinkButton } from '../signin/SigninParts';
import { AddBar, DetailLayout, LoadFailed, LoadingBlock, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import { ALLERGY_GROUP_KEYS, allergyCard, allergyPatchBody, allergyLine, allergyName, groupAllergies } from './profileModel';
import { useResource } from './useResource';

export type WorkStatus = 'idle' | 'saving' | 'failed';

// ---- List ---------------------------------------------------------------------------------------------

export interface AllergiesViewProps {
  profile: HealthProfile | null;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onEdit: (allergy: Allergy) => void;
  onChooseStatus: (status: Exclude<AllergyStatus, 'HAS_ALLERGIES'>) => void;
  /** The answer being saved, or a failed save, for the status card. */
  statusWork: WorkStatus;
}

export function AllergiesView(p: AllergiesViewProps) {
  const { color: c } = useTheme();
  const stale = p.failed && p.profile !== null;
  const card = p.profile ? allergyCard(p.profile) : null;
  const busy = p.statusWork === 'saving';
  return (
    <DetailLayout testID="allergies" title={t('pr2.title')} lead={t('pr2.lead')} onBack={p.onBack}>
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
      {p.profile === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="allergies-loading" />
        )
      ) : (
        <>
          {card !== null && card !== 'none' ? (
            <GlassCard testID={`allergies-card-${card}`} style={styles.cardStack}>
              <Text variant="title3" style={{ color: c.text.primary }}>
                {t(card === 'noneKnown' ? 'pr2.noneTitle' : card === 'notSure' ? 'pr2.notSureTitle' : 'pr2.unansweredTitle')}
              </Text>
              <Text variant="body" style={{ color: c.text.secondary }}>
                {t(card === 'noneKnown' ? 'pr2.noneBody' : card === 'notSure' ? 'pr2.notSureBody' : 'pr2.unansweredBody')}
              </Text>
              {p.statusWork === 'failed' ? <ErrorNote testID="allergies-status-failed" body={t('pr2.statusFailed')} /> : null}
              <View style={styles.buttons}>
                <Button testID="allergies-add-one" label={t(card === 'unanswered' ? 'pr2.yesHave' : 'pr2.addOne')} variant="secondary" fullWidth onPress={p.onAdd} disabled={busy} />
                {card !== 'noneKnown' ? (
                  <Button testID="allergies-choose-none" label={t('pr2.noKnown')} variant="secondary" fullWidth onPress={() => p.onChooseStatus('NONE_KNOWN')} disabled={busy} />
                ) : null}
                {card === 'unanswered' ? (
                  <Button testID="allergies-choose-notsure" label={t('pr2.notSure')} variant="secondary" fullWidth onPress={() => p.onChooseStatus('NOT_SURE')} disabled={busy} />
                ) : null}
              </View>
            </GlassCard>
          ) : null}
          {groupAllergies(p.profile.allergies).map((group) => (
            <View key={group.key} style={styles.group} testID={`allergies-group-${group.key}`}>
              <SectionLabel>{t(ALLERGY_GROUP_KEYS[group.key])}</SectionLabel>
              <RowGroup>
                {group.items.map((a) => (
                  <NavRow
                    key={a.id}
                    testID={`allergy-${a.id}`}
                    title={allergyName(a)}
                    subtitle={allergyLine(a) || undefined}
                    accessibilityLabel={t('pr2.rowSpoken', { name: allergyName(a), detail: allergyLine(a) || t('pr2.noDetail') })}
                    onPress={() => p.onEdit(a)}
                  />
                ))}
              </RowGroup>
            </View>
          ))}
          {p.profile.allergies.length > 0 ? <AddBar testID="allergies-add" label={t('pr2.add')} onPress={p.onAdd} /> : null}
        </>
      )}
    </DetailLayout>
  );
}

// ---- Add / edit -----------------------------------------------------------------------------------------

export interface AllergyFormViewProps {
  draft: AllergyDraft;
  onDraftChange: (draft: AllergyDraft) => void;
  suggestions: readonly AllergenSuggestion[];
  work: WorkStatus;
  onSave: () => void;
  /** Back or Cancel. The container asks "Discard this entry?" when something would be lost. */
  onBack: () => void;
  onRemove: () => void;
  removeFailed: boolean;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  removeOpen: boolean;
  removing: boolean;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
}

export function AllergyFormView(p: AllergyFormViewProps) {
  const { color: c } = useTheme();
  const { draft } = p;
  const editing = draft.editingId !== null;
  const typed = draft.typed.trim();
  // "Add as typed" closes the list without picking a suggestion.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const listOpen = typed.length >= 2 && draft.match === null && closedFor !== draft.typed;
  const saving = p.work === 'saving';
  const name = typed || t('pr2.thisAllergy');
  return (
    <>
      <DetailLayout
        testID="allergy-form"
        title={editing ? t('pr2.editTitle') : t('pr2.addTitle')}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.work === 'failed' ? <ErrorNote testID="allergy-save-failed" body={t('pr2.saveFailed')} /> : null}
            <PrimaryButton
              testID="allergy-save"
              label={saving ? t('s04.savingAllergy') : t('pr3.save')}
              onPress={p.onSave}
              disabled={!canSaveAllergy(draft) || saving}
            />
          </View>
        }
      >
        <View style={styles.formGroup}>
          <Field
            testID="allergy-allergen"
            label={t('s04.allergen')}
            value={allergenFieldText(draft)}
            onChangeText={(text) => {
              setClosedFor(null);
              p.onDraftChange(typeAllergen(draft, text));
            }}
            placeholder={t('s04.allergenPlaceholder')}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={100}
          />
          {draft.match ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="allergy-category">
              {t(CATEGORY_KEYS[draft.match.category])}
            </Text>
          ) : null}
          {listOpen ? (
            <View testID="allergy-suggestions" style={[styles.suggestions, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
              {p.suggestions.map((s) => (
                <Pressable
                  key={`${s.name}-${s.category}`}
                  testID={`allergy-suggestion-${s.name}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}, ${t(CATEGORY_KEYS[s.category])}`}
                  onPress={() => p.onDraftChange(pickSuggestion(draft, s))}
                  style={[styles.suggestion, { borderBottomColor: c.bg.divider }]}
                >
                  <Text variant="bodyStrong" style={{ color: c.text.primary, flexShrink: 1 }}>
                    {s.name}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.tertiary }}>
                    {t(CATEGORY_KEYS[s.category])}
                  </Text>
                </Pressable>
              ))}
              {showAddAsTyped(draft, [...p.suggestions]) ? (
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

        <Field
          testID="allergy-reaction"
          label={`${t('s04.reaction')} · ${t('common.optional')}`}
          value={draft.reaction}
          onChangeText={(reaction) => p.onDraftChange({ ...draft, reaction })}
          placeholder={t('s04.reactionPlaceholder')}
          maxLength={200}
        />

        <View style={styles.formGroup}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {`${t('s04.severity')} · ${t('common.optional')}`}
          </Text>
          <ChipGroup
            testID="allergy-severity"
            allowNone
            options={SEVERITIES.map((s) => ({ value: s, label: t(SEVERITY_KEYS[s]) }))}
            selected={draft.severity ? [draft.severity] : []}
            onChange={(next) => p.onDraftChange({ ...draft, severity: (next[0] as Severity | undefined) ?? null })}
          />
        </View>

        {editing ? <LinkButton testID="allergy-remove" label={t('pr2.remove')} tone="danger" onPress={p.onRemove} /> : null}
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
      <Dialog
        visible={p.removeOpen}
        testID="allergy-remove-dialog"
        title={t('s04.removeTitle', { name })}
        body={p.removeFailed ? t('s04.allergyRemoveFailed') : t('s04.removeBody')}
        primaryLabel={p.removing ? t('pr2.removing') : t('s04.removeConfirm')}
        onPrimary={p.onConfirmRemove}
        secondaryLabel={t('common.cancel')}
        onSecondary={p.onCancelRemove}
        destructive
        onClose={p.onCancelRemove}
      />
    </>
  );
}

// ---- Container ---------------------------------------------------------------------------------------------

export function AllergiesScreen({ onBack, store = healthProfileStore }: { onBack: () => void; store?: HealthProfileStore }) {
  const profile = useResource(store);
  const [form, setForm] = useState<{ draft: AllergyDraft; original: AllergyDraft } | null>(null);
  const [statusWork, setStatusWork] = useState<WorkStatus>('idle');
  const [work, setWork] = useState<WorkStatus>('idle');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);

  const openForm = (draft: AllergyDraft) => {
    setWork('idle');
    setForm({ draft, original: draft });
  };
  const closeForm = () => {
    setForm(null);
    setDiscardOpen(false);
    setRemoveOpen(false);
    setRemoveFailed(false);
  };

  if (form === null) {
    return (
      <AllergiesView
        profile={profile.data}
        failed={profile.failed}
        onRetry={profile.reload}
        onBack={onBack}
        onAdd={() => openForm(EMPTY_ALLERGY)}
        onEdit={(a) => openForm(draftFromAllergy(a))}
        statusWork={statusWork}
        onChooseStatus={async (allergyStatus) => {
          setStatusWork('saving');
          try {
            store.set(await store.service.save({ allergyStatus }));
            setStatusWork('idle');
          } catch {
            setStatusWork('failed');
          }
        }}
      />
    );
  }

  const { draft, original } = form;
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);

  const save = async () => {
    setWork('saving');
    try {
      if (draft.editingId) await store.service.updateAllergy(draft.editingId, allergyPatchBody(draft));
      else await store.service.addAllergy(allergyBody(draft));
      // Saving an allergy also sets the answer to "has allergies" on the server: load it back.
      await store.load();
      closeForm();
    } catch {
      setWork('failed');
    }
  };

  const confirmRemove = async () => {
    if (!draft.editingId) return;
    setRemoving(true);
    setRemoveFailed(false);
    try {
      await store.service.deleteAllergy(draft.editingId);
      await store.load();
      closeForm();
    } catch {
      setRemoveFailed(true);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <AllergyFormView
      draft={draft}
      onDraftChange={(next) => setForm({ draft: next, original })}
      suggestions={suggestAllergens(draft.match ? '' : draft.typed)}
      work={work}
      onSave={save}
      onBack={() => (dirty ? setDiscardOpen(true) : closeForm())}
      onRemove={() => setRemoveOpen(true)}
      removeFailed={removeFailed}
      discardOpen={discardOpen}
      onDiscard={closeForm}
      onKeepEditing={() => setDiscardOpen(false)}
      removeOpen={removeOpen}
      removing={removing}
      onConfirmRemove={confirmRemove}
      onCancelRemove={() => {
        setRemoveOpen(false);
        setRemoveFailed(false);
      }}
    />
  );
}

const styles = StyleSheet.create({
  cardStack: { gap: space.sm },
  buttons: { gap: space.sm },
  group: { gap: space.sm },
  footer: { gap: space.sm },
  formGroup: { gap: space.xs },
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
