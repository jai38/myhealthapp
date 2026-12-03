// S04 Your health profile, with its data (Phase 6 task 9). Used in three places:
//   onboarding: after S03 in sign-up (step 2 of 2; Skip and Continue)
//   missing:    from S05's "Complete your health profile" card, only the missing items
//   edit:       from the Profile tab, everything
// Builds against the draft API (backend issue #14), behind the dev switch
// (services/config/healthProfile.ts).
//
// Continue saves the changed parts once they're valid. Skip saves only the valid parts and
// leaves; an invalid value is never sent (rule 13). Allergies are stored only (hard rule 4).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { Allergy, AllergenSuggestion, HealthProfile, ProfileItem } from '../../services/profile/health-profile-types';
import { PrimaryButton } from '../../design/components/Glass';
import { ErrorNote, SigninLayout } from '../signin/SigninParts';
import {
  EMPTY_ALLERGY,
  EMPTY_S04,
  allergyBody,
  canSaveAllergy,
  draftFromAllergy,
  formFromProfile,
  hasErrors,
  isAllergyDraftStarted,
  isEmptyPatch,
  profilePatch,
  validateS04,
  visibleItems,
  type AllergyDraft,
  type S04Form,
} from './healthProfileModel';
import { S04HealthProfile, type AllergySaveStatus, type S04Mode, type S04Status } from './S04HealthProfile';

export interface HealthProfileFlowProps {
  mode: S04Mode;
  /** Continue, Save or Skip finished; the latest profile, when one loaded. */
  onDone: (profile: HealthProfile | null) => void;
  onBack?: () => void;
  store?: HealthProfileStore;
  /** Wait after typing before asking for allergen suggestions. */
  suggestDelayMs?: number;
}

type Load = 'loading' | 'ready' | 'failed';

