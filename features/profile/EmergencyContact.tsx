// PR-01 §2 / PR-03 D4 · Emergency contact: a name, a relationship and a phone number, all
// optional, at least one needed. Save replaces the whole contact; Remove deletes it. Only the
// patient sees it in this phase (the emergency card that shows it to others is a later phase).
//
// "Pick from contacts" (Phase 9 T14) opens the phone's own picker for ONE contact and prefills the name and
// number. It asks for no address-book access, and the person confirms before Save.
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import { ChangedElsewhereBanner, RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Button } from '../../design/components/Actions/Button';
import { PrimaryButton } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { devicePicker, type ContactPicker } from '../../services/profile/contact-picker';
import {
  emergencyContactStore,
  type EmergencyContactState,
  type EmergencyContactStore,
} from '../../services/profile/emergency-contact-service';
import { ErrorNote, Field, FieldLabel, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, StaleNote } from './ProfileParts';
import { EMPTY_CONTACT, canSaveContact, contactBody, contactDraftFrom, type ContactDraft } from './profileModel';
import { useResource } from './useResource';
import { useDiscardGuard } from '../shell/useDiscardGuard';

type Work = 'idle' | 'saving' | 'failed';
export type PickResult = 'none' | 'filled' | 'noNumber' | 'failed';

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
  /** Opens the phone's contact picker. */
  onPick?: () => void;
  /** What happened the last time: filled in from a contact, the contact had no number, or the picker would not open. */
  pick?: PickResult;
  removeOpen: boolean;
  onAskRemove: () => void;
  onCancelRemove: () => void;
  onConfirmRemove: () => void;
  removeFailed: boolean;
  /** D15: the "Updated on another device" banner and its refresh sheet. */
  changedSlot?: React.ReactNode;
}

/** The relationship chips on the board. A value typed before this screen had chips stays as one more chip, selected. */
const RELATIONSHIPS = ['Spouse', 'Parent', 'Child', 'Brother', 'Sister', 'Friend', 'Other'] as const;
function relationshipOptions(current: string): { value: string; label: string }[] {
  const known: string[] = [...RELATIONSHIPS];
  const own = current.trim();
  if (own && !known.includes(own)) known.push(own);
  return known.map((value) => ({ value, label: value }));
}

/** "+91" shows in its own box; the number field holds the rest. Another country's "+" number stays whole in the field. */
export function phoneParts(phone: string): { prefix: boolean; national: string } {
  const text = phone.trim();
  if (text.startsWith('+91')) return { prefix: true, national: text.slice(3).trim() };
  if (text.startsWith('+')) return { prefix: false, national: phone };
  return { prefix: true, national: phone };
}
/** What the draft's phone becomes when the field is typed in. A saved +91 number keeps its +91. */
export function phoneFrom(current: string, typed: string): string {
  if (typed.startsWith('+')) return typed;
  return current.trim().startsWith('+91') ? `+91${typed.replace(/\s+/g, '')}` : typed;
}

