// PR-03 v1.2 · Implants and devices: list, add, edit, remove with a reason, the Removed section
// and Restore. Stored and shown only: nothing here warns, blocks or reminds (D3). Only the
// patient sees these (D4).
//
// A serial number is masked in lists ("Serial ••••1234"); only its owner sees it in full, in the
// edit form. "Not sure" for the date is blank, never a guess (rule 13).
// Not here yet, because there is no record to suggest from: "Your hospital record mentions…".
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import {
  IMPLANT_KINDS,
  REMOVAL_REASONS,
  implantStore,
  type Implant,
  type ImplantKind,
  type ImplantList,
  type ImplantStore,
  type RemovalReason,
} from '../../services/profile/implant-service';
import { ErrorNote, Field, LinkButton } from '../signin/SigninParts';
import { AddBar, DetailLayout, EmptyBlock, LoadFailed, LoadingBlock, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import {
  EMPTY_IMPLANT,
  MONTH_KEYS,
  canSaveImplant,
  draftFromImplant,
  implantBody,
  implantLine,
  maskSerial,
  validateImplant,
  type ImplantDraft,
} from './profileModel';
import { useResource } from './useResource';

type Work = 'idle' | 'saving' | 'failed';

export const KIND_KEYS: Record<ImplantKind, StringKey> = {
  PACEMAKER: 'pr3.kind.pacemaker',
  STENT: 'pr3.kind.stent',
  JOINT_REPLACEMENT: 'pr3.kind.joint',
  EYE_LENS: 'pr3.kind.eyeLens',
  OTHER: 'pr3.kind.other',
};

export const REASON_KEYS: Record<RemovalReason, StringKey> = {
  ADDED_BY_MISTAKE: 'pr3.reason.mistake',
  TAKEN_OUT: 'pr3.reason.takenOut',
  OTHER: 'pr3.reason.other',
};

// ---- List ------------------------------------------------------------------------------------------------

export interface ImplantsViewProps {
  list: ImplantList | null;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onEdit: (implant: Implant) => void;
  onRestore: (implant: Implant) => void;
  /** The Removed section starts open (the preview and tests use it). */
  removedOpen?: boolean;
  /** Restore did not go through. */
  restoreFailed?: boolean;
}

export function ImplantsView(p: ImplantsViewProps) {
  const { color: c } = useTheme();
  const [removedOpen, setRemovedOpen] = useState(p.removedOpen ?? false);
  const stale = p.failed && p.list !== null;
  const serialLine = (i: Implant) => {
    const masked = maskSerial(i.serialNumber);
    return masked === null ? null : t('pr3.serialMasked', { serial: masked });
  };
  return (
    <DetailLayout testID="implants" title={t('pr3.implantsTitle')} lead={t('pr3.implantsLead')} onBack={p.onBack}>
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
      {p.list === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="implants-loading" />
        )
      ) : (
        <>
          {p.list.implants.length === 0 ? (
            <EmptyBlock testID="implants-empty" title={t('pr3.implantsEmpty')} />
          ) : (
            <RowGroup testID="implants-list">
              {p.list.implants.map((i) => (
                <NavRow
                  key={i.id}
                  testID={`implant-${i.id}`}
                  title={i.name}
                  subtitle={[implantLine(i), serialLine(i)].filter(Boolean).join('\n')}
                  onPress={() => p.onEdit(i)}
                />
              ))}
            </RowGroup>
          )}
          <AddBar testID="implants-add" label={t('pr3.implantsAdd')} onPress={p.onAdd} />

          {p.list.removed.length > 0 ? (
            <View style={styles.removed} testID="implants-removed">
              <LinkButton
                testID="implants-removed-toggle"
                label={t(removedOpen ? 'pr3.removedHide' : 'pr3.removedShow', { count: p.list.removed.length })}
                onPress={() => setRemovedOpen(!removedOpen)}
              />
              {removedOpen ? (
                <>
                  <SectionLabel>{t('pr3.removedTitle')}</SectionLabel>
                  {p.restoreFailed ? <ErrorNote testID="implants-restore-failed" body={t('pr3.restoreFailed')} /> : null}
                  <GlassCard padding={0} style={styles.removedCard}>
                    {p.list.removed.map((i) => (
                      <View key={i.id} style={styles.removedRow} testID={`implant-removed-${i.id}`}>
                        <View style={styles.removedText}>
                          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                            {i.name}
                          </Text>
                          <Text variant="caption" style={{ color: c.text.secondary }}>
                            {i.removalReason ? t(REASON_KEYS[i.removalReason]) : t('pr3.reason.none')}
                          </Text>
                        </View>
                        <LinkButton testID={`implant-restore-${i.id}`} label={t('pr3.restore')} onPress={() => p.onRestore(i)} />
                      </View>
                    ))}
                  </GlassCard>
                </>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </DetailLayout>
  );
}

// ---- Add / edit ------------------------------------------------------------------------------------------------

export interface ImplantFormViewProps {
  draft: ImplantDraft;
  onDraftChange: (draft: ImplantDraft) => void;
  work: Work;
  now: Date;
  /** Errors show once the person tried to save. */
  showErrors: boolean;
  onSave: () => void;
  onBack: () => void;
  onRemove: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  removeOpen: boolean;
  removeReason: RemovalReason | null;
  onReasonChange: (reason: RemovalReason | null) => void;
  removeWork: Work;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
}

export function ImplantFormView(p: ImplantFormViewProps) {
  const { color: c } = useTheme();
  const { draft } = p;
  const editing = draft.editingId !== null;
  const errors = p.showErrors ? validateImplant(draft, p.now) : {};
  const saving = p.work === 'saving';

  const pickKind = (next: ImplantKind | null) => {
    const label = (k: ImplantKind | null) => (k ? t(KIND_KEYS[k]) : '');
    // The chip fills the name unless the person already typed their own.
    const name = draft.name.trim() === '' || draft.name === label(draft.kind) ? label(next) : draft.name;
    p.onDraftChange({ ...draft, kind: next, name });
  };

  return (
    <>
      <DetailLayout
        testID="implant-form"
        title={editing ? t('pr3.editTitle') : t('pr3.addTitle')}
        onBack={p.onBack}
        footer={
          <View style={styles.footer}>
            {p.work === 'failed' ? <ErrorNote testID="implant-save-failed" body={t('pr3.saveFailed')} /> : null}
            <PrimaryButton testID="implant-save" label={saving ? t('s04.savingAllergy') : t('pr3.save')} onPress={p.onSave} disabled={!canSaveImplant(draft) || saving} />
          </View>
        }
      >
        <View style={styles.formGroup}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr3.whatIsIt')}
          </Text>
          <ChipGroup
            testID="implant-kind"
            allowNone
            options={IMPLANT_KINDS.map((k) => ({ value: k, label: t(KIND_KEYS[k]) }))}
            selected={draft.kind ? [draft.kind] : []}
            onChange={(next) => pickKind((next[0] as ImplantKind | undefined) ?? null)}
          />
        </View>
        <Field testID="implant-name" label={t('pr3.nameLabel')} value={draft.name} onChangeText={(name) => p.onDraftChange({ ...draft, name })} maxLength={100} placeholder={t('pr3.namePlaceholder')} />
        <Field
          testID="implant-where"
          label={`${t('pr3.where')} · ${t('common.optional')}`}
          value={draft.bodyLocation}
          onChangeText={(bodyLocation) => p.onDraftChange({ ...draft, bodyLocation })}
          maxLength={100}
          placeholder={t('pr3.wherePlaceholder')}
        />
        <Field
          testID="implant-year"
          label={`${t('pr3.whenYear')} · ${t('common.optional')}`}
          value={draft.year}
          onChangeText={(year) => p.onDraftChange({ ...draft, year: year.replace(/\D/g, '').slice(0, 4) })}
          keyboardType="number-pad"
          maxLength={4}
          placeholder={t('pr3.yearPlaceholder')}
          error={errors.year ? t(errors.year) : null}
        />
        <View style={styles.formGroup}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {`${t('pr3.whenMonth')} · ${t('common.optional')}`}
          </Text>
          <ChipGroup
            testID="implant-month"
            allowNone
            options={MONTH_KEYS.map((key, i) => ({ value: String(i + 1), label: t(key) }))}
            selected={draft.month === null ? [] : [String(draft.month)]}
            onChange={(next) => p.onDraftChange({ ...draft, month: next[0] === undefined ? null : Number(next[0]) })}
          />
          {errors.month ? (
            <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID="implant-month-error">
              {t(errors.month)}
            </Text>
          ) : (
            <Text variant="caption" style={{ color: c.text.tertiary }}>
              {t('pr3.notSureHint')}
            </Text>
          )}
        </View>
        <Field testID="implant-hospital" label={`${t('pr3.hospital')} · ${t('common.optional')}`} value={draft.hospital} onChangeText={(hospital) => p.onDraftChange({ ...draft, hospital })} maxLength={100} />
        <Field testID="implant-brand" label={`${t('pr3.brand')} · ${t('common.optional')}`} value={draft.brandModel} onChangeText={(brandModel) => p.onDraftChange({ ...draft, brandModel })} maxLength={100} />
        <Field
          testID="implant-serial"
          label={`${t('pr3.serial')} · ${t('common.optional')}`}
          value={draft.serialNumber}
          onChangeText={(serialNumber) => p.onDraftChange({ ...draft, serialNumber })}
          maxLength={60}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Field testID="implant-notes" label={`${t('pr3.notes')} · ${t('common.optional')}`} value={draft.notes} onChangeText={(notes) => p.onDraftChange({ ...draft, notes })} maxLength={500} multiline />
        {editing ? <LinkButton testID="implant-remove" label={t('pr3.remove')} tone="danger" onPress={p.onRemove} /> : null}
      </DetailLayout>

      <Dialog
        visible={p.discardOpen}
        testID="implant-discard"
        title={t('pr2.discardTitle')}
        primaryLabel={t('pr2.keepEditing')}
        onPrimary={p.onKeepEditing}
        secondaryLabel={t('pr2.discard')}
        onSecondary={p.onDiscard}
        onClose={p.onKeepEditing}
      />
      <BottomSheet
        visible={p.removeOpen}
        onClose={p.onCancelRemove}
        title={t('pr3.removeTitle', { name: draft.name.trim() || t('pr3.thisItem') })}
        testID="implant-remove-sheet"
        confirm={{ label: p.removeWork === 'saving' ? t('pr2.removing') : t('s04.removeConfirm'), onPress: p.onConfirmRemove, disabled: p.removeWork === 'saving' }}
      >
        <View style={styles.sheetBody}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr3.removeWhy')}
          </Text>
          <ChipGroup
            testID="implant-reason"
            allowNone
            options={REMOVAL_REASONS.map((r) => ({ value: r, label: t(REASON_KEYS[r]) }))}
            selected={p.removeReason ? [p.removeReason] : []}
            onChange={(next) => p.onReasonChange((next[0] as RemovalReason | undefined) ?? null)}
          />
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr3.removeKept')}
          </Text>
          {p.removeWork === 'failed' ? <ErrorNote testID="implant-remove-failed" body={t('pr3.removeFailed')} /> : null}
        </View>
      </BottomSheet>
    </>
  );
}

// ---- Container ----------------------------------------------------------------------------------------------------

export function ImplantsScreen({ onBack, store = implantStore }: { onBack: () => void; store?: ImplantStore }) {
  const resource = useResource(store);
  const [form, setForm] = useState<{ draft: ImplantDraft; original: ImplantDraft } | null>(null);
  const [work, setWork] = useState<Work>('idle');
  const [showErrors, setShowErrors] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeReason, setRemoveReason] = useState<RemovalReason | null>(null);
  const [removeWork, setRemoveWork] = useState<Work>('idle');
  const [restoreFailed, setRestoreFailed] = useState(false);

  const openForm = (draft: ImplantDraft) => {
    setWork('idle');
    setShowErrors(false);
    setForm({ draft, original: draft });
  };
  const closeForm = () => {
    setForm(null);
    setDiscardOpen(false);
    setRemoveOpen(false);
    setRemoveReason(null);
    setRemoveWork('idle');
  };

  if (form === null) {
    return (
      <ImplantsView
        list={resource.data}
        failed={resource.failed}
        onRetry={resource.reload}
        onBack={onBack}
        onAdd={() => openForm(EMPTY_IMPLANT)}
        onEdit={(i) => openForm(draftFromImplant(i))}
        restoreFailed={restoreFailed}
        onRestore={async (i) => {
          setRestoreFailed(false);
          try {
            await store.service.restore(i.id);
            await store.load();
          } catch {
            setRestoreFailed(true);
          }
        }}
      />
    );
  }

  const { draft, original } = form;
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const now = new Date();

  const save = async () => {
    setShowErrors(true);
    const errors = validateImplant(draft, now);
    if (errors.year || errors.month || !canSaveImplant(draft)) return;
    setWork('saving');
    try {
      const body = implantBody(draft);
      if (draft.editingId) await store.service.update(draft.editingId, body);
      else await store.service.add(body);
      await store.load();
      closeForm();
    } catch {
      // The form stays open with what was typed.
      setWork('failed');
    }
  };

  const confirmRemove = async () => {
    if (!draft.editingId) return;
    setRemoveWork('saving');
    try {
      await store.service.remove(draft.editingId, removeReason);
      await store.load();
      closeForm();
    } catch {
      setRemoveWork('failed');
    }
  };

  return (
    <ImplantFormView
      draft={draft}
      onDraftChange={(next) => setForm({ draft: next, original })}
      work={work}
      now={now}
      showErrors={showErrors}
      onSave={save}
      onBack={() => (dirty ? setDiscardOpen(true) : closeForm())}
      onRemove={() => setRemoveOpen(true)}
      discardOpen={discardOpen}
      onDiscard={closeForm}
      onKeepEditing={() => setDiscardOpen(false)}
      removeOpen={removeOpen}
      removeReason={removeReason}
      onReasonChange={setRemoveReason}
      removeWork={removeWork}
      onConfirmRemove={confirmRemove}
      onCancelRemove={() => {
        setRemoveOpen(false);
        setRemoveWork('idle');
      }}
    />
  );
}

const styles = StyleSheet.create({
  footer: { gap: space.sm },
  formGroup: { gap: space.xs },
  sheetBody: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  removed: { gap: space.sm },
  removedCard: { overflow: 'hidden' },
  removedRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  removedText: { flex: 1, minWidth: 0, gap: 2 },
});
