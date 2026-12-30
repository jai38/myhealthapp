// PR-02 · Allergies & Reactions (Plan v2 Phase 7 T3, the full detail): the list with its groups and
// the Removed section, one entry's page, add and edit, one reaction, Remove with a reason, and Restore.
// Allergies are the person's own record. Every warning built on them is information only (D8): this
// screen never says a medicine is safe, and nothing here is added without the person's own action.
import { useSubviewBack } from '../shell/useSubviewBack';
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React, { useEffect, useRef, useState } from 'react';
import { ChangedElsewhereBanner, RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { medicinesApi } from '../../services/medicines/medicines-service';
import { useConnectivity } from '../../services/network/useConnectivity';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { Allergy, AllergyDetail, AllergyStatus, HealthProfile, Reaction, RemovalReason, RemovedAllergy } from '../../services/profile/health-profile-types';
import { suggestAllergens } from '../healthProfile/allergenList';
import { ErrorNote } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import { ALLERGY_GROUP_KEYS, allergyCard, groupAllergies } from './profileModel';
import { Pill } from './AllergyParts';
import { AllergyDetailView, type DetailLoad } from './AllergyDetail';
import { AllergyFormView, ReactionFormView, type WorkStatus } from './AllergyForm';
import {
  EMPTY_ENTRY,
  EMPTY_REACTION,
  canSaveEntry,
  canSaveReaction,
  chipWords,
  createBody,
  draftFromAllergy,
  entryIsDirty,
  entryName,
  howSureAnswered,
  isNotFound,
  isSevere,
  mergeBody,
  patchBody,
  reactionBody,
  reactionDraftFrom,
  refusalOf,
  removedLine,
  rowLine,
  rowSource,
  spokenRow,
  type EntryDraft,
  type ReactionDraft,
  type SaveRefusal,
} from './allergyModel';
import { useResource } from './useResource';

export type { WorkStatus };

// ---- List (Screen A) ---------------------------------------------------------------------------------------------

export interface AllergiesViewProps {
  profile: HealthProfile | null;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onOpen: (allergy: Allergy) => void;
  onChooseStatus: (status: Exclude<AllergyStatus, 'HAS_ALLERGIES'>) => void;
  /** The answer being saved, or a failed save, for the status card. */
  statusWork: WorkStatus;
  /** The Removed list; null when it could not be loaded (the section is then left out). */
  removed?: RemovedAllergy[] | null;
  removedOpen?: boolean;
  onToggleRemoved?: () => void;
  onRestore?: (id: string) => void;
  restoringId?: string | null;
  restoreProblem?: { id: string; kind: 'failed' | 'listed' } | null;
}

export function AllergiesView(p: AllergiesViewProps) {
  const { color: c } = useTheme();
  const stale = p.failed && p.profile !== null;
  const card = p.profile ? allergyCard(p.profile) : null;
  const busy = p.statusWork === 'saving';
  const removed = p.removed ?? [];
  const canWrite = useCanWrite();
  return (
    <DetailLayout
      testID="allergies"
      title={t('pr2.title')}
      lead={t('pr2.lead')}
      onBack={p.onBack}
      // PR-02: "+ Add" at the top right of the header. With no entries yet, the status card has its own buttons.
      action={
        canWrite && p.profile && p.profile.allergies.length > 0 ? (
          <Pressable testID="allergies-add" accessibilityRole="button" accessibilityLabel={t('pr2.add')} onPress={p.onAdd} hitSlop={8} style={styles.addTop}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('pr2.addShort')}
            </Text>
          </Pressable>
        ) : undefined
      }
    >
      {stale ? <StaleNote onRetry={p.onRetry} /> : null}
      {!canWrite ? <ViewOnlyNote /> : null}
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
              {p.statusWork === 'failed' ? <ErrorNote testID="allergies-status-failed" body={saveErrorText('pr2.statusFailed')} /> : null}
              {canWrite ? <View style={styles.buttons}>
                <Button testID="allergies-add-one" label={t(card === 'unanswered' ? 'pr2.yesHave' : 'pr2.addOne')} variant="secondary" fullWidth onPress={p.onAdd} disabled={busy} />
                {card !== 'noneKnown' ? (
                  <Button testID="allergies-choose-none" label={t('pr2.noKnown')} variant="secondary" fullWidth onPress={() => p.onChooseStatus('NONE_KNOWN')} disabled={busy} />
                ) : null}
                {card === 'unanswered' ? (
                  <Button testID="allergies-choose-notsure" label={t('pr2.notSure')} variant="secondary" fullWidth onPress={() => p.onChooseStatus('NOT_SURE')} disabled={busy} />
                ) : null}
              </View> : null}
            </GlassCard>
          ) : null}
          {groupAllergies(p.profile.allergies).map((group) => (
            <View key={group.key} style={styles.group} testID={`allergies-group-${group.key}`}>
              <SectionLabel>{t(ALLERGY_GROUP_KEYS[group.key])}</SectionLabel>
              <RowGroup>
                {group.items.map((a) => (
                  <AllergyRow key={a.id} allergy={a} onPress={() => p.onOpen(a)} />
                ))}
              </RowGroup>
            </View>
          ))}

          {removed.length > 0 ? (
            <View style={styles.group} testID="allergies-removed">
              <Pressable
                testID="allergies-removed-toggle"
                accessibilityRole="button"
                accessibilityState={{ expanded: Boolean(p.removedOpen) }}
                accessibilityLabel={`${t('pr2.removed', { count: removed.length })}, ${t(p.removedOpen ? 'pr2.removedHide' : 'pr2.removedShow')}`}
                onPress={p.onToggleRemoved}
                style={styles.removedHead}
              >
                <Text variant="bodyStrong" style={{ color: c.text.secondary }}>
                  {t('pr2.removed', { count: removed.length })}
                </Text>
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {t(p.removedOpen ? 'pr2.removedHide' : 'pr2.removedShow')}
                </Text>
              </Pressable>
              {p.removedOpen ? (
                <RowGroup testID="allergies-removed-list">
                  {removed.map((r) => (
                    <View key={r.id} style={styles.removedRow} testID={`allergy-removed-${r.id}`}>
                      <View style={styles.flex}>
                        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                          {entryName(r)}
                        </Text>
                        <Text variant="caption" style={{ color: c.text.secondary }}>
                          {removedLine(r)}
                        </Text>
                        {p.restoreProblem?.id === r.id ? (
                          <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID={`allergy-restore-problem-${r.id}`}>
                            {p.restoreProblem.kind === 'listed' ? t('pr2.restoreListed', { name: entryName(r) }) : saveErrorText('pr2.restoreFailed')}
                          </Text>
                        ) : null}
                      </View>
                      {canWrite ? <Button
                        testID={`allergy-restore-${r.id}`}
                        label={p.restoringId === r.id ? t('pr2.restoring') : t('pr2.restore')}
                        variant="secondary"
                        onPress={() => p.onRestore?.(r.id)}
                        disabled={p.restoringId !== null && p.restoringId !== undefined}
                      /> : null}
                    </View>
                  ))}
                </RowGroup>
              ) : null}
            </View>
          ) : null}

          <Text variant="caption" style={{ color: c.text.tertiary }} testID="allergies-footnote">
            {t('pr2.footnote')}
          </Text>
        </>
      )}
    </DetailLayout>
  );
}

