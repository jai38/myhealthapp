// PR-03 v1.2 · Implants and devices: list, add, edit, remove with a reason, the Removed section
// and Restore. Stored and shown only: nothing here warns, blocks or reminds (D3). Only the
// patient sees these (D4).
//
// A serial number is masked in lists ("Serial ••••1234"); only its owner sees it in full, in the
// edit form. "Not sure" for the date is blank, never a guess (rule 13).
// Suggestions (D16): "Your hospital record mentions 1 implant · Review" lists what a checked hospital record
// says, as written, each with Add or This Isn't an Implant. Nothing is added without a tap (rule 10); where in
// the body and the date are never prefilled (rule 13). Taking one out asks "When?", optional.
import { useHardwareBack } from '../shell/useHardwareBack';
import { useSubviewBack } from '../shell/useSubviewBack';
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  type ImplantSuggestion,
  type ImplantSuggestions,
  type RemovalReason,
} from '../../services/profile/implant-service';
import { ErrorNote, Field, LinkButton } from '../signin/SigninParts';
import { AddBar, DetailLayout, EmptyBlock, LoadFailed, LoadingBlock, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import {
  EMPTY_IMPLANT,
  MONTH_KEYS,
  canSaveImplant,
  draftFromImplant,
  draftFromSuggestion,
  implantBody,
  implantLine,
  maskSerial,
  removedWhen,
  takenOutText,
  validateImplant,
  validateRemoval,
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
  /** Checked hospital records that mention an implant not added yet. */
  suggestions?: ImplantSuggestions | null;
  onReview?: () => void;
}

export function ImplantsView(p: ImplantsViewProps) {
  const { color: c } = useTheme();
  const [removedOpen, setRemovedOpen] = useState(p.removedOpen ?? false);
  const stale = p.failed && p.list !== null;
  const serialLine = (i: Implant) => {
    const masked = maskSerial(i.serialNumber);
    return masked === null ? null : t('pr3.serialMasked', { serial: masked });
  };
  const canWrite = useCanWrite();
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
                  onPress={() => (canWrite ? p.onEdit(i) : undefined)}
                />
              ))}
            </RowGroup>
          )}
          {canWrite ? <AddBar testID="implants-add" label={t('pr3.implantsAdd')} onPress={p.onAdd} /> : <ViewOnlyNote />}
          {canWrite && p.suggestions && p.suggestions.count > 0 ? (
            <GlassCard testID="implants-suggest">
              <View style={styles.suggestRow}>
                <Text variant="bodyStrong" style={[styles.suggestText, { color: c.text.primary }]} testID="implants-suggest-text">
                  {p.suggestions.count === 1 ? t('hm.implant.suggestOne') : t('hm.implant.suggestMany', { count: p.suggestions.count })}
                </Text>
                <LinkButton testID="implants-suggest-review" label={t('hm.implant.review')} onPress={() => p.onReview?.()} />
              </View>
            </GlassCard>
          ) : null}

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
                  {p.restoreFailed ? <ErrorNote testID="implants-restore-failed" body={saveErrorText('pr3.restoreFailed')} /> : null}
                  <GlassCard padding={0} style={styles.removedCard}>
                    {p.list.removed.map((i) => (
                      <View key={i.id} style={styles.removedRow} testID={`implant-removed-${i.id}`}>
                        <View style={styles.removedText}>
                          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                            {i.name}
                          </Text>
                          <Text variant="caption" style={{ color: c.text.secondary }}>
                            {i.removalReason === 'TAKEN_OUT' ? takenOutText(i) : i.removalReason ? t(REASON_KEYS[i.removalReason]) : t('pr3.reason.none')}
                          </Text>
                        </View>
                        {canWrite ? <LinkButton testID={`implant-restore-${i.id}`} label={t('pr3.restore')} onPress={() => p.onRestore(i)} /> : null}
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
  /** "When was it taken out?", with "It was taken out" (D16). Optional. */
  removeYear?: string;
  removeMonth?: number | null;
  onRemoveWhenChange?: (year: string, month: number | null) => void;
  /** From a suggestion: the record's words, shown only as hints (rule 13). */
  hint?: { wording: string; procedureDates: string[] } | null;
}

export function ImplantFormView(p: ImplantFormViewProps) {
  useHardwareBack(p.onBack);
  // NAV-08: the iOS swipe and the browser's Back close the form, not the whole Implants screen.
  useSubviewBack(true, p.onBack);
  const { color: c } = useTheme();
  const { draft } = p;
  const editing = draft.editingId !== null;
  const errors = p.showErrors ? validateImplant(draft, p.now) : {};
  const saving = p.work === 'saving';
  const takenOut = p.removeReason === 'TAKEN_OUT';
  const removeErrors = takenOut
    ? validateRemoval(p.removeYear ?? '', p.removeMonth ?? null, { year: draft.year.trim() === '' ? null : Number(draft.year), month: draft.month }, p.now)
    : {};
  const removeInvalid = Boolean(removeErrors.year || removeErrors.month);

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
            {p.work === 'failed' ? <ErrorNote testID="implant-save-failed" body={saveErrorText('pr3.saveFailed')} /> : null}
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
        {p.hint ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="implant-hint-where">
            {t('hm.implant.recordSays', { wording: p.hint.wording })}
          </Text>
        ) : null}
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
        {p.hint && p.hint.procedureDates.length > 0 ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="implant-hint-date">
            {t('hm.implant.procedureHint', { date: p.hint.procedureDates.join(', ') })}
          </Text>
        ) : null}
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
        confirm={{ label: p.removeWork === 'saving' ? t('pr2.removing') : t('s04.removeConfirm'), onPress: p.onConfirmRemove, disabled: p.removeWork === 'saving' || removeInvalid }}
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
          {takenOut ? (
            <View style={styles.formGroup} testID="implant-out-when">
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('hm.implant.whenOutTitle')}
              </Text>
              <Field
                testID="implant-out-year"
                label={t('hm.implant.whenOutYear')}
                value={p.removeYear ?? ''}
                onChangeText={(y) => p.onRemoveWhenChange?.(y.replace(/\D/g, '').slice(0, 4), p.removeMonth ?? null)}
                keyboardType="number-pad"
                maxLength={4}
                placeholder={t('pr3.yearPlaceholder')}
                error={removeErrors.year ? t(removeErrors.year) : null}
              />
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('hm.implant.whenOutMonth')}
              </Text>
              <ChipGroup
                testID="implant-out-month"
                allowNone
                options={MONTH_KEYS.map((key, i) => ({ value: String(i + 1), label: t(key) }))}
                selected={p.removeMonth == null ? [] : [String(p.removeMonth)]}
                onChange={(next) => p.onRemoveWhenChange?.(p.removeYear ?? '', next[0] === undefined ? null : Number(next[0]))}
              />
              {removeErrors.month ? (
                <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID="implant-out-month-error">
                  {t(removeErrors.month)}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr3.removeKept')}
          </Text>
          {p.removeWork === 'failed' ? <ErrorNote testID="implant-remove-failed" body={saveErrorText('pr3.removeFailed')} /> : null}
        </View>
      </BottomSheet>
    </>
  );
}

// ---- Suggestions (D16) ------------------------------------------------------------------------------------------

export interface ImplantSuggestionsViewProps {
  data: ImplantSuggestions | null;
  failed: boolean;
  /** An Add, dismiss or restore did not go through. */
  actionFailed: boolean;
  /** The suggestion being worked on. */
  busyId: string | null;
  dismissedOpen: boolean;
  onToggleDismissed: () => void;
  onRetry: () => void;
  onBack: () => void;
  onAdd: (s: ImplantSuggestion) => void;
  onDismiss: (s: ImplantSuggestion) => void;
  onRestore: (s: ImplantSuggestion) => void;
}

function SuggestionCard({ s, busy, children }: { s: ImplantSuggestion; busy: boolean; children: React.ReactNode }) {
  const { color: c } = useTheme();
  const from = [s.record.title, s.record.hospital, s.record.documentDate].filter((x): x is string => Boolean(x && x.trim()));
  return (
    <GlassCard padding={0} testID={`implant-suggestion-${s.itemId}`}>
      <View style={styles.sugg}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`implant-suggestion-${s.itemId}-wording`}>
          {s.wording}
        </Text>
        {from.length > 0 ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID={`implant-suggestion-${s.itemId}-from`}>
            {from.join(' · ')}
          </Text>
        ) : null}
        <View style={styles.suggActions} accessibilityState={{ busy }}>
          {children}
        </View>
      </View>
    </GlassCard>
  );
}

