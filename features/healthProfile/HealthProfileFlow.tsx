// S04 Your health profile, with its data (Phase 6 task 9). Used in three places:
//   onboarding: after S03 in sign-up (step 2 of 2; Skip and Continue)
//   missing:    from S05's "Complete your health profile" card, only the missing items
//   edit:       from the Profile tab, everything
//
// Continue saves what's filled in once it's valid (an invalid value is never sent, rule 13).
// Skip for Now saves nothing and leaves. An allergy already saved with its own Save Allergy
// button stays saved. Allergies are stored only (hard rule 4).
import { RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { Allergy, HealthProfile, ProfileItem } from '../../services/profile/health-profile-types';
import { PrimaryButton } from '../../design/components/Glass';
import { ErrorNote, SigninLayout } from '../signin/SigninParts';
import {
  EMPTY_ALLERGY,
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
import { suggestAllergens } from './allergenList';
import { S04HealthProfile, type AllergySaveStatus, type S04Mode, type S04Status } from './S04HealthProfile';

export interface HealthProfileFlowProps {
  mode: S04Mode;
  /** Continue, Save or Skip finished; the latest profile, when one loaded. */
  onDone: (profile: HealthProfile | null) => void;
  onBack?: () => void;
  store?: HealthProfileStore;
}

type Load = 'loading' | 'ready' | 'failed';

export function HealthProfileFlow({ mode, onDone, onBack, store = healthProfileStore }: HealthProfileFlowProps) {
  const { color: c } = useTheme();
  // A profile already on the phone (Today and Profile load it) opens the form at once; the fresh copy is fetched
  // behind it. Only a first open with nothing loaded waits for the server.
  const [load, setLoad] = useState<Load>(() => (store.get() ? 'ready' : 'loading'));
  // True once the person changed anything: a late answer then never replaces what they typed.
  const touched = useRef(false);
  const [saved, setSaved] = useState<HealthProfile | null>(store.get());
  const [form, setForm] = useState<S04Form>(() => formFromProfile(store.get()));
  // The items the S05 card asked for, fixed when the screen opens so they don't vanish as filled.
  const [missing, setMissing] = useState<ProfileItem[]>(store.get()?.completeness.missing ?? []);
  const [allergies, setAllergies] = useState<Allergy[]>(store.get()?.allergies ?? []);
  const [draft, setDraft] = useState<AllergyDraft>(EMPTY_ALLERGY);
  const [adding, setAdding] = useState(false);
  const [allergySave, setAllergySave] = useState<AllergySaveStatus>('idle');
  const [unsavedAllergy, setUnsavedAllergy] = useState(false);
  // DA-04: "Yes, I have known allergies" with none saved is never dropped silently: Continue asks for one.
  const [needAllergy, setNeedAllergy] = useState(false);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [status, setStatus] = useState<S04Status>('idle');
  const allergiesChanged = useRef(false);
  // D15, T02-04: the save carries the updatedAt of the copy the form was filled from.
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: touched.current,
    reload: () => {
      touched.current = false;
      void fetchProfileRef.current();
    },
  });
  const fetchProfileRef = useRef(async () => {});

  const fetchProfile = useCallback(async () => {
    const shown = store.get();
    if (!shown) setLoad('loading');
    try {
      const p = await store.load();
      // Refreshing behind an open form: the newer copy is used only while nothing was changed on screen. `saved`
      // stays the copy the form was filled from, so the save sends exactly what the person changed.
      if (shown && touched.current) return;
      setSaved(p);
      setForm(formFromProfile(p));
      // The fields on screen never change under the person: "missing" is fixed by the first copy shown.
      if (!shown) setMissing(p.completeness.missing);
      setAllergies(p.allergies);
      setLoad('ready');
    } catch {
      // The copy on the phone stays open; a save still goes to the server and reports its own failure.
      if (shown) return;
      // A new account has nothing saved yet: sign-up carries on with an empty form.
      if (mode === 'onboarding') {
        setSaved(null);
        setForm(formFromProfile(null));
        setLoad('ready');
      } else {
        setLoad('failed');
      }
    }
  }, [store, mode]);

  fetchProfileRef.current = fetchProfile;

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  // Allergen suggestions come from a short list on the phone: no lookup, so they work offline.
  // "Add as typed" is always there too.
  const suggestions = useMemo(() => (draft.match ? [] : suggestAllergens(draft.typed)), [draft.typed, draft.match]);

  const changeDraft = (next: AllergyDraft) => {
    touched.current = true;
    setDraft(next);
    setUnsavedAllergy(false);
    setNeedAllergy(false);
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
    if (form.allergyStatus === 'HAS_ALLERGIES' && allergies.length === 0) {
      setNeedAllergy(true);
      return;
    }
    const patch = profilePatch(form, saved);
    if (isEmptyPatch(patch)) return finish(saved);
    setStatus('saving');
    try {
      const next = await store.service.save(patch, saved?.updatedAt ?? null);
      setStatus('idle');
      await finish(next);
    } catch (e) {
      if (isChangedElsewhere(e)) {
        changedElsewhere.mark();
        setStatus('idle');
      } else setStatus('saveFailed');
    }
  };

  // Skip for Now: nothing in the form is sent. What was typed is dropped.
  const onSkip = async () => {
    if (status === 'saving') return;
    await finish(saved);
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
    <>
    <S04HealthProfile
      changed={changedElsewhere.changed ? { onRefresh: changedElsewhere.onRefresh } : undefined}
      mode={mode}
      form={form}
      onChange={(next) => {
        touched.current = true;
        setForm(next);
        if (next.allergyStatus !== 'HAS_ALLERGIES') setNeedAllergy(false);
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
        touched.current = true;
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
      needAllergy={needAllergy}
      onEditAllergy={(a) => {
        touched.current = true;
        setDraft(draftFromAllergy(a));
        setAdding(true);
        setConfirmingRemoveId(null);
      }}
      confirmingRemoveId={confirmingRemoveId}
      onAskRemove={(id) => {
        touched.current = true;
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
    <RefreshLoseSheet prefix="s04" state={changedElsewhere} />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'stretch', paddingTop: 80 },
});