function AllergyRow({ allergy: a, onPress }: { allergy: Allergy; onPress: () => void }) {
  const { color: c } = useTheme();
  const chips = chipWords(a);
  const source = rowSource(a);
  const marked = isSevere(a);
  return (
    <Pressable testID={`allergy-${a.id}`} accessibilityRole="button" accessibilityLabel={spokenRow(a)} onPress={onPress} style={styles.row}>
      {/* An entry whose worst reaction is marked Severe gets an amber marker on its left edge. It is not an alarm, and no entry is ranked above another. */}
      <View testID={marked ? `allergy-${a.id}-marker` : undefined} style={[styles.marker, { backgroundColor: marked ? c.dose.notConfirmed.fg : 'transparent' }]} />
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`allergy-${a.id}-title`}>
          {entryName(a)}
        </Text>
        <View style={styles.chips}>
          <Pill testID={`allergy-${a.id}-certainty`} label={chips.certainty} />
          <Pill testID={`allergy-${a.id}-kind`} label={chips.kind} />
        </View>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`allergy-${a.id}-subtitle`}>
          {rowLine(a)}
        </Text>
        {source ? (
          <Text variant="caption" style={{ color: c.text.tertiary }} testID={`allergy-${a.id}-source`}>
            {source}
          </Text>
        ) : null}
        {!howSureAnswered(a) ? (
          <Text variant="caption" style={{ color: c.text.link }} testID={`allergy-${a.id}-addsure`}>
            {t('pr2.addHowSure')}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

// ---- Container ---------------------------------------------------------------------------------------------------------

export interface AllergiesNav {
  openMedicine: (courseId: string) => void;
  openRecord: (recordId: string) => void;
}

export function useAllergiesNav(): AllergiesNav {
  const router = useRouter();
  return {
    openMedicine: (id) => router.push({ pathname: '/medicine/[id]', params: { id } }),
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
  };
}

/** The medicine the server matched by name that is running on a schedule, if any: for the notice after an Add. */
export type ScheduledLookup = (detail: AllergyDetail) => Promise<{ name: string; courseId: string } | null>;

/** Effective status comes from the Scheduled tab, so an ended course is never called "taking". */
export const scheduledFromTab: ScheduledLookup = async (detail) => {
  const matched = new Set((detail.medicines ?? []).map((m) => m.courseId));
  if (matched.size === 0) return null;
  const list = await medicinesApi.listCourses('scheduled', 'all');
  const hit = list.courses.find((c) => matched.has(c.id));
  return hit ? { name: hit.nameAsWritten, courseId: hit.id } : null;
};

type Back = { name: 'list' } | { name: 'detail'; id: string; direct: boolean };
type Screen =
  | { name: 'list' }
  | { name: 'detail'; id: string; direct: boolean }
  | { name: 'form'; draft: EntryDraft; original: EntryDraft; back: Back }
  | { name: 'reaction'; allergyId: string; draft: ReactionDraft; original: ReactionDraft; direct: boolean };

export function AllergiesScreen({
  onBack,
  store = healthProfileStore,
  nav,
  initialOpenId,
  now = () => new Date(),
  scheduledLookup = scheduledFromTab,
}: {
  onBack: () => void;
  store?: HealthProfileStore;
  nav?: AllergiesNav;
  /** View Reaction from a medicine opens this entry directly; Back returns to where it came from. */
  initialOpenId?: string;
  now?: () => Date;
  scheduledLookup?: ScheduledLookup;
}) {
  const offline = useConnectivity().status === 'offline';
  const profile = useResource(store);
  const service = store.service;
  const [screen, setScreen] = useState<Screen>(initialOpenId ? { name: 'detail', id: initialOpenId, direct: true } : { name: 'list' });
  const [statusWork, setStatusWork] = useState<WorkStatus>('idle');
  const [work, setWork] = useState<WorkStatus>('idle');
  const [refusal, setRefusal] = useState<SaveRefusal | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  // D15: the updatedAt of the entry as last read: the If-Match of Edit.
  const editStamp = useRef<string | null>(null);
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: screen.name === 'form' && entryIsDirty(screen.draft, screen.original),
    reload: () =>
      void (async () => {
        if (screen.name !== 'form' || !screen.draft.editingId) return;
        try {
          const fresh = await service.getAllergy(screen.draft.editingId);
          const d = draftFromAllergy(fresh);
          editStamp.current = fresh.updatedAt ?? null;
          setDetail(fresh);
          setRefusal(null);
          setWork('idle');
          setScreen({ name: 'form', draft: d, original: d, back: screen.back });
        } catch {
          setWork('failed');
        }
      })(),
  });

  const [removed, setRemoved] = useState<RemovedAllergy[] | null>(null);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoreProblem, setRestoreProblem] = useState<{ id: string; kind: 'failed' | 'listed' } | null>(null);

  const [detail, setDetail] = useState<AllergyDetail | null>(null);
  const [detailLoad, setDetailLoad] = useState<DetailLoad>('loading');
  const [notice, setNotice] = useState<{ name: string; courseId: string } | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeReason, setRemoveReason] = useState<RemovalReason | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const loadRemoved = async () => {
    try {
      const list = await service.listRemoved();
      if (live.current) setRemoved(list);
    } catch {
      if (live.current) setRemoved(null);
    }
  };
  useEffect(() => {
    void loadRemoved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const detailId = screen.name === 'detail' ? screen.id : null;
  const loadDetail = async (id: string) => {
    try {
      const d = await service.getAllergy(id);
      if (!live.current) return;
      setDetail(d);
      setDetailLoad('ready');
    } catch (e) {
      if (!live.current) return;
      setDetailLoad(isNotFound(e) ? 'notFound' : 'failed');
    }
  };
  useEffect(() => {
    if (detailId === null) return;
    void loadDetail(detailId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailId]);

  const toList = () => {
    setScreen({ name: 'list' });
    setDiscardOpen(false);
    setRefusal(null);
    setWork('idle');
  };
  const openDetail = (id: string, direct = false) => {
    setDetail((d) => (d?.id === id ? d : null));
    setDetailLoad('loading');
    setScreen({ name: 'detail', id, direct });
  };
  const reloadAll = async () => {
    await Promise.all([store.load().catch(() => undefined), loadRemoved()]);
  };

  // NAV-08: an open detail, form or reaction is a step inside this screen; Back closes it, not the whole screen.
  const innerOpen = screen.name === 'form' || screen.name === 'reaction' || (screen.name === 'detail' && !screen.direct);
  useSubviewBack(innerOpen, () => {
    if (screen.name === 'detail') {
      setNotice(null);
      toList();
    } else if (screen.name === 'reaction') {
      if (JSON.stringify(screen.draft) !== JSON.stringify(screen.original)) setDiscardOpen(true);
      else {
        setDiscardOpen(false);
        setScreen({ name: 'detail', id: screen.allergyId, direct: screen.direct });
      }
    } else if (screen.name === 'form') {
      if (entryIsDirty(screen.draft, screen.original)) setDiscardOpen(true);
      else if (screen.back.name === 'detail') setScreen({ name: 'detail', id: screen.back.id, direct: screen.back.direct });
      else toList();
    }
  });

  // ---- List
  if (screen.name === 'list') {
    return (
      <AllergiesView
        profile={profile.data}
        failed={profile.failed}
        onRetry={profile.reload}
        onBack={onBack}
        onAdd={() => {
          setWork('idle');
          setRefusal(null);
          setScreen({ name: 'form', draft: EMPTY_ENTRY, original: EMPTY_ENTRY, back: { name: 'list' } });
        }}
        onOpen={(a) => openDetail(a.id)}
        statusWork={statusWork}
        onChooseStatus={async (allergyStatus) => {
          setStatusWork('saving');
          try {
            store.set(await service.save({ allergyStatus }));
            setStatusWork('idle');
          } catch {
            setStatusWork('failed');
          }
        }}
        removed={removed}
        removedOpen={removedOpen}
        onToggleRemoved={() => setRemovedOpen((v) => !v)}
        restoringId={restoringId}
        restoreProblem={restoreProblem}
        onRestore={async (id) => {
          setRestoringId(id);
          setRestoreProblem(null);
          try {
            await service.restoreAllergy(id);
            await reloadAll();
          } catch (e) {
            setRestoreProblem({ id, kind: refusalOf(e).kind === 'listed' ? 'listed' : 'failed' });
          } finally {
            if (live.current) setRestoringId(null);
          }
        }}
      />
    );
  }

  // ---- Entry detail
  if (screen.name === 'detail') {
    const { id, direct } = screen;
    return (
      <AllergyDetailView
        load={detailLoad}
        detail={detail?.id === id ? detail : null}
        onRetry={() => {
          setDetailLoad('loading');
          void loadDetail(id);
        }}
        onBack={() => {
          setNotice(null);
          if (direct) onBack();
          else toList();
        }}
        onEdit={() => {
          if (!detail) return;
          const draft = draftFromAllergy(detail);
          editStamp.current = detail.updatedAt ?? null;
          changedElsewhere.reset();
          setWork('idle');
          setRefusal(null);
          setScreen({ name: 'form', draft, original: draft, back: { name: 'detail', id, direct } });
        }}
        onRemove={() => {
          setRemoveReason(null);
          setRemoveFailed(false);
          setRemoveOpen(true);
        }}
        onAddReaction={() => {
          setWork('idle');
          setScreen({ name: 'reaction', allergyId: id, draft: EMPTY_REACTION, original: EMPTY_REACTION, direct });
        }}
        onEditReaction={(r: Reaction) => {
          const draft = reactionDraftFrom(r);
          setWork('idle');
          setScreen({ name: 'reaction', allergyId: id, draft, original: draft, direct });
        }}
        onOpenMedicine={(courseId) => nav?.openMedicine(courseId)}
        onOpenSource={(recordId) => nav?.openRecord(recordId)}
        scheduledNotice={notice}
        onViewScheduled={() => {
          const target = notice;
          setNotice(null);
          if (target) nav?.openMedicine(target.courseId);
        }}
        onCloseNotice={() => setNotice(null)}
        removeOpen={removeOpen}
        removeReason={removeReason}
        onReasonChange={setRemoveReason}
        removing={removing}
        removeFailed={removeFailed}
        onCancelRemove={() => {
          setRemoveOpen(false);
          setRemoveFailed(false);
        }}
        onConfirmRemove={async () => {
          setRemoving(true);
          setRemoveFailed(false);
          try {
            await service.deleteAllergy(id, removeReason);
            await reloadAll();
            setRemoveOpen(false);
            setDetail(null);
            if (direct) onBack();
            else toList();
          } catch {
            setRemoveFailed(true);
          } finally {
            if (live.current) setRemoving(false);
          }
        }}
      />
    );
  }

  // ---- One reaction
  if (screen.name === 'reaction') {
    const { allergyId, draft, original, direct } = screen;
    const dirty = JSON.stringify(draft) !== JSON.stringify(original);
    const backToDetail = () => {
      setDiscardOpen(false);
      setDeleteOpen(false);
      setWork('idle');
      setScreen({ name: 'detail', id: allergyId, direct });
    };
    return (
      <ReactionFormView
        draft={draft}
        onDraftChange={(next) => setScreen({ ...screen, draft: next })}
        name={detail?.id === allergyId ? entryName(detail) : ''}
        now={now()}
        work={work}
        offline={offline}
        onSave={async () => {
          const body = reactionBody(draft);
          if (!body || !canSaveReaction(draft, now())) return;
          setWork('saving');
          try {
            if (draft.id) await service.updateReaction(allergyId, draft.id, body);
            else await service.addReaction(allergyId, body);
            await Promise.all([loadDetail(allergyId), store.load().catch(() => undefined)]);
            backToDetail();
          } catch {
            setWork('failed');
          }
        }}
        onBack={() => (dirty ? setDiscardOpen(true) : backToDetail())}
        discardOpen={discardOpen}
        onDiscard={backToDetail}
        onKeepEditing={() => setDiscardOpen(false)}
        onDelete={() => {
          setDeleteFailed(false);
          setDeleteOpen(true);
        }}
        deleteOpen={deleteOpen}
        deleting={deleting}
        deleteFailed={deleteFailed}
        onCancelDelete={() => {
          setDeleteOpen(false);
          setDeleteFailed(false);
        }}
        onConfirmDelete={async () => {
          if (!draft.id) return;
          setDeleting(true);
          setDeleteFailed(false);
          try {
            await service.deleteReaction(allergyId, draft.id);
            await Promise.all([loadDetail(allergyId), store.load().catch(() => undefined)]);
            backToDetail();
          } catch {
            setDeleteFailed(true);
          } finally {
            if (live.current) setDeleting(false);
          }
        }}
      />
    );
  }

  // ---- Add / edit an entry
  const { draft, original, back } = screen;
  const dirty = entryIsDirty(draft, original);
  const leaveForm = () => {
    setDiscardOpen(false);
    setRefusal(null);
    setWork('idle');
    if (back.name === 'detail') setScreen({ name: 'detail', id: back.id, direct: back.direct });
    else toList();
  };

  const save = async () => {
    if (!canSaveEntry(draft, now())) return;
    setWork('saving');
    setRefusal(null);
    try {
      if (draft.editingId) {
        await service.updateAllergy(draft.editingId, patchBody(draft), editStamp.current);
        await Promise.all([loadDetail(draft.editingId), reloadAll()]);
        leaveForm();
        return;
      }
      const made = await service.addAllergy(createBody(draft));
      // Saving an allergy also sets the answer to "has allergies" on the server: load it back.
      await reloadAll();
      toList();
      // The server matched this name against the person's medicines; one on a schedule gets a notice.
      // Nothing is paused or stopped (PR2-OD-6).
      try {
        const found = await scheduledLookup(await service.getAllergy(made.id));
        if (found && live.current) {
          openDetail(made.id);
          setNotice(found);
        }
      } catch {
        // No notice: the entry is saved either way.
      }
    } catch (e) {
      if (isChangedElsewhere(e)) {
        changedElsewhere.mark();
        setWork('idle');
        return;
      }
      const r = refusalOf(e);
      setRefusal(r);
      setWork(r.kind === 'failed' ? 'failed' : 'idle');
    }
  };

  const merge = async () => {
    if (refusal?.kind !== 'listed') return;
    const existingId = refusal.existingId;
    setWork('saving');
    try {
      await service.addAllergy(mergeBody(draft));
      await reloadAll();
      setRefusal(null);
      setWork('idle');
      openDetail(existingId);
    } catch (e) {
      const r = refusalOf(e);
      if (r.kind !== 'failed') setRefusal(r);
      setWork(r.kind === 'failed' ? 'failed' : 'idle');
    }
  };

  return (
    <AllergyFormView
      draft={draft}
      onDraftChange={(next) => setScreen({ ...screen, draft: next })}
      suggestions={suggestAllergens(draft.match ? '' : draft.typed)}
      work={work}
      refusal={refusal}
      offline={offline}
      now={now()}
      onSave={() => void save()}
      onMerge={() => void merge()}
      onViewExisting={(id) => {
        setRefusal(null);
        openDetail(id);
      }}
      onBack={() => (dirty ? setDiscardOpen(true) : leaveForm())}
      discardOpen={discardOpen}
      onDiscard={leaveForm}
      onKeepEditing={() => setDiscardOpen(false)}
      changedSlot={
        draft.editingId ? (
          <>
            {changedElsewhere.changed ? <ChangedElsewhereBanner prefix="allergy" onRefresh={changedElsewhere.onRefresh} /> : null}
            <RefreshLoseSheet prefix="allergy" state={changedElsewhere} />
          </>
        ) : undefined
      }
    />
  );
}

/** The route's screen: reads `id` when View Reaction opens one entry directly. */
export default function AllergiesRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useAllergiesNav();
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AllergiesScreen onBack={onBack} nav={nav} initialOpenId={typeof id === 'string' && id !== '' ? id : undefined} />;
}

const styles = StyleSheet.create({
  addTop: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  flex: { flex: 1 },
  cardStack: { gap: space.sm },
  buttons: { gap: space.sm },
  group: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: space.lg, paddingVertical: space.md },
  marker: { width: 4, alignSelf: 'stretch', borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  rowText: { flex: 1, gap: space.xxs },
  removedHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  removedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg },
});