export function HealthProfileFlow({ mode, onDone, onBack, store = healthProfileStore, suggestDelayMs = 250 }: HealthProfileFlowProps) {
  const { color: c } = useTheme();
  const [load, setLoad] = useState<Load>('loading');
  const [saved, setSaved] = useState<HealthProfile | null>(store.get());
  const [form, setForm] = useState<S04Form>(() => formFromProfile(store.get()));
  // The items the S05 card asked for, fixed when the screen opens so they don't vanish as filled.
  const [missing, setMissing] = useState<ProfileItem[]>(store.get()?.completeness.missing ?? []);
  const [allergies, setAllergies] = useState<Allergy[]>(store.get()?.allergies ?? []);
  const [draft, setDraft] = useState<AllergyDraft>(EMPTY_ALLERGY);
  const [suggestions, setSuggestions] = useState<AllergenSuggestion[]>([]);
  const [adding, setAdding] = useState(false);
  const [allergySave, setAllergySave] = useState<AllergySaveStatus>('idle');
  const [unsavedAllergy, setUnsavedAllergy] = useState(false);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [status, setStatus] = useState<S04Status>('idle');
  const [skipFailed, setSkipFailed] = useState(false);
  const allergiesChanged = useRef(false);

  const fetchProfile = useCallback(async () => {
    setLoad('loading');
    try {
      const p = await store.load();
      setSaved(p);
      setForm(formFromProfile(p));
      setMissing(p.completeness.missing);
      setAllergies(p.allergies);
      setLoad('ready');
    } catch {
      // A new account has nothing saved yet: sign-up carries on with an empty form.
      if (mode === 'onboarding') {
        setSaved(null);
        setForm(EMPTY_S04);
        setLoad('ready');
      } else {
        setLoad('failed');
      }
    }
  }, [store, mode]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  // Allergen suggestions (R2), a moment after typing stops. A failure just means no list;
  // "Add as typed" still works.
  useEffect(() => {
    const q = draft.typed.trim();
    if (draft.match || q.length < 2) {
      setSuggestions([]);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      store.service
        .suggestions(q)
        .then((s) => live && setSuggestions(s))
        .catch(() => live && setSuggestions([]));
    }, suggestDelayMs);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [draft.typed, draft.match, store, suggestDelayMs]);

  const changeDraft = (next: AllergyDraft) => {
    setDraft(next);
    setUnsavedAllergy(false);
    if (allergySave === 'failed') setAllergySave('idle');
  };

  const saveAllergy = async () => {
    if (!canSaveAllergy(draft) || allergySave === 'saving') return;
    setAllergySave('saving');
    try {
      const body = allergyBody(draft);
      if (draft.editingId) {
        const updated = await store.service.updateAllergy(draft.editingId, body);
        setAllergies((list) => list.map((a) => (a.id === updated.id ? updated : a)));
      } else {
        const added = await store.service.addAllergy(body);
        setAllergies((list) => [...list, added]);
      }
      allergiesChanged.current = true;
      setDraft(EMPTY_ALLERGY);
      setAdding(false);
      setUnsavedAllergy(false);
      setAllergySave('idle');
    } catch {
      setAllergySave('failed');
    }
  };

  const confirmRemove = async (id: string) => {
    setRemoveFailed(false);
    try {
      await store.service.deleteAllergy(id);
      setAllergies((list) => list.filter((a) => a.id !== id));
      allergiesChanged.current = true;
      setConfirmingRemoveId(null);
      if (draft.editingId === id) setDraft(EMPTY_ALLERGY);
    } catch {
      setRemoveFailed(true);
    }
  };

  /** Shares the result with Today and Profile, then leaves. */
  const finish = async (profile: HealthProfile | null) => {
    let latest = profile;
    if (allergiesChanged.current || !latest) {
      // Allergies were saved one by one: fetch once more for the new completeness count.
      latest = await store.load().catch(() => latest);
    }
    if (latest) store.set(latest);
    onDone(latest);
  };

  const onContinue = async () => {
    if (status === 'saving') return;
    setShowErrors(true);
    if (hasErrors(validateS04(form))) return;
    // An allergy typed but not saved would be lost: ask to save or clear it first.
    if (form.allergyStatus === 'HAS_ALLERGIES' && isAllergyDraftStarted(draft)) {
      setUnsavedAllergy(true);
      return;
    }
    const patch = profilePatch(form, saved);
    if (isEmptyPatch(patch)) return finish(saved);
    setStatus('saving');
    try {
      const next = await store.service.save(patch);
      setStatus('idle');
      await finish(next);
    } catch {
      setStatus('saveFailed');
    }
  };

  const onSkip = async () => {
    if (status === 'saving') return;
    // Skip keeps whatever is valid. If saving fails, a second Skip leaves without it.
    const patch = profilePatch(form, saved);
    if (isEmptyPatch(patch) || skipFailed) return finish(saved);
    setStatus('saving');
    try {
      const next = await store.service.save(patch);
      setStatus('idle');
      await finish(next);
    } catch {
      setStatus('saveFailed');
      setSkipFailed(true);
    }
  };

  if (load !== 'ready') {
    return (
      <SigninLayout
        testID="s04-loading"
        footer={
          load === 'failed' ? (
            <PrimaryButton testID="s04-retry" label={t('common.retry')} onPress={() => void fetchProfile()} />
          ) : undefined
        }
      >
        <View style={styles.center}>
          {load === 'failed' ? (
            <ErrorNote testID="s04-load-failed" body={t('s04.loadFailed')} />
          ) : (
            <ActivityIndicator accessibilityLabel={t('common.loading')} color={c.action.blue} />
          )}
        </View>
      </SigninLayout>
    );
  }

  return (
    <S04HealthProfile
      mode={mode}
      form={form}
      onChange={(next) => {
        setForm(next);
        if (status === 'saveFailed') setStatus('idle');
      }}
      visible={visibleItems(mode === 'missing' ? 'missing' : 'all', missing)}
      showErrors={showErrors}
      status={status}
      allergies={allergies}
      draft={draft}
      onDraftChange={changeDraft}
      suggestions={suggestions}
      addingAllergy={adding}
      onAddAnother={() => {
        setDraft(EMPTY_ALLERGY);
        setAdding(true);
      }}
      onSaveAllergy={() => void saveAllergy()}
      onCancelAllergy={() => {
        setDraft(EMPTY_ALLERGY);
        setAdding(false);
        setUnsavedAllergy(false);
        setAllergySave('idle');
      }}
      allergySave={allergySave}
      unsavedAllergy={unsavedAllergy}
      onEditAllergy={(a) => {
        setDraft(draftFromAllergy(a));
        setAdding(true);
        setConfirmingRemoveId(null);
      }}
      confirmingRemoveId={confirmingRemoveId}
      onAskRemove={(id) => {
        setRemoveFailed(false);
        setConfirmingRemoveId(id);
      }}
      onCancelRemove={() => {
        setRemoveFailed(false);
        setConfirmingRemoveId(null);
      }}
      onConfirmRemove={(id) => void confirmRemove(id)}
      removeFailed={removeFailed}
      onContinue={() => void onContinue()}
      onSkip={mode === 'onboarding' ? () => void onSkip() : undefined}
      onBack={onBack}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'stretch', paddingTop: 80 },
});
