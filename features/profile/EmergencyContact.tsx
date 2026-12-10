// PR-01 §2 / PR-03 D4 · Emergency contact: a name, a relationship and a phone number, all
// optional, at least one needed. Save replaces the whole contact; Remove deletes it. Only the
// patient sees it in this phase (the emergency card that shows it to others is a later phase).
//
// Not here yet: "Pick from contacts" needs the phone's contact picker, which isn't in the app.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Dialog } from '../../design/components/Containers/Dialog';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import {
  emergencyContactStore,
  type EmergencyContactState,
  type EmergencyContactStore,
} from '../../services/profile/emergency-contact-service';
import { ErrorNote, Field, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, StaleNote } from './ProfileParts';
import { EMPTY_CONTACT, canSaveContact, contactBody, contactDraftFrom, type ContactDraft } from './profileModel';
import { useResource } from './useResource';

type Work = 'idle' | 'saving' | 'failed';

export interface EmergencyContactViewProps {
  /** null while it hasn't loaded; { contact: null } when none is saved. */
  state: EmergencyContactState | null;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
  draft: ContactDraft;
  onDraftChange: (draft: ContactDraft) => void;
  work: Work;
  /** The server said the phone number isn't a valid mobile number. */
  phoneInvalid: boolean;
  onSave: () => void;
  removeOpen: boolean;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onConfirmRemove: () => void;
  removeFailed: boolean;
}

export function EmergencyContactView(p: EmergencyContactViewProps) {
  const stale = p.failed && p.state !== null;
  const saving = p.work === 'saving';
  const hasSaved = p.state?.contact != null;
  return (
    <>
      <DetailLayout
        testID="emergency-contact"
        title={t('em.title')}
        lead={t('em.lead')}
        onBack={p.onBack}
        footer={
          p.state === null ? undefined : (
            <View style={styles.footer}>
              {p.work === 'failed' ? <ErrorNote testID="em-save-failed" body={t('em.saveFailed')} /> : null}
              <PrimaryButton testID="em-save" label={saving ? t('s04.savingAllergy') : t('pr3.save')} onPress={p.onSave} disabled={!canSaveContact(p.draft) || saving} />
            </View>
          )
        }
      >
        {stale ? <StaleNote onRetry={p.onRetry} /> : null}
        {p.state === null ? (
          p.failed ? (
            <LoadFailed onRetry={p.onRetry} />
          ) : (
            <LoadingBlock testID="em-loading" />
          )
        ) : (
          <>
            {!hasSaved ? <InfoNote testID="em-empty" body={t('em.empty')} /> : null}
            <Field testID="em-name" label={t('em.name')} value={p.draft.name} onChangeText={(name) => p.onDraftChange({ ...p.draft, name })} maxLength={100} autoCapitalize="words" autoComplete="name" />
            <Field
              testID="em-relationship"
              label={t('em.relationship')}
              value={p.draft.relationship}
              onChangeText={(relationship) => p.onDraftChange({ ...p.draft, relationship })}
              maxLength={50}
              autoCapitalize="words"
              placeholder={t('em.relationshipPlaceholder')}
            />
            <Field
              testID="em-phone"
              label={t('em.phone')}
              value={p.draft.phone}
              onChangeText={(phone) => p.onDraftChange({ ...p.draft, phone })}
              maxLength={32}
              keyboardType="phone-pad"
              autoComplete="tel"
              error={p.phoneInvalid ? t('em.phoneInvalid') : null}
            />
            {!canSaveContact(p.draft) ? (
              <InfoNote testID="em-need-one" body={t('em.needOne')} />
            ) : null}
            {hasSaved ? <LinkButton testID="em-remove" label={t('em.remove')} tone="danger" onPress={p.onAskRemove} /> : null}
          </>
        )}
      </DetailLayout>
      <Dialog
        visible={p.removeOpen}
        testID="em-remove-dialog"
        title={t('em.removeTitle')}
        body={p.removeFailed ? t('em.removeFailed') : t('em.removeBody')}
        primaryLabel={t('em.removeConfirm')}
        onPrimary={p.onConfirmRemove}
        secondaryLabel={t('common.cancel')}
        onSecondary={p.onCancelRemove}
        destructive
        onClose={p.onCancelRemove}
      />
    </>
  );
}

export function EmergencyContactScreen({ onBack, store = emergencyContactStore }: { onBack: () => void; store?: EmergencyContactStore }) {
  const resource = useResource(store);
  // The form starts from what loaded, once, so a later reload never overwrites typing.
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const [work, setWork] = useState<Work>('idle');
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);

  const shown = draft ?? (resource.data ? contactDraftFrom(resource.data.contact) : EMPTY_CONTACT);

  const save = async () => {
    setWork('saving');
    setPhoneInvalid(false);
    try {
      const contact = await store.service.save(contactBody(shown));
      store.set({ contact });
      onBack();
    } catch (e) {
      if (e instanceof ApiError && e.statusCode === 400 && e.fields?.some((f) => f.path === 'phone')) {
        setPhoneInvalid(true);
        setWork('idle');
      } else {
        setWork('failed');
      }
    }
  };

  const remove = async () => {
    setRemoveFailed(false);
    try {
      await store.service.remove();
      store.set({ contact: null });
      onBack();
    } catch (e) {
      // Already gone (404) is the same as removed.
      if (e instanceof ApiError && e.statusCode === 404) {
        store.set({ contact: null });
        onBack();
        return;
      }
      setRemoveFailed(true);
    }
  };

  return (
    <EmergencyContactView
      state={resource.data}
      failed={resource.failed}
      onRetry={resource.reload}
      onBack={onBack}
      draft={shown}
      onDraftChange={(next) => {
        setWork('idle');
        setPhoneInvalid(false);
        setDraft(next);
      }}
      work={work}
      phoneInvalid={phoneInvalid}
      onSave={save}
      removeOpen={removeOpen}
      onAskRemove={() => setRemoveOpen(true)}
      onCancelRemove={() => {
        setRemoveOpen(false);
        setRemoveFailed(false);
      }}
      onConfirmRemove={remove}
      removeFailed={removeFailed}
    />
  );
}

const styles = StyleSheet.create({
  footer: { gap: space.sm },
});
