// S-RX-04 "Review medicines" (Plan v2 Phase 7 T2). Loads what the server matched, holds the person's
// choices on the phone, and sends them once on Confirm. Nothing here changes a medicine on its own:
// a choice is only a choice until Confirm, and each Confirm attempt carries one idempotency key so a
// retry of the same request never applies it twice. Names, strengths and reasons are never logged.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as RN from 'react-native';
import { View } from 'react-native';
import { formatDocumentDate } from '../reading/readingModel';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { createSessionCache } from '../../services/auth/session-cache';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import type { Course } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { healthRecordsApi } from '../../services/records/health-records-service';
import { summaryModel } from '../reading/summaryModel';
import { reconcileApi, type ReconcileApi } from '../../services/reconcile/reconcile-service';
import type { Change, Comparison, ConfirmResult, CourseRef, Decision, Line, Reconcile, TestLine } from '../../services/reconcile/reconcile-types';
import { firstName as firstNameOf } from '../healthProfile/healthProfileModel';
import { NoteCard, partStyles } from '../medicines/MedicineParts';
import { deviceTimeZone } from '../medicines/medicineFormat';
import { todayFor } from '../medicines/medicineModel';
import type { ScheduleDraft } from '../medicines/scheduleModel';
import { ReviewListView, ReviewSkeleton } from './ReviewList';
import { ResultScreen } from './ResultScreen';
import { SetupView, StopView } from './SetupViews';
import { ConfirmView, PlanSheet, TestsView } from './TestsAndConfirm';
import { CompareSheet, CurrentUseSheet, FinishLaterSheet, ReactionSheet, SamePicker, WhichSheet } from './ReconcileSheets';
import { ActionButton, ButtonStack, Frame } from './ReconcileParts';
import {
  actionDisabled,
  buildDecisions,
  changeCount,
  combinedDraft,
  combinedLines,
  combinedMissing,
  hasLabel,
  lineTitle,
  toDecision,
  decidableChanges,
  isNote,
  isSettled,
  needsCurrentUse,
  needsSetup,
  newTrackingDraft,
  dayPattern,
  primaryCourse,
  resultView,
  trackingMissing,
  type Choice,
  type Choices,
  type ResultView,
} from './reconcileModel';
import { turnOnReminders } from '../../services/reminders';

export interface ReconcileNav {
  /** Leave without a result (back from 4A). */
  back: () => void;
  /** Finished: back to the record or to Medicines. */
  done: () => void;
  viewMedicines: () => void;
  viewCourse: (courseId: string) => void;
  viewRecord: (recordId: string) => void;
  /** PR-02: the person's allergy on record. */
  /** Opens the entry the server matched (the only one), or the list when there are several. */
  viewReaction: (allergyId?: string) => void;
}

export interface ReconcileFlowProps {
  recordId: string;
  nav: ReconcileNav;
  api?: ReconcileApi;
  medicines?: MedicinesApi;
  now?: () => number;
  /** Open on 4C (Save & Review Follow-ups). */
  start?: 'tests';
}

// The last review per record, for opening it with no connection. It belongs to the signed-in person
// and is emptied when they sign out (session-cache).
const cache = createSessionCache<Reconcile>();
export const clearReconcileCache = () => cache.clear();

type Load = 'loading' | 'ready' | 'failed' | 'notFound' | 'offline';
type Screen = 'list' | 'setup' | 'stop' | 'tests' | 'confirm' | 'result';

interface Setup {
  lineId: string;
  decision: Decision;
  draft: ScheduleDraft;
  courseId?: string;
  currentUse?: 'yes' | 'no' | 'not_sure';
  /** T04-12: the other lines this schedule covers. */
  withLineIds?: string[];
}
interface StopDraft {
  lineId: string;
  mode: 'stop' | 'pause';
  courseId: string;
  fromDate: string;
  reason: string;
}