export function ImplantSuggestionsView(p: ImplantSuggestionsViewProps) {
  useHardwareBack(p.onBack);
  useSubviewBack(true, p.onBack);
  const waiting = p.data?.suggestions ?? [];
  const dismissed = p.data?.dismissed ?? [];
  return (
    <DetailLayout testID="implant-suggestions" title={t('hm.implant.reviewTitle')} lead={t('hm.implant.reviewLead')} onBack={p.onBack}>
      {p.data === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="implant-suggestions-loading" />
        )
      ) : (
        <>
          {p.actionFailed ? <ErrorNote testID="implant-suggestion-failed" body={t('hm.implant.suggestFailed')} /> : null}
          {waiting.length === 0 ? <EmptyBlock testID="implant-suggestions-empty" title={t('hm.implant.noSuggestions')} /> : null}
          {waiting.map((s) => (
            <SuggestionCard key={s.itemId} s={s} busy={p.busyId === s.itemId}>
              <PrimaryButton testID={`implant-suggestion-${s.itemId}-add`} label={t('hm.implant.add')} onPress={() => p.onAdd(s)} disabled={p.busyId !== null} />
              <LinkButton testID={`implant-suggestion-${s.itemId}-dismiss`} label={t('hm.implant.notAnImplant')} tone="secondary" onPress={() => p.onDismiss(s)} />
            </SuggestionCard>
          ))}
          {dismissed.length > 0 ? (
            <View style={styles.removed}>
              <LinkButton
                testID="implant-dismissed-toggle"
                label={t(p.dismissedOpen ? 'hm.implant.dismissedHide' : 'hm.implant.dismissedShow', { count: dismissed.length })}
                onPress={p.onToggleDismissed}
              />
              {p.dismissedOpen ? (
                <>
                  <SectionLabel>{t('hm.implant.dismissedTitle')}</SectionLabel>
                  {dismissed.map((s) => (
                    <SuggestionCard key={s.itemId} s={s} busy={p.busyId === s.itemId}>
                      <LinkButton testID={`implant-suggestion-${s.itemId}-restore`} label={t('hm.implant.restoreSuggestion')} onPress={() => p.onRestore(s)} />
                    </SuggestionCard>
                  ))}
                </>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </DetailLayout>
  );
}

// ---- Container ----------------------------------------------------------------------------------------------------

type Form = { draft: ImplantDraft; original: ImplantDraft; suggestion: ImplantSuggestion | null };

export function ImplantsScreen({ onBack, store = implantStore, now = () => new Date() }: { onBack: () => void; store?: ImplantStore; now?: () => Date }) {
  const resource = useResource(store);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const [form, setForm] = useState<Form | null>(null);
  const [work, setWork] = useState<Work>('idle');
  const [showErrors, setShowErrors] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeReason, setRemoveReason] = useState<RemovalReason | null>(null);
  const [removeYear, setRemoveYear] = useState('');
  const [removeMonth, setRemoveMonth] = useState<number | null>(null);
  const [removeWork, setRemoveWork] = useState<Work>('idle');
  const [restoreFailed, setRestoreFailed] = useState(false);

  // Suggestions from checked hospital records (D16). Reading them writes nothing; a failed read shows no line.
  const [suggestions, setSuggestions] = useState<ImplantSuggestions | null>(null);
  const [suggestionsFailed, setSuggestionsFailed] = useState(false);
  const [screen, setScreen] = useState<'list' | 'review'>('list');
  const [dismissedOpen, setDismissedOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFailed, setActionFailed] = useState(false);
  const loadSuggestions = useCallback(async () => {
    setSuggestionsFailed(false);
    try {
      const next = await store.service.suggestions();
      if (live.current) setSuggestions(next);
    } catch {
      if (live.current) setSuggestionsFailed(true);
    }
  }, [store]);
  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  const openForm = (draft: ImplantDraft, suggestion: ImplantSuggestion | null = null) => {
    setWork('idle');
    setShowErrors(false);
    setForm({ draft, original: draft, suggestion });
  };
  const closeForm = () => {
    setForm(null);
    setDiscardOpen(false);
    setRemoveOpen(false);
    setRemoveReason(null);
    setRemoveYear('');
    setRemoveMonth(null);
    setRemoveWork('idle');
  };

  if (form === null && screen === 'review') {
    const act = async (s: ImplantSuggestion, run: () => Promise<unknown>) => {
      setBusyId(s.itemId);
      setActionFailed(false);
      try {
        await run();
        await loadSuggestions();
      } catch {
        if (live.current) setActionFailed(true);
      } finally {
        if (live.current) setBusyId(null);
      }
    };
    return (
      <ImplantSuggestionsView
        data={suggestions}
        failed={suggestionsFailed}
        actionFailed={actionFailed}
        busyId={busyId}
        dismissedOpen={dismissedOpen}
        onToggleDismissed={() => setDismissedOpen((v) => !v)}
        onRetry={() => void loadSuggestions()}
        onBack={() => setScreen('list')}
        // Add opens the form with the wording as the name and nothing else; the person saves it (rule 10).
        onAdd={(s) => openForm(draftFromSuggestion(s.wording), s)}
        onDismiss={(s) => void act(s, () => store.service.dismissSuggestion(s.itemId))}
        onRestore={(s) => void act(s, () => store.service.restoreSuggestion(s.itemId))}
      />
    );
  }

  if (form === null) {
    return (
      <ImplantsView
        list={resource.data}
        failed={resource.failed}
        onRetry={resource.reload}
        onBack={onBack}
        onAdd={() => openForm(EMPTY_IMPLANT)}
        onEdit={(i) => openForm(draftFromImplant(i))}
        suggestions={suggestions}
        onReview={() => {
          setActionFailed(false);
          setScreen('review');
        }}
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

  const { draft, original, suggestion } = form;
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const at = now();
  const editing = resource.data?.implants.find((i) => i.id === draft.editingId) ?? null;

  const save = async () => {
    setShowErrors(true);
    const errors = validateImplant(draft, at);
    if (errors.year || errors.month || !canSaveImplant(draft)) return;
    setWork('saving');
    try {
      const body = implantBody(draft);
      if (draft.editingId) await store.service.update(draft.editingId, body);
      else if (suggestion) await store.service.addSuggestion(suggestion.itemId, body);
      else await store.service.add(body);
      await store.load();
      if (suggestion) await loadSuggestions();
      closeForm();
    } catch {
      // The form stays open with what was typed.
      setWork('failed');
    }
  };

  const confirmRemove = async () => {
    if (!draft.editingId) return;
    const takenOut = removeReason === 'TAKEN_OUT';
    if (takenOut) {
      const errors = validateRemoval(removeYear, removeMonth, { year: editing?.placedYear, month: editing?.placedMonth }, at);
      if (errors.year || errors.month) return;
    }
    setRemoveWork('saving');
    try {
      await store.service.remove(draft.editingId, removeReason, takenOut ? removedWhen(removeYear, removeMonth) : null);
      await store.load();
      closeForm();
    } catch {
      setRemoveWork('failed');
    }
  };

  return (
    <ImplantFormView
      draft={draft}
      onDraftChange={(next) => setForm({ draft: next, original, suggestion })}
      work={work}
      now={at}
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
      removeYear={removeYear}
      removeMonth={removeMonth}
      onRemoveWhenChange={(y, m) => {
        setRemoveYear(y);
        // A month without a year shows its error; nothing is sent until it is fixed.
        setRemoveMonth(m);
      }}
      removeWork={removeWork}
      onConfirmRemove={confirmRemove}
      onCancelRemove={() => {
        setRemoveOpen(false);
        setRemoveWork('idle');
      }}
      hint={suggestion ? { wording: suggestion.wording, procedureDates: suggestion.procedures.map((p) => p.date) } : null}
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
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  suggestText: { flex: 1, minWidth: 0 },
  sugg: { gap: space.sm, padding: space.lg },
  suggActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
});
