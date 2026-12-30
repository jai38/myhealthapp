// R-CON-01 Medical Conditions (Plan v2 Phase 9 T7): the list (Screen A), one condition (Screen B) and add
// or edit (Screen D), with Keep private, "It's Over Now", Remove and Restore. T8 adds, on the detail, Link a
// Record, Link a Medicine, Merge and Undo (useDetailLinking). Screen C (suggestions) is Suggestions.tsx: its
// Add as Condition opens the form here with the suggestion's words and saves through the suggestion's route.
// Rules: nothing is created without the person's Save (rule 10); Since is never prefilled (rule 13);
// no condition name is ever logged or sent anywhere but the person's own API (rule 8); the person's
// id is never sent (the token is the identity, rule 3). The list is kept in memory for one signed-in
// person only, so offline shows what was loaded and a change of person shows nothing of the last one.
import { useSubviewBack } from '../shell/useSubviewBack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChangedElsewhereBanner, RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createSessionCache, type SessionCache } from '../../services/auth/session-cache';
import { conditionsApi, type ConditionsApi } from '../../services/conditions/conditions-service';
import type { Condition, ConditionList, ConditionPatch, ConditionRemovalReason } from '../../services/conditions/conditions-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { SEE_ON_TIMELINE_READY } from './conditionsFlags';
import { linkSources, type LinkSources } from './linkSources';
import { useDetailLinking } from './useDetailLinking';
import { ConditionDetailView, type DetailLoad, type Work } from './ConditionDetail';
import { ConditionFormView, type FormWork } from './ConditionForm';
import { ConditionsListView } from './ConditionsList';
import {
  EMPTY_DRAFT,
  canSave,
  createBody,
  dateErrors,
  draftFromCondition,
  formatYmd,
  isDirty,
  isNotFound,
  overBody,
  patchBody,
  prefilledDraft,
  isPrivateNotShared,
  refusalOf,
  wordingLine,
  type ConditionDraft,
  type SaveRefusal,
} from './conditionsModel';

// In memory, for one signed-in person; emptied on sign-out or a change of user. Nothing on disk.
const listCache = createSessionCache<ConditionList>();
const LIST_KEY = 'list';

export interface ConditionsNav {
  openRecord: (recordId: string) => void;
  openMedicine: (courseId: string) => void;
  /** Screen C (T8). */
  openSuggestions: () => void;
  addRecord: () => void;
  /** "See on Timeline", filtered to one condition. Called only when the timeline screen exists (SEE_ON_TIMELINE_READY). */
  openTimeline: (conditionId: string) => void;
}

export function useConditionsNav(): ConditionsNav {
  const router = useRouter();
  return {
    openRecord: (id) => router.push({ pathname: '/records/[id]', params: { id } }),
    openMedicine: (id) => router.push({ pathname: '/medicine/[id]', params: { id } }),
    openSuggestions: () => router.push('/conditions/suggestions'),
    addRecord: () => router.push('/add-record'),
    openTimeline: (conditionId) => router.push({ pathname: '/timeline', params: { conditionId } }),
  };
}

/** What a suggestion (T8) hands to Add: the name, the "Suspected" rule's answer and the date hint. Never a Since. */
export interface AddPrefill {
  typed: string;
  matched?: string | null;
  certainty?: 'CONFIRMED' | 'SUSPECTED' | null;
  /** YYYY-MM-DD, from `firstMentioned`. */
  firstMentioned?: string | null;
  /** The record item this came from: Save goes through POST /conditions/suggestions/:itemId/add. */
  itemId?: string;
}

type Back = { name: 'list' } | { name: 'detail'; id: string; direct: boolean };
type Screen =
  | { name: 'list' }
  | { name: 'detail'; id: string; direct: boolean }
  | { name: 'form'; draft: ConditionDraft; original: ConditionDraft; back: Back; hint: string | null; hintFor: string | null };