export function EmergencyContactView(p: EmergencyContactViewProps) {
  const { color: c } = useTheme();
  const stale = p.failed && p.state !== null;
  const saving = p.work === 'saving';
  const hasSaved = p.state?.contact != null;
  const canWrite = useCanWrite();
  if (!canWrite) {
    const saved = p.state?.contact ?? null;
    return (
      <DetailLayout testID="emergency-contact" title={t('em.title')} onBack={p.onBack}>
        <ViewOnlyNote />
        {p.state === null ? (
          p.failed ? (
            <LoadFailed onRetry={p.onRetry} />
          ) : (
            <LoadingBlock testID="em-loading" />
          )
        ) : (
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="em-readonly">
            {saved ? [saved.name, saved.relationship, saved.phone].filter(Boolean).join(' · ') : t('em.noneSaved')}
          </Text>
        )}
      </DetailLayout>
    );
  }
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
              {p.work === 'failed' ? <ErrorNote testID="em-save-failed" body={saveErrorText('em.saveFailed')} /> : null}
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
            {p.changedSlot ?? null}
            {!hasSaved ? <InfoNote testID="em-empty" body={t('em.empty')} /> : null}
            {p.onPick ? (
              <>
                <Button testID="em-pick" label={t('em.pick')} variant="secondary" icon="person-outline" fullWidth onPress={p.onPick} accessibilityHint={t('em.pickHint')} />
                {p.pick === 'filled' ? <InfoNote testID="em-picked" body={t('em.pickedNote')} /> : null}
                {p.pick === 'noNumber' ? <ErrorNote testID="em-pick-no-number" body={t('em.pickNoNumber')} /> : null}
                {p.pick === 'failed' ? <ErrorNote testID="em-pick-failed" body={t('em.pickFailed')} /> : null}
              </>
            ) : null}
            <View style={styles.relationship}>
              <FieldLabel label={t('em.nameLabel')} />
              <Field testID="em-name" label={t('em.name')} hideLabel value={p.draft.name} onChangeText={(name) => p.onDraftChange({ ...p.draft, name })} maxLength={100} autoCapitalize="words" autoComplete="name" />
            </View>
            <View style={styles.relationship} testID="em-relationship">
              <FieldLabel label={t('em.relationshipLabel')} />
              <ChipGroup
                testID="em-rel"
                options={relationshipOptions(p.draft.relationship)}
                selected={p.draft.relationship.trim() ? [p.draft.relationship.trim()] : []}
                allowNone
                onChange={(next) => p.onDraftChange({ ...p.draft, relationship: next[0] ?? '' })}
              />
            </View>
            <View style={styles.phoneBlock}>
              <FieldLabel label={t('em.phoneLabel')} />
              <View style={styles.phoneRow}>
                {phoneParts(p.draft.phone).prefix ? (
                  <View style={[styles.country, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]} testID="em-country">
                    <Text variant="body" style={{ color: c.text.primary }}>
                      {t('em.countryCode')}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.phoneField}>
                  <Field
                    testID="em-phone"
                    label={t('em.phone')}
                    hideLabel
                    value={phoneParts(p.draft.phone).national}
                    onChangeText={(text) => p.onDraftChange({ ...p.draft, phone: phoneFrom(p.draft.phone, text) })}
                    maxLength={32}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    error={p.phoneInvalid ? t('em.phoneInvalid') : null}
                  />
                </View>
              </View>
              <Text variant="caption" style={{ color: c.text.secondary }} testID="em-private-note">
                {t('em.privateNote')}
              </Text>
            </View>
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
        body={p.removeFailed ? saveErrorText('em.removeFailed') : t('em.removeBody')}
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

export function EmergencyContactScreen({ onBack, store = emergencyContactStore, picker = devicePicker }: { onBack: () => void; store?: EmergencyContactStore; picker?: ContactPicker }) {
  const resource = useResource(store);
  // The form starts from what loaded, once, so a later reload never overwrites typing.
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const [work, setWork] = useState<Work>('idle');
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [pick, setPick] = useState<PickResult>('none');
  const picking = useRef(false);
  // D15: the contact's updatedAt as last read goes with the save. A refusal writes nothing; Refresh asks first when the
  // person has typed, then loads the newer contact (or none, when it was removed elsewhere).
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: draft !== null,
    reload: () => {
      setDraft(null);
      setWork('idle');
      setPhoneInvalid(false);
      resource.reload();
    },
  });

  const shown = draft ?? (resource.data ? contactDraftFrom(resource.data.contact) : EMPTY_CONTACT);

  /** The person taps; the phone's picker opens; they choose one contact. Name and number fill the form, nothing is saved. */
  const pickContact = async () => {
    if (picking.current) return;
    picking.current = true;
    try {
      const chosen = await picker();
      if (!chosen) return; // closed the picker: nothing changes
      if (!chosen.phone) {
        setPick('noNumber');
        return;
      }
      setWork('idle');
      setPhoneInvalid(false);
      setDraft({ ...shown, name: chosen.name ?? shown.name, phone: chosen.phone });
      setPick('filled');
    } catch {
      setPick('failed');
    } finally {
      picking.current = false;
    }
  };

  // Typed or picked, and not what is saved: Back asks first (T11-21).
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(resource.data ? contactDraftFrom(resource.data.contact) : EMPTY_CONTACT);
  const guard = useDiscardGuard(dirty, onBack);

  const save = async () => {
    setWork('saving');
    setPhoneInvalid(false);
    try {
      const contact = await store.service.save(contactBody(shown), resource.data?.contact?.updatedAt ?? null);
      store.set({ contact });
      onBack();
    } catch (e) {
      if (isChangedElsewhere(e)) {
        changedElsewhere.mark();
        setWork('idle');
      } else if (e instanceof ApiError && e.statusCode === 400 && e.fields?.some((f) => f.path === 'phone')) {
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
    <>
    <EmergencyContactView
      state={resource.data}
      failed={resource.failed}
      onRetry={resource.reload}
      onBack={guard.back}
      draft={shown}
      onDraftChange={(next) => {
        setWork('idle');
        setPhoneInvalid(false);
        setDraft(next);
      }}
      work={work}
      phoneInvalid={phoneInvalid}
      onSave={save}
      onPick={() => void pickContact()}
      pick={pick}
      removeOpen={removeOpen}
      onAskRemove={() => setRemoveOpen(true)}
      onCancelRemove={() => {
        setRemoveOpen(false);
        setRemoveFailed(false);
      }}
      onConfirmRemove={remove}
      removeFailed={removeFailed}
      changedSlot={
        <>
          {changedElsewhere.changed ? <ChangedElsewhereBanner prefix="em" onRefresh={changedElsewhere.onRefresh} /> : null}
          <RefreshLoseSheet prefix="em" state={changedElsewhere} />
        </>
      }
    />
    {guard.sheet}
    </>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space.sm },
  relationship: { gap: space.xs },
  phoneBlock: { gap: space.xs },
  phoneRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  country: { minHeight: 52, minWidth: 72, paddingHorizontal: space.md, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  phoneField: { flex: 1 },
});