const newKey = () => `rx4-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** A course of the person's, shown the way the server shows one ("This is the same as…"). */
export function courseRefOf(c: Course): CourseRef {
  return {
    courseId: c.id,
    nameAsWritten: c.nameAsWritten,
    strength: c.strength,
    form: c.form,
    amountPerDose: c.amountPerDose,
    route: c.route,
    instructions: c.instructions,
    status: c.status,
    source: c.source,
    schedule: c.schedule
      ? { version: c.schedule.version, asNeeded: c.schedule.asNeeded, times: c.schedule.times, days: c.schedule.days, intervalDays: c.schedule.intervalDays, startDate: c.schedule.startDate, endDate: c.schedule.endDate, timeZone: c.schedule.timeZone, remindersOn: c.schedule.remindersOn }
      : null,
    pausedOn: c.pausedSince,
    pauseReason: c.pauseReason,
    stoppedOn: c.stoppedOn,
    stopReason: c.stopReason,
    completedOn: c.completedOn,
  };
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'CONFIRM_IN_PROGRESS' || e.code === 'READING_IN_PROGRESS') return t('rx4.d.inProgress');
    if (e.code === 'RECORD_NOT_SAVED') return t('rx4.d.notSaved');
  }
  return t('rx4.d.failed');
}

export default function ReconcileFlow({ recordId, nav, api = reconcileApi, medicines = medicinesApi, now = Date.now, start }: ReconcileFlowProps) {
  const offline = useConnectivity().status === 'offline';
  const tz = deviceTimeZone();
  const today = todayFor(now(), tz);
  // B-SRX04-02: no "For: You" line on your own profile; a managed profile says whose medicines these are (the profile's name, not the signed-in person's).
  const { isManaged, current } = useCurrentProfile();
  const first = isManaged ? firstNameOf(current?.name ?? null) : null;
  const forLine = first ? t('rx4.for', { name: first }) : '';

  const [load, setLoad] = useState<Load>('loading');
  const [raw, setRaw] = useState<Reconcile | null>(null);
  const [screen, setScreen] = useState<Screen>('list');
  // S-RX-05: the record's own status and meta line, read back once the result shows. A failed read leaves them out; nothing is guessed.
  const [recordSummary, setRecordSummary] = useState<{ status: import('../../services/records/reading-types').VerificationStatus; meta: string; record: import('../reading/summaryModel').SummaryLine[] } | null>(null);
  useEffect(() => {
    if (screen !== 'result') return undefined;
    let live = true;
    Promise.all([healthRecordsApi.getRecord(recordId), healthRecordsApi.getReading(recordId).catch(() => null)])
      .then(([rec, reading]) => {
        if (!live) return;
        const m = summaryModel(rec, reading);
        setRecordSummary({ status: m.status, meta: m.meta, record: m.record });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [screen, recordId]);
  const [choices, setChoices] = useState<Choices>({});
  const [reopened, setReopened] = useState<string[]>([]);
  const [doctorChecked, setDoctorChecked] = useState<Record<string, boolean>>({});
  const [sameAs, setSameAs] = useState<Record<string, string>>({});
  const [compared, setCompared] = useState<Record<string, Comparison>>({});
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState<Setup | null>(null);
  const [stop, setStop] = useState<StopDraft | null>(null);

  // Sheets
  const [compareFor, setCompareFor] = useState<{ lineId: string; state: 'loading' | 'ready' | 'failed' } | null>(null);
  const [samePick, setSamePick] = useState<{ lineId: string; state: 'loading' | 'ready' | 'failed'; courses: CourseRef[] } | null>(null);
  const [askUse, setAskUse] = useState<{ lineId: string; decision: Decision; combine?: boolean } | null>(null);
  const [resolveFailed, setResolveFailed] = useState(false);
  const [reactionFor, setReactionFor] = useState<string | null>(null);
  const [whichFor, setWhichFor] = useState<string | null>(null);
  const [planFor, setPlanFor] = useState<string | null>(null);
  const [finishLater, setFinishLater] = useState(false);

  // Confirm
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResultView | null>(null);
  const busy = useRef(false);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const reactionShown = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  // What the server sent, with the comparisons the person asked for ("This is the same as…") filled in.
  const data = useMemo<Reconcile | null>(() => {
    if (!raw) return null;
    if (Object.keys(compared).length === 0) return raw;
    return { ...raw, medicines: raw.medicines.map((m) => (compared[m.lineId] && !m.comparison ? { ...m, comparison: compared[m.lineId] } : m)) };
  }, [raw, compared]);

  const effective = useMemo<Choices>(() => {
    if (!data) return choices;
    const out: Choices = {};
    for (const [id, c] of Object.entries(choices)) {
      const line = [...data.medicines, ...data.changes].find((l) => l.lineId === id);
      out[id] = line && line.requires.checkedWithDoctor && doctorChecked[id] ? { ...c, checkedWithDoctor: true } : c;
    }
    return out;
  }, [choices, doctorChecked, data]);

  const lineOf = useCallback(
    (id: string): Line | null => data?.medicines.find((m) => m.lineId === id) ?? data?.notReady.find((m) => m.lineId === id) ?? null,
    [data]
  );
  const changeOf = useCallback((id: string): Change | null => data?.changes.find((c) => c.lineId === id) ?? null, [data]);
  const testOf = useCallback((id: string): TestLine | null => data?.tests.find((x) => x.lineId === id) ?? null, [data]);

  const fetch = useCallback(
    async (opts: { quiet?: boolean } = {}): Promise<Reconcile | null> => {
      if (!opts.quiet) setLoad('loading');
      try {
        const d = await api.get(recordId);
        if (!alive.current) return null;
        cache.set(recordId, d);
        setRaw(d);
        setLoad('ready');
        return d;
      } catch (e) {
        if (!alive.current) return null;
        if (e instanceof ApiError && e.statusCode === 404) {
          setLoad('notFound');
          return null;
        }
        const cached = cache.get(recordId);
        if (cached) {
          setRaw(cached);
          setLoad('ready');
          return cached;
        }
        setLoad(offline ? 'offline' : 'failed');
        return null;
      }
    },
    [api, recordId, offline]
  );

  useEffect(() => {
    let live = true;
    void fetch().then((d) => {
      if (!live || !d) return;
      if (start === 'tests' && d.tests.length > 0) setScreen('tests');
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordId]);

  // A reaction on record opens first, once, so it is read before anything is chosen (Sheet W).
  useEffect(() => {
    if (!data || reactionShown.current || screen !== 'list') return;
    const withReaction = data.medicines.find((m) => (m.reaction?.entries.length ?? 0) > 0 && !isSettled(m));
    if (withReaction) {
      reactionShown.current = true;
      setReactionFor(withReaction.lineId);
    }
  }, [data, screen]);

  const setChoice = useCallback((lineId: string, choice: Choice | null) => {
    setChoices((prev) => {
      const next = { ...prev };
      if (choice) next[lineId] = choice;
      else delete next[lineId];
      return next;
    });
    setError(null);
  }, []);

  // ---- Leaving -----------------------------------------------------------------------------------------

  const sendNotes = useCallback(async () => {
    // Best effort: notes only (Decide Later / Keep). A choice that changes something is never sent without Confirm.
    if (!data || offline) return;
    try {
      const decisions = buildDecisions(data, choices, tz, { onlyNotes: true });
      if (decisions.length === 0) return;
      await api.confirm(recordId, { idempotencyKey: newKey(), decisions });
    } catch {
      // Nothing was changed; the lines simply stay open.
    }
  }, [api, choices, data, offline, recordId, tz]);

  const leave = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await sendNotes();
    } finally {
      busy.current = false;
      if (alive.current) setSaving(false);
    }
    nav.done();
  }, [nav, sendNotes]);

  const hasOpen = !!data && (data.medicines.length + data.notReady.length + data.changes.length + data.tests.length > 0);
  const askToLeave = useCallback(() => {
    if (data && hasOpen && load === 'ready') setFinishLater(true);
    else nav.back();
  }, [data, hasOpen, load, nav]);

  useEffect(() => {
    const sub = RN.BackHandler?.addEventListener('hardwareBackPress', () => {
      if (screen === 'list') askToLeave();
      else if (screen === 'confirm') setScreen('list');
      else if (screen === 'result') nav.done();
      else setScreen(screen === 'tests' ? 'list' : 'list');
      return true;
    });
    return () => sub?.remove();
  }, [screen, askToLeave, nav]);

  // ---- Choosing ----------------------------------------------------------------------------------------

  const beginSetup = useCallback(
    (lineId: string, decision: Decision, currentUse?: 'yes' | 'no' | 'not_sure') => {
      const line = lineOf(lineId);
      if (!line) return;
      const course = primaryCourse(line) ?? (sameAs[lineId] ? (compared[lineId]?.now ?? null) : null);
      // A change to a medicine already on the plan keeps the person's own reminder choice; anything newly tracked starts on.
      const keep = decision !== 'track' && decision !== 'new_course' && decision !== 'restart' ? course?.schedule?.remindersOn : undefined;
      const draft = choices[lineId]?.draft ?? { ...newTrackingDraft(line, today), ...(keep === undefined ? {} : { remindersOn: keep }) };
      setSetup({ lineId, decision, draft, courseId: decision === 'track' || decision === 'new_course' ? undefined : course?.courseId, currentUse });
      setScreen('setup');
    },
    [choices, compared, lineOf, sameAs, today]
  );

  // T04-12: one setup for every line of this medicine.
  const beginCombined = useCallback(
    (lineId: string, currentUse?: 'yes' | 'no' | 'not_sure') => {
      const line = lineOf(lineId);
      if (!line || !data) return;
      const lines = combinedLines(data, line);
      if (lines.length === 0) return;
      const draft = choices[lineId]?.draft ?? combinedDraft(lines, today).draft;
      setSetup({ lineId, decision: 'track', draft, currentUse, withLineIds: lines.map((l) => l.lineId).filter((id) => id !== lineId) });
      setScreen('setup');
    },
    [choices, data, lineOf, today]
  );

  const combine = useCallback(
    (lineId: string) => {
      const line = lineOf(lineId);
      if (busy.current || !line) return;
      if (needsCurrentUse(line, 'track', choices[lineId])) setAskUse({ lineId, decision: 'track', combine: true });
      else beginCombined(lineId, choices[lineId]?.currentUse);
    },
    [beginCombined, choices, lineOf]
  );

  // T04-14: Same links it (only when the server offers that); otherwise nothing is added for this line, so there is
  // never a second copy. Different puts the line back as it was.
  const answerSame = useCallback(
    (lineId: string, same: boolean) => {
      const courseId = sameAs[lineId];
      setCompareFor(null);
      if (!courseId) return;
      if (same) {
        const linkable = lineOf(lineId)?.allowedDecisions.includes('link');
        setChoice(lineId, linkable ? { decision: 'link', courseId } : { decision: 'decide_later' });
        return;
      }
      setSameAs(({ [lineId]: _, ...rest }) => rest);
      setCompared(({ [lineId]: _, ...rest }) => rest);
      setChoice(lineId, null);
    },
    [lineOf, sameAs, setChoice]
  );

  // T04-04: "I've checked with my doctor" with Keep Existing or Record Only settles the disagreement on the server at
  // once, then the list is read again so the medicine line offers what it can. It changes no medicine.
  const resolveDisagreement = useCallback(
    async (change: Change, decision: Decision) => {
      if (busy.current) return;
      busy.current = true;
      setSaving(true);
      setResolveFailed(false);
      try {
        const res = await api.confirm(recordId, { idempotencyKey: newKey(), decisions: [toDecision(change, { decision, checkedWithDoctor: true }, tz)] });
        if (!res.allApplied) setResolveFailed(true);
        await fetch({ quiet: true });
      } catch {
        if (alive.current) setResolveFailed(true);
      } finally {
        busy.current = false;
        if (alive.current) setSaving(false);
      }
    },
    [api, fetch, recordId, tz]
  );

  const act = useCallback(
    (lineId: string, decision: Decision) => {
      if (busy.current) return;
      const line = lineOf(lineId);
      const change = changeOf(lineId);
      const test = testOf(lineId);
      if (test) {
        if (decision === 'add_to_plan') setPlanFor(lineId);
        else setChoice(lineId, { decision });
        return;
      }
      if (change) {
        if ((decision === 'keep_existing' || decision === 'record_only') && doctorChecked[lineId] && hasLabel(change.labels, 'instructions_disagree')) {
          void resolveDisagreement(change, decision);
          return;
        }
        if (decision === 'stop' || decision === 'pause') {
          const course = change.course ?? change.candidates.find((c) => c.courseId === picked[lineId]) ?? null;
          if (!course) {
            setWhichFor(lineId);
            return;
          }
          setStop({ lineId, mode: decision, courseId: course.courseId, fromDate: change.defaultFromDate ?? today, reason: change.suggestedReason });
          setScreen('stop');
          return;
        }
        setChoice(lineId, { decision });
        return;
      }
      if (!line) return;
      // T04-15: an injection is planned from the same sheet as a test.
      if (decision === 'add_to_plan') {
        setPlanFor(lineId);
        return;
      }
      if (decision === 'record_only' || decision === 'decide_later' || decision === 'keep_existing') {
        setChoice(lineId, { decision, ...(choices[lineId]?.currentUse ? { currentUse: choices[lineId]?.currentUse } : {}) });
        return;
      }
      if (decision === 'link') {
        const course = primaryCourse(line) ?? (compared[lineId]?.now ?? null);
        setChoice(lineId, { decision, ...(course ? { courseId: course.courseId } : {}) });
        return;
      }
      if (needsSetup(decision)) {
        if (needsCurrentUse(line, decision, choices[lineId])) {
          setAskUse({ lineId, decision });
          return;
        }
        beginSetup(lineId, decision, choices[lineId]?.currentUse);
      }
    },
    [beginSetup, changeOf, choices, compared, doctorChecked, lineOf, picked, resolveDisagreement, setChoice, testOf, today]
  );

  const answerUse = useCallback(
    (answer: 'yes' | 'no' | 'not_sure') => {
      const pending = askUse;
      setAskUse(null);
      if (!pending) return;
      if (answer === 'yes' && pending.combine) beginCombined(pending.lineId, 'yes');
      else if (answer === 'yes') beginSetup(pending.lineId, pending.decision, 'yes');
      else if (answer === 'no') setChoice(pending.lineId, { decision: 'record_only', currentUse: 'no' });
      else setChoice(pending.lineId, { decision: 'decide_later', currentUse: 'not_sure' });
    },
    [askUse, beginCombined, beginSetup, setChoice]
  );

  const addSetup = useCallback(() => {
    if (!setup) return;
    const line = lineOf(setup.lineId);
    // A past start is allowed only for a medicine the person already took.
    if (trackingMissing(setup.draft, today, true) !== null) return;
    // M01: a changing dose never becomes a course, and a non-daily prescription needs a chosen pattern.
    if (line && (dayPattern(line.fields) === 'unsupported' || (dayPattern(line.fields) === 'choose' && setup.draft.how === 'daily'))) return;
    if (setup.withLineIds && data && line && combinedMissing(setup.draft, combinedLines(data, line)) !== null) return;
    // Covered lines get no choice of their own.
    for (const id of setup.withLineIds ?? []) setChoice(id, null);
    setChoice(setup.lineId, {
      decision: setup.decision,
      draft: setup.draft,
      ...(setup.withLineIds ? { withLineIds: setup.withLineIds } : {}),
      ...(setup.courseId ? { courseId: setup.courseId } : {}),
      ...(setup.currentUse ? { currentUse: setup.currentUse } : line?.currentUse.answer === 'yes' ? { currentUse: 'yes' as const } : {}),
    });
    setSetup(null);
    setScreen('list');
  }, [data, lineOf, setChoice, setup, today]);

  const addStop = useCallback(() => {
    if (!stop) return;
    setChoice(stop.lineId, { decision: stop.mode, courseId: stop.courseId, fromDate: stop.fromDate, reason: stop.reason });
    setStop(null);
    setScreen('list');
  }, [setChoice, stop]);

  // ---- "This is the same as…" and Compare ---------------------------------------------------------------

  const openCompare = useCallback((lineId: string) => {
    setCompareFor({ lineId, state: 'ready' });
  }, []);

  const openSame = useCallback(
    async (lineId: string) => {
      setSamePick({ lineId, state: 'loading', courses: [] });
      try {
        const [scheduled, paused] = await Promise.all([medicines.listCourses('scheduled', 'all'), medicines.listCourses('paused', 'all')]);
        if (!alive.current) return;
        setSamePick({ lineId, state: 'ready', courses: [...scheduled.courses, ...paused.courses].map(courseRefOf) });
      } catch {
        if (alive.current) setSamePick({ lineId, state: 'failed', courses: [] });
      }
    },
    [medicines]
  );

  const pickSame = useCallback(
    async (course: CourseRef) => {
      const lineId = samePick?.lineId;
      setSamePick(null);
      if (!lineId) return;
      setSameAs((p) => ({ ...p, [lineId]: course.courseId }));
      setCompareFor({ lineId, state: 'loading' });
      try {
        const cmp = await api.compare(recordId, lineId, course.courseId);
        if (!alive.current) return;
        setCompared((p) => ({ ...p, [lineId]: cmp }));
        setCompareFor({ lineId, state: 'ready' });
      } catch {
        if (alive.current) setCompareFor({ lineId, state: 'failed' });
      }
    },
    [api, recordId, samePick]
  );

  // ---- Confirm -----------------------------------------------------------------------------------------

  const reopen = useCallback(
    async (lineIds: string[]) => {
      // The medicines changed meanwhile: nothing was overwritten. Load again and let the person choose again.
      const fresh = await fetch({ quiet: true });
      if (!alive.current) return;
      setChoices((prev) => {
        const next = { ...prev };
        for (const id of lineIds) delete next[id];
        return next;
      });
      setReopened(lineIds);
      attempt.current = null;
      setResult(null);
      setScreen('list');
      void fresh;
    },
    [fetch]
  );

  const send = useCallback(
    async (only?: string[]) => {
      if (!data || busy.current) return;
      busy.current = true;
      setError(null);
      if (only) setRetrying(true);
      else setSaving(true);
      try {
        let decisions = buildDecisions(data, effective, tz);
        if (only) decisions = decisions.filter((d) => only.includes(d.lineId));
        if (decisions.length === 0) {
          nav.done();
          return;
        }
        const body = JSON.stringify(decisions);
        // The same request reuses its key; a different request (Retry of fewer lines) gets a new one.
        if (!attempt.current || attempt.current.body !== body) attempt.current = { body, key: newKey() };
        const res: ConfirmResult = await api.confirm(recordId, { idempotencyKey: attempt.current.key, decisions });
        if (decisions.some((d) => d.schedule?.remindersOn)) void turnOnReminders();
        if (!alive.current) return;
        cache.clear();
        const view = resultView(data, effective, res.results, today);
        setResult(view);
        setScreen('result');
      } catch (e) {
        if (alive.current) setError(errorMessage(e));
      } finally {
        busy.current = false;
        if (alive.current) {
          setSaving(false);
          setRetrying(false);
        }
      }
    },
    [api, data, effective, nav, recordId, today, tz]
  );

  const reviewAgain = useCallback(() => {
    const ids = result ? [...result.conflicts, ...result.failed.filter((f) => !f.retryable).map((f) => f.lineId)] : [];
    void reopen(ids);
  }, [reopen, result]);

  // ---- Screens -----------------------------------------------------------------------------------------

  if (load === 'loading') return <ReviewSkeleton />;
  if (load !== 'ready' || !data) {
    const text = load === 'notFound' ? t('rx4.notFound') : load === 'offline' ? t('rx4.offlineNone') : t('rx4.loadFailed');
    return (
      <Frame title={t('rx4.title')} onBack={nav.back} testID="rx4-error">
        <NoteCard testID="rx4-load-error" icon="alert-circle-outline" tone="caution" title={text} body="" action={load === 'notFound' ? undefined : { label: t('rx4.tryAgain'), onPress: () => void fetch(), testID: 'rx4-load-retry' }} />
      </Frame>
    );
  }

  const savedText = t(data.documentType === 'prescription' ? 'rx4.saved.prescription' : 'rx4.saved.record');
  const hasMedicines = data.medicines.length + data.notReady.length + data.changes.length > 0;

  if (!data.ready) {
    const key = data.reason === 'reading_not_ready' ? 'reading' : data.reason === 'record_not_saved' ? 'notSaved' : 'empty';
    return (
      <Frame title={t('rx4.title')} onBack={nav.back} testID={`rx4-not-ready-${key}`}>
        <NoteCard testID="rx4-ready-note" icon="information-circle-outline" title={t(`rx4.${key}.title` as 'rx4.empty.title')} body={t(`rx4.${key}.body` as 'rx4.empty.body')} />
        <ButtonStack>
          <ActionButton testID="rx4-view-record" label={t('rx4.viewRecord')} onPress={() => nav.viewRecord(recordId)} />
        </ButtonStack>
      </Frame>
    );
  }

  if (data.medicines.length + data.notReady.length + data.changes.length + data.tests.length === 0 && screen !== 'result') {
    return (
      <Frame title={t('rx4.title')} onBack={nav.back} saved={savedText} sub={forLine} testID="rx4-empty">
        <NoteCard testID="rx4-empty-note" icon="information-circle-outline" title={t('rx4.empty.title')} body={t('rx4.empty.body')} />
        <ButtonStack>
          <ActionButton testID="rx4-view-record" label={t('rx4.viewRecord')} onPress={() => nav.viewRecord(recordId)} />
        </ButtonStack>
      </Frame>
    );
  }

  const compareLine = compareFor ? lineOf(compareFor.lineId) : null;
  const reactionLine = reactionFor ? lineOf(reactionFor) : null;
  const whichChange = whichFor ? changeOf(whichFor) : null;
  const planTest = planFor ? testOf(planFor) : null;
  const planLine = planFor ? lineOf(planFor) : null;
  const setupCombined = setup?.withLineIds && data ? combinedLines(data, lineOf(setup.lineId) ?? ({ labels: [] } as unknown as Line)) : [];
  const askLine = askUse ? lineOf(askUse.lineId) : null;
  const setupLine = setup ? lineOf(setup.lineId) : null;
  const stopChange = stop ? changeOf(stop.lineId) : null;
  const stopCourse = stop && stopChange ? ([stopChange.course, ...stopChange.candidates].find((c) => c?.courseId === stop.courseId) ?? null) : null;

  let body: React.ReactNode;
  if (screen === 'setup' && setup && setupLine) {
    body = (
      <SetupView
        line={setupLine}
        decision={setup.decision}
        draft={setup.draft}
        onDraft={(draft) => setSetup((s) => (s ? { ...s, draft } : s))}
        today={today}
        existing={setup.courseId ? (primaryCourse(setupLine) ?? compared[setup.lineId]?.now ?? null) : null}
        savedText={savedText}
        forLine={forLine}
        onBack={() => {
          setSetup(null);
          setScreen('list');
        }}
        onAdd={addSetup}
        combined={setup.withLineIds && setup.draft ? { hints: combinedDraft(setupCombined, today).hints, missing: combinedMissing(setup.draft, setupCombined) } : undefined}
      />
    );
  } else if (screen === 'stop' && stop && stopChange) {
    body = (
      <StopView
        change={stopChange}
        mode={stop.mode}
        course={stopCourse}
        fromDate={stop.mode === 'pause' ? today : stop.fromDate}
        reason={stop.reason}
        today={today}
        documentType={data.documentType}
        savedText={savedText}
        forLine={forLine}
        onFromDate={(fromDate) => setStop((s) => (s ? { ...s, fromDate } : s))}
        onReason={(reason) => setStop((s) => (s ? { ...s, reason } : s))}
        onBack={() => {
          setStop(null);
          setScreen('list');
        }}
        onAdd={addStop}
      />
    );
  } else if (screen === 'tests') {
    body = (
      <TestsView
        tests={data.tests}
        choices={effective}
        today={today}
        savedText={savedText}
        forLine={forLine}
        hasMedicines={hasMedicines}
        busy={saving}
        onAct={act}
        onClear={(id) => setChoice(id, null)}
        onBack={() => setScreen('list')}
        onReview={() => setScreen('confirm')}
      />
    );
  } else if (screen === 'confirm') {
    body = (
      <ConfirmView
        data={data}
        choices={effective}
        count={changeCount(effective)}
        today={today}
        savedText={savedText}
        forLine={forLine}
        offline={offline}
        saving={saving}
        error={error}
        hasMedicines={hasMedicines}
        onBack={() => setScreen('list')}
        onConfirm={() => void send()}
        onFinishWithout={() => void leave()}
      />
    );
  } else if (screen === 'result' && result) {
    body = (
      <ResultScreen
        what={savedText}
        recordSummary={recordSummary}
        result={result}
        laterCount={result.later.length}
        retrying={retrying}
        offline={offline}
        onRetry={() => void send(result.failed.filter((f) => f.retryable).map((f) => f.lineId))}
        onReviewAgain={reviewAgain}
        onDone={nav.done}
        onViewRecord={() => nav.viewRecord(recordId)}
        onViewMedicines={nav.viewMedicines}
        onReviewMedicines={() => void reopen([])}
      />
    );
  } else {
    body = (
      <ReviewListView
        data={data}
        choices={effective}
        reopened={reopened}
        sameAs={sameAs}
        doctorChecked={doctorChecked}
        picked={picked}
        today={today}
        forLine={forLine}
        savedText={savedText}
        offline={offline}
        resolveFailed={resolveFailed}
        busy={saving}
        handlers={{
          act,
          clear: (id) => setChoice(Object.keys(choices).find((k) => choices[k]?.withLineIds?.includes(id)) ?? id, null),
          compare: openCompare,
          sameAs: (id) => void openSame(id),
          doctor: (id, v) => setDoctorChecked((p) => ({ ...p, [id]: v })),
          reaction: (id) => setReactionFor(id),
          viewCourse: nav.viewCourse,
          viewRecord: nav.viewRecord,
          which: (id) => setWhichFor(id),
          combine,
          same: answerSame,
          finishChecking: () => nav.viewRecord(recordId),
        }}
        onReview={() => setScreen('confirm')}
        onNextTests={() => setScreen('tests')}
        onFinishWithout={() => void leave()}
        onRetryMatching={() => void fetch()}
        onClose={askToLeave}
      />
    );
  }

  return (
    <View style={partStyles.fill}>
      {body}
      <CompareSheet
        visible={!!compareFor && !!compareLine}
        line={compareLine}
        comparison={compareLine?.comparison ?? null}
        loading={compareFor?.state === 'loading'}
        failed={compareFor?.state === 'failed'}
        documentDate={data.documentDate}
        today={today}
        disabledDecisions={compareLine ? (['change'] as Decision[]).filter((d) => actionDisabled(compareLine, d, !!doctorChecked[compareLine.lineId])) : []}
        onChoose={(d) => {
          const id = compareFor?.lineId;
          setCompareFor(null);
          if (id) act(id, d);
        }}
        onSame={compareFor && sameAs[compareFor.lineId] ? (same) => answerSame(compareFor.lineId, same) : undefined}
        onClose={() => setCompareFor(null)}
      />
      <SamePicker visible={!!samePick} state={samePick?.state ?? 'loading'} courses={samePick?.courses ?? []} today={today} onPick={(c) => void pickSame(c)} onClose={() => setSamePick(null)} />
      <CurrentUseSheet
        visible={!!askUse && !!askLine}
        name={askLine?.name ?? ''}
        olderDate={formatDocumentDate(data.documentDate) ?? data.documentDate}
        onAnswer={answerUse}
        onClose={() => setAskUse(null)}
      />
      <ReactionSheet
        visible={!!reactionLine}
        line={reactionLine}
        onKeep={() => {
          if (reactionFor) setChoice(reactionFor, { decision: 'record_only' });
          setReactionFor(null);
        }}
        onLater={() => {
          if (reactionFor) setChoice(reactionFor, { decision: 'decide_later' });
          setReactionFor(null);
        }}
        onView={() => {
          setReactionFor(null);
          nav.viewReaction(reactionLine?.reaction?.entries.length === 1 ? reactionLine.reaction.entries[0]!.allergyId : undefined);
        }}
        onClose={() => setReactionFor(null)}
      />
      <WhichSheet
        visible={!!whichChange}
        change={whichChange}
        today={today}
        onPick={(course) => {
          const id = whichFor;
          setWhichFor(null);
          if (id) setPicked((p) => ({ ...p, [id]: course.courseId }));
        }}
        onNone={() => {
          if (whichFor) setChoice(whichFor, { decision: 'decide_later' });
          setWhichFor(null);
        }}
        onClose={() => setWhichFor(null)}
      />
      <PlanSheet
        visible={!!planTest || !!planLine}
        title={planTest?.title ?? (planLine ? lineTitle(planLine) : '')}
        onClose={() => setPlanFor(null)}
        onAdd={(v) => {
          if (planFor) setChoice(planFor, { decision: 'add_to_plan', ...(v.aroundDate ? { aroundDate: v.aroundDate } : {}), ...(v.reminder ? { reminder: true } : {}) });
          setPlanFor(null);
        }}
      />
      <FinishLaterSheet
        visible={finishLater}
        busy={saving}
        onFinish={() => {
          setFinishLater(false);
          void leave();
        }}
        onKeep={() => setFinishLater(false)}
      />
    </View>
  );
}

export { decidableChanges, isNote };