export function ConditionsScreen({
  onBack,
  api = conditionsApi,
  nav,
  initialOpenId,
  initialAdd,
  now = () => new Date(),
  cache = listCache,
  sources = linkSources,
  timelineReady = SEE_ON_TIMELINE_READY,
}: {
  onBack: () => void;
  api?: ConditionsApi;
  /** Where the last list is kept for this person (in memory). Tests give each screen its own. */
  cache?: SessionCache<ConditionList>;
  nav?: ConditionsNav;
  /** A record's linked condition opens this one directly; Back returns to where it came from. */
  initialOpenId?: string;
  /** Add opened from a suggestion: the form with what it supplies. */
  initialAdd?: AddPrefill;
  now?: () => Date;
  /** Where the Link a Record and Link a Medicine pickers read the person's own records and medicines from. */
  sources?: LinkSources;
  /** The timeline screen exists: show See on Timeline. */
  timelineReady?: boolean;
}) {
  const offline = useConnectivity().status === 'offline';
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const initialScreen = (): Screen => {
    if (initialOpenId) return { name: 'detail', id: initialOpenId, direct: true };
    if (initialAdd) {
      const draft = prefilledDraft(initialAdd);
      return { name: 'form', draft, original: draft, back: { name: 'list' }, hint: formatYmd(initialAdd.firstMentioned), hintFor: draft.typed };
    }
    return { name: 'list' };
  };
  const [screen, setScreen] = useState<Screen>(initialScreen);

  // ---- The list
  const [list, setList] = useState<ConditionList | null>(() => cache.get(LIST_KEY) ?? null);
  const [listFailed, setListFailed] = useState(false);
  const [pastOpen, setPastOpen] = useState(false);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoreFailedId, setRestoreFailedId] = useState<string | null>(null);
  const loadList = useCallback(async () => {
    setListFailed(false);
    try {
      const next = await api.list();
      cache.set(LIST_KEY, next);
      if (live.current) setList(next);
    } catch {
      // Keep what was last shown; only an empty screen shows the failure.
      if (live.current) setListFailed(true);
    }
  }, [api, cache]);
  useEffect(() => {
    void loadList();
  }, [loadList]);

  // ---- One condition
  const [detail, setDetail] = useState<Condition | null>(null);
  const [detailLoad, setDetailLoad] = useState<DetailLoad>('loading');
  const [actionFailed, setActionFailed] = useState(false);
  const [privateBlocked, setPrivateBlocked] = useState(false);
  const [privateConfirmOpen, setPrivateConfirmOpen] = useState(false);
  const [overOpen, setOverOpen] = useState(false);
  const [overYear, setOverYear] = useState('');
  const [overMonth, setOverMonth] = useState<number | null>(null);
  const [overWork, setOverWork] = useState<Work>('idle');
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeReason, setRemoveReason] = useState<ConditionRemovalReason | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null);
  const [unlinkFailed, setUnlinkFailed] = useState(false);

  const detailId = screen.name === 'detail' ? screen.id : null;
  const loadDetail = useCallback(
    async (id: string) => {
      try {
        const d = await api.get(id);
        if (!live.current) return;
        setDetail(d);
        setDetailLoad('ready');
      } catch (e) {
        if (!live.current) return;
        setDetailLoad(isNotFound(e) ? 'notFound' : 'failed');
      }
    },
    [api],
  );
  useEffect(() => {
    if (detailId === null) return;
    void loadDetail(detailId);
  }, [detailId, loadDetail]);

  const linking = useDetailLinking({
    api,
    sources,
    detail,
    list,
    loadList,
    onDetail: (next) => setDetail(next),
    // A merge: the kept condition is now the one on screen (the merged-away id is 404).
    onKept: (kept) => {
      setDetail(kept);
      setDetailLoad('ready');
      setScreen({ name: 'detail', id: kept.id, direct: false });
    },
    onReloadDetail: (id) => void loadDetail(id),
  });

  const resetDetailState = () => {
    linking.reset();
    setActionFailed(false);
    setPrivateBlocked(false);
    setPrivateConfirmOpen(false);
    setOverOpen(false);
    setRemoveOpen(false);
    setUnlinkFailed(false);
  };
  const toList = () => {
    resetDetailState();
    setScreen({ name: 'list' });
  };
  const openDetail = (id: string, direct = false) => {
    resetDetailState();
    setDetail((d) => (d?.id === id ? d : null));
    setDetailLoad('loading');
    setScreen({ name: 'detail', id, direct });
  };

  /** A change on the detail: saved on the server, then the page and the list follow. */
  const change = async (id: string, patch: ConditionPatch): Promise<boolean> => {
    setActionFailed(false);
    setPrivateBlocked(false);
    try {
      const next = await api.update(id, patch, detail?.id === id ? (detail.updatedAt ?? null) : null);
      if (!live.current) return true;
      setDetail(next);
      void loadList();
      return true;
    } catch (e) {
      if (live.current) {
        if (isChangedElsewhere(e)) changedElsewhere.mark();
        else if (isPrivateNotShared(e)) setPrivateBlocked(true);
        else setActionFailed(true);
      }
      return false;
    }
  };

  // ---- Updated on another device (D15)
  // The updatedAt of the condition as the form read it: the If-Match of Edit. The detail's own changes use the detail's.
  const editStamp = useRef<string | null>(null);
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: screen.name === 'form' && isDirty(screen.draft, screen.original),
    reload: () =>
      void (async () => {
        if (screen.name === 'form' && screen.draft.editingId) {
          try {
            const fresh = await api.get(screen.draft.editingId);
            const d = draftFromCondition(fresh);
            editStamp.current = fresh.updatedAt ?? null;
            setDetail(fresh);
            setRefusal(null);
            setWork('idle');
            setScreen({ ...screen, draft: d, original: d });
          } catch {
            setWork('failed');
          }
        } else if (screen.name === 'detail') {
          setDetailLoad('loading');
          void loadDetail(screen.id);
        }
      })(),
  });

  // ---- The form
  const [work, setWork] = useState<FormWork>('idle');
  const [refusal, setRefusal] = useState<SaveRefusal | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [askPrivateOpen, setAskPrivateOpen] = useState(false);
  const [looked, setLooked] = useState<{ for: string; date: string | null } | null>(null);

  const formTyped = screen.name === 'form' ? screen.draft.typed.trim() : '';
  // "First mentioned in your records": a hint from the person's own records for the words typed. Never Since.
  useEffect(() => {
    if (screen.name !== 'form' || formTyped.length < 2 || offline) return undefined;
    let cancelled = false;
    const id = setTimeout(() => {
      api
        .firstMentioned(formTyped)
        .then((r) => {
          if (!cancelled) setLooked({ for: formTyped, date: formatYmd(r.firstMentioned) });
        })
        .catch(() => {
          if (!cancelled) setLooked(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [api, screen.name, formTyped, offline]);

  const leaveForm = () => {
    setDiscardOpen(false);
    setAskPrivateOpen(false);
    setRefusal(null);
    setWork('idle');
    if (screen.name !== 'form') return;
    if (screen.back.name === 'detail') {
      const back = screen.back;
      setScreen({ name: 'detail', id: back.id, direct: back.direct });
    } else if (initialAdd) {
      onBack();
    } else toList();
  };

  // NAV-08: an open form or detail is a step inside this screen; Back closes it, not the whole screen.
  const innerOpen = screen.name === 'form' ? !(screen.back.name === 'list' && initialAdd) : screen.name === 'detail' && !screen.direct;
  useSubviewBack(innerOpen, () => {
    if (screen.name === 'form') {
      if (isDirty(screen.draft, screen.original)) setDiscardOpen(true);
      else leaveForm();
    } else if (screen.name === 'detail') {
      resetDetailState();
      toList();
    }
  });

  // ---- List screen
  if (screen.name === 'list') {
    return (
      <ConditionsListView
        list={list}
        failed={listFailed}
        offline={offline}
        onRetry={() => void loadList()}
        onBack={onBack}
        onAdd={() => {
          setWork('idle');
          setRefusal(null);
          setLooked(null);
          setScreen({ name: 'form', draft: EMPTY_DRAFT, original: EMPTY_DRAFT, back: { name: 'list' }, hint: null, hintFor: null });
        }}
        onAddRecord={() => nav?.addRecord()}
        onOpen={(row) => openDetail(row.id)}
        onReview={() => nav?.openSuggestions()}
        pastOpen={pastOpen}
        onTogglePast={() => setPastOpen((v) => !v)}
        removedOpen={removedOpen}
        onToggleRemoved={() => setRemovedOpen((v) => !v)}
        restoringId={restoringId}
        restoreFailedId={restoreFailedId}
        onRestore={async (id) => {
          setRestoringId(id);
          setRestoreFailedId(null);
          try {
            await api.restore(id);
            await loadList();
          } catch {
            if (live.current) setRestoreFailedId(id);
          } finally {
            if (live.current) setRestoringId(null);
          }
        }}
      />
    );
  }

  // ---- One condition
  if (screen.name === 'detail') {
    const { id, direct } = screen;
    const d = detail?.id === id ? detail : null;
    const overDraft: ConditionDraft = {
      ...EMPTY_DRAFT,
      status: 'PAST',
      sinceYear: d?.since ? String(d.since.year) : '',
      sinceMonth: d?.since?.month ?? null,
      untilYear: overYear,
      untilMonth: overMonth,
    };
    const overErrors = dateErrors(overDraft, now());
    const back = () => {
      resetDetailState();
      if (direct) onBack();
      else toList();
    };
    return (
      <ConditionDetailView
        changedSlot={
          <>
            {changedElsewhere.changed ? <ChangedElsewhereBanner prefix="con" onRefresh={changedElsewhere.onRefresh} /> : null}
            <RefreshLoseSheet prefix="con" state={changedElsewhere} />
          </>
        }
        load={detailLoad}
        detail={d}
        onRetry={() => {
          setDetailLoad('loading');
          void loadDetail(id);
        }}
        onBack={back}
        onEdit={() => {
          if (!d) return;
          const draft = draftFromCondition(d);
          editStamp.current = d.updatedAt ?? null;
          changedElsewhere.reset();
          setWork('idle');
          setRefusal(null);
          setScreen({ name: 'form', draft, original: draft, back: { name: 'detail', id, direct }, hint: null, hintFor: null });
        }}
        linking={linking}
        onSeeTimeline={timelineReady && nav ? () => nav.openTimeline(id) : undefined}
        onOpenRecord={(recordId) => nav?.openRecord(recordId)}
        onOpenMedicine={(courseId) => nav?.openMedicine(courseId)}
        unlinkingId={unlinkingId}
        unlinkFailed={unlinkFailed}
        onUnlink={async (recordId) => {
          setUnlinkingId(recordId);
          setUnlinkFailed(false);
          try {
            const next = await api.unlinkRecord(id, recordId);
            if (live.current) setDetail(next);
            void loadList();
          } catch {
            if (live.current) setUnlinkFailed(true);
          } finally {
            if (live.current) setUnlinkingId(null);
          }
        }}
        onTogglePrivate={(next) => {
          setActionFailed(false);
          if (next) setPrivateConfirmOpen(true);
          else void change(id, { isPrivate: false });
        }}
        privateConfirmOpen={privateConfirmOpen}
        onCancelPrivate={() => setPrivateConfirmOpen(false)}
        onConfirmPrivate={async () => {
          setPrivateConfirmOpen(false);
          await change(id, { isPrivate: true });
        }}
        actionFailed={actionFailed}
        privateBlocked={privateBlocked}
        overOpen={overOpen}
        overYear={overYear}
        overMonth={overMonth}
        overErrors={overErrors}
        overCanSave={!overErrors.untilYear && !overErrors.untilMonth && !overErrors.untilOrder}
        overWork={overWork}
        onItsOver={() => {
          setOverYear('');
          setOverMonth(null);
          setOverWork('idle');
          setOverOpen(true);
        }}
        onOverChange={(y, m) => {
          setOverYear(y);
          setOverMonth(m);
        }}
        onOverCancel={() => setOverOpen(false)}
        onOverSave={async () => {
          setOverWork('working');
          const ok = await change(id, overBody(overYear, overMonth));
          if (!live.current) return;
          setOverWork(ok ? 'idle' : 'failed');
          if (ok) setOverOpen(false);
        }}
        onMarkCurrent={() => void change(id, { status: 'CURRENT' })}
        onRemove={() => {
          setRemoveReason(null);
          setRemoveFailed(false);
          setRemoveOpen(true);
        }}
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
            await api.remove(id, removeReason);
            await loadList();
            if (!live.current) return;
            setRemoveOpen(false);
            setDetail(null);
            back();
          } catch {
            if (live.current) setRemoveFailed(true);
          } finally {
            if (live.current) setRemoving(false);
          }
        }}
        restoring={restoring}
        onRestore={async () => {
          setRestoring(true);
          setActionFailed(false);
          try {
            const next = await api.restore(id);
            if (live.current) setDetail(next);
            void loadList();
          } catch {
            if (live.current) setActionFailed(true);
          } finally {
            if (live.current) setRestoring(false);
          }
        }}
      />
    );
  }

  // ---- Add / edit
  const { draft, original } = screen;
  const dirty = isDirty(draft, original);
  const hint = looked && looked.for === draft.typed.trim() ? looked.date : screen.hintFor === draft.typed ? screen.hint : null;

  const save = async (addAnyway = false) => {
    if (!canSave(draft, now())) return;
    setWork('saving');
    setRefusal(null);
    try {
      if (draft.editingId) {
        const patch = patchBody(draft, original);
        if (Object.keys(patch).length > 0) {
          const next = await api.update(draft.editingId, patch, editStamp.current);
          if (live.current) setDetail(next);
          void loadList();
        }
        leaveForm();
        return;
      }
      const body = addAnyway ? { ...createBody(draft), addAnyway: true } : createBody(draft);
      // From a suggestion the server also adds the wording and the record link; nothing else creates from one.
      if (initialAdd?.itemId) await api.addSuggestion(initialAdd.itemId, body);
      else await api.create(body);
      await loadList();
      if (!live.current) return;
      setWork('idle');
      if (initialAdd) onBack();
      else toList();
    } catch (e) {
      if (isChangedElsewhere(e)) {
        if (live.current) {
          changedElsewhere.mark();
          setWork('idle');
        }
        return;
      }
      const r = refusalOf(e);
      if (live.current) {
        setRefusal(r);
        setWork(r.kind === 'failed' ? 'failed' : 'idle');
      }
    }
  };

  return (
    <ConditionFormView
      changedSlot={
          <>
            {changedElsewhere.changed ? <ChangedElsewhereBanner prefix="con" onRefresh={changedElsewhere.onRefresh} /> : null}
            <RefreshLoseSheet prefix="con" state={changedElsewhere} />
          </>
        }
      draft={draft}
      onDraftChange={(next) => {
        setRefusal(null);
        setScreen({ ...screen, draft: next });
      }}
      work={work}
      refusal={refusal}
      offline={offline}
      now={now()}
      firstMentioned={hint}
      asWritten={draft.editingId && detail?.id === draft.editingId ? detail.wordings.map(wordingLine) : undefined}
      onSave={() => void save()}
      onAddAnyway={() => void save(true)}
      onViewExisting={(id) => {
        setRefusal(null);
        openDetail(id);
      }}
      onBack={() => (dirty ? setDiscardOpen(true) : leaveForm())}
      discardOpen={discardOpen}
      onDiscard={leaveForm}
      onKeepEditing={() => setDiscardOpen(false)}
      privateConfirmOpen={askPrivateOpen}
      onAskPrivate={() => setAskPrivateOpen(true)}
      onCancelPrivate={() => setAskPrivateOpen(false)}
      onConfirmPrivate={() => {
        setAskPrivateOpen(false);
        setScreen({ ...screen, draft: { ...draft, isPrivate: true, privateTouched: true } });
      }}
    />
  );
}

/** The route's screen: reads `id` (open one condition) and `add` with a suggestion's words (open Add). */
export default function ConditionsRouteScreen({ onBack }: { onBack: () => void }) {
  const nav = useConditionsNav();
  const params = useLocalSearchParams<{ id?: string; add?: string; name?: string; certainty?: string; firstMentioned?: string; itemId?: string }>();
  const id = typeof params.id === 'string' && params.id !== '' ? params.id : undefined;
  const add =
    !id && params.add === '1' && typeof params.name === 'string' && params.name.trim() !== ''
      ? {
          typed: params.name,
          matched: null,
          certainty: params.certainty === 'SUSPECTED' ? ('SUSPECTED' as const) : params.certainty === 'CONFIRMED' ? ('CONFIRMED' as const) : null,
          firstMentioned: typeof params.firstMentioned === 'string' ? params.firstMentioned : null,
          itemId: typeof params.itemId === 'string' && params.itemId !== '' ? params.itemId : undefined,
        }
      : undefined;
  return <ConditionsScreen onBack={onBack} nav={nav} initialOpenId={id} initialAdd={add} />;
}
