// M03 container: the draft, the page, the same-name check and the save. Add (POST /courses), Edit
// Schedule (PUT /courses/:id/schedule, a new version from now) and Start a New Course (POST
// /courses/:id/new-course). Confirm is one tap and idempotent: a second tap while saving is ignored.
// Nothing is sent until Confirm, and no time is ever filled in for the person (B1, D5).
import { toTabs } from '../shell/tabsNav';
import { useUnsaved } from '../shell/useUnsaved';
import { useHardwareBack } from '../shell/useHardwareBack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { t, type StringKey } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { authService } from '../../services/auth/auth-service';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import type { Course, CourseTab, ScheduleInput } from '../../services/medicines/medicine-types';
import { getReminderStatus, turnOnReminders } from '../../services/reminders';
import { useConnectivity } from '../../services/network/useConnectivity';
import { firstName as firstNameOf } from '../healthProfile/healthProfileModel';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { healthProfileApi, type HealthProfileApi } from '../../services/profile/health-profile-service';
import { NoteCard, partStyles } from './MedicineParts';
import { ReactionNotice, noticeTone, useAllergyMatches } from './reactionNotice';
import { deviceTimeZone } from './medicineFormat';
import { todayFor } from './medicineModel';
import { medicineNotice, type MedicineNoticeStore } from './medicineNotice';
import { sameMedicineCourse, sameNameCourse } from './recordModel';
import { createBody, startBody, draftFromCourse, draftIsDirty, emptyDraft, mergeNewTimes, scheduleInput, timeToHhmm, type ScheduleDraft } from './scheduleModel';
import { ScheduleView, type DuplicateCheck, type DuplicateGate, type SchedulePage } from './ScheduleView';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { View } from 'react-native';
import { ChangedElsewhereBanner, RefreshLoseSheet, isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import { systemNow } from '../../services/time/system-now';
import { useClientCourseId } from './useClientCourseId';

export type ScheduleMode = 'add' | 'edit' | 'new' | 'start';

export interface ScheduleNav {
  /** Leave the form (Back, Discard, or after a save). */
  leave: () => void;
  /** After Start a New Course: open the new course. */
  openCourse: (id: string) => void;
  viewCourse: (id: string) => void;
  /** View Reaction: opens that entry in PR-02 and returns here on Back. */
  viewReaction?: (allergyId: string) => void;
}

export function useScheduleNav(): ScheduleNav {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : toTabs('/medications'));
  // NAV-02: the medicine's screen (Medications tab) and Allergies (Profile tab) are inside the tabs, under this form.
  return {
    leave,
    openCourse: (id) => toTabs({ pathname: '/medicine/[id]', params: { id } }),
    viewCourse: (id) => toTabs({ pathname: '/medicine/[id]', params: { id } }, { askIfUnsaved: true }),
    viewReaction: (id) => toTabs({ pathname: '/allergies', params: { id } }, { askIfUnsaved: true }),
  };
}

type Api = Pick<MedicinesApi, 'createCourse' | 'editSchedule' | 'newCourse' | 'startCourse' | 'getCourse' | 'listCourses'>;

const STATUS_WORD: Record<string, 'courseStatus.active' | 'courseStatus.paused' | 'courseStatus.stopped' | 'courseStatus.completed' | 'courseStatus.inactive'> = {
  ACTIVE: 'courseStatus.active',
  PAUSED: 'courseStatus.paused',
  DISCONTINUED: 'courseStatus.stopped',
  COMPLETED: 'courseStatus.completed',
  INACTIVE: 'courseStatus.inactive',
};

export function ScheduleContainer({
  mode,
  courseId,
  nav,
  api = medicinesApi,
  notices = medicineNotice,
  now = systemNow,
  firstName,
  initialPage,
  allergyApi = healthProfileApi,
  allergyDelayMs,
  initialDraft,
}: {
  mode: ScheduleMode;
  courseId?: string;
  nav: ScheduleNav;
  api?: Api;
  notices?: MedicineNoticeStore;
  now?: () => number;
  firstName?: string;
  initialPage?: SchedulePage;
  /** The server's name check, for the information note. A failed check shows no note (and never "safe"). */
  allergyApi?: Pick<HealthProfileApi, 'matchAllergies'>;
  allergyDelayMs?: number;
  /** The dev preview opens the review page with a draft already filled. */
  initialDraft?: ScheduleDraft;
}) {
  const offline = useConnectivity().status === 'offline';
  const timeZone = deviceTimeZone();
  const today = todayFor(now(), timeZone);
  // A managed profile is named (T07-03): the entry goes to them, not to the person signed in.
  const { isManaged, current } = useCurrentProfile();
  const name = firstName ?? firstNameOf(isManaged ? current?.name : authService.getSession()?.fullName) ?? '';
  const [draft, setDraft] = useState<ScheduleDraft | null>(initialDraft ?? (mode === 'add' ? emptyDraft(today) : null));
  const [loadFailed, setLoadFailed] = useState(false);
  const [page, setPage] = useState<SchedulePage>(initialPage ?? (mode === 'add' ? 1 : 2));
  // Asked after the person pauses typing: the note shows under the name on page 1 and first on Review (DA-14). On
  // Review an allergy or "not sure" match asks for the tick (M03-OD-1 v1.1); a side effect only informs.
  const reactionMatches = useAllergyMatches(draft?.name ?? '', allergyApi, allergyDelayMs);
  const tickRequired = mode !== 'edit' && noticeTone(reactionMatches) === 'caution';
  const [checkedWithDoctor, setCheckedWithDoctor] = useState(false);
  const typedName = draft?.name ?? '';
  useEffect(() => setCheckedWithDoctor(false), [typedName, tickRequired]);
  const [howOpen, setHowOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateCheck>({ kind: 'checking' });
  const busy = useRef(false);
  const withCourseId = useClientCourseId();
  const [baseName, setBaseName] = useState('');
  // D15: the updatedAt of the last read of the course, sent as If-Match with Edit Schedule.
  const updatedAt = useRef<string | null>(null);
  const baseDraft = useRef<string | null>(null);
  const changedElsewhere = useChangedElsewhere({
    hasUnsaved: draft !== null && baseDraft.current !== null && JSON.stringify(draft) !== baseDraft.current,
    reload: () => void loadCourse(),
  });

  const loadCourse = useCallback(async () => {
    if (mode === 'add' || !courseId) return;
    setLoadFailed(false);
    try {
      const c = await api.getCourse(courseId, timeZone);
      setBaseName(c.nameAsWritten);
      const fresh = draftFromCourse(c, today);
      // Starting to take it, or a new course of it: reminders start on, as for any newly scheduled medicine. Editing
      // the schedule keeps the person's stored choice.
      if (mode === 'start' || mode === 'new') fresh.remindersOn = true;
      updatedAt.current = c.updatedAt;
      baseDraft.current = JSON.stringify(fresh);
      setDraft(fresh);
      setSaveFailed(null);
    } catch {
      setLoadFailed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, courseId, mode, timeZone]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  // The duplicate check runs when the Review page opens (M03 §4.2). An active medicine with the same name, form and
  // strength is a choice (add a time, or keep it separate); the same name alone is information; a check that
  // cannot be made says so and waits for the person's tick.
  const checkedFor = useRef<string | null>(null);
  const [recheck, setRecheck] = useState(0);
  const [dupChoice, setDupChoice] = useState<'addTime' | 'separate' | null>(null);
  const [failedAck, setFailedAck] = useState(false);
  const [mergeInput, setMergeInput] = useState<{ courseId: string; name: string; updatedAt: string; input: ScheduleInput } | null>(null);
  useEffect(() => {
    if (mode !== 'add' || page !== 3 || !draft) return;
    const key = `${draft.name.trim().toLowerCase()}|${draft.form ?? ''}|${draft.strength.trim().toLowerCase()}|${[...draft.times.map((x) => (x ? timeToHhmm(x) : ''))].join(',')}|${draft.how}|${recheck}`;
    if (checkedFor.current === key) return;
    checkedFor.current = key;
    setDuplicate({ kind: 'checking' });
    setDupChoice(null);
    setFailedAck(false);
    setMergeInput(null);
    void (async () => {
      try {
        const tabs: CourseTab[] = ['scheduled', 'paused', 'history'];
        const lists = await Promise.all(tabs.map((tab) => api.listCourses(tab, 'all')));
        const all: Course[] = lists.flatMap((l) => l.courses);
        const formText = draft.form ? t(`med.form.${draft.form}` as StringKey) : null;
        const same = sameMedicineCourse(all, { name: draft.name, form: formText, strength: draft.strength.trim() === '' ? null : draft.strength });
        if (same) {
          const existing = await api.getCourse(same.id, timeZone);
          if (checkedFor.current !== key) return;
          const merged = mergeNewTimes(existing, draft, today, timeZone);
          if (merged.ok) setMergeInput({ courseId: same.id, name: same.nameAsWritten, updatedAt: existing.updatedAt, input: merged.input });
          setDuplicate({
            kind: 'match',
            courseId: same.id,
            status: t(STATUS_WORD[same.status] ?? 'courseStatus.active'),
            addTimeBlocked: merged.ok ? null : t(merged.reason === 'cadence' ? 'med.m03.dup.blockCadence' : merged.reason === 'noTimes' ? 'med.m03.dup.blockNoTimes' : 'med.m03.dup.blockSame'),
          });
          return;
        }
        const found = sameNameCourse(all, draft.name);
        if (checkedFor.current !== key) return;
        setDuplicate(found ? { kind: 'found', courseId: found.id, status: t(STATUS_WORD[found.status] ?? 'courseStatus.active') } : { kind: 'none' });
      } catch {
        if (checkedFor.current === key) setDuplicate({ kind: 'failed' });
      }
    })();
  }, [mode, page, draft, api, recheck, timeZone, today]);
  const dupGate: DuplicateGate = {
    choice: dupChoice,
    onChoice: setDupChoice,
    ack: failedAck,
    onAck: setFailedAck,
    onRetry: () => {
      checkedFor.current = null;
      setRecheck((n) => n + 1);
    },
  };

  const [askPermissionNote, setAskPermissionNote] = useState(false);
  useEffect(() => {
    let live = true;
    void getReminderStatus().then((s) => live && setAskPermissionNote(s.permission === 'not_asked'));
    return () => {
      live = false;
    };
  }, []);

  const back = () => {
    if (page === 3) return setPage(2);
    if (page === 2 && mode !== 'edit') return setPage(1);
    if (draft && mode === 'add' && draftIsDirty(draft, today)) return setDiscardOpen(true);
    nav.leave();
  };

  const confirm = async () => {
    if (!draft || busy.current) return;
    // The tick is the person's own act: with a recorded allergy match, nothing is saved until it is given.
    if (tickRequired && !checkedWithDoctor) return;
    busy.current = true;
    setSaving(true);
    setSaveFailed(null);
    const adding = mode === 'add' && duplicate.kind === 'match' && dupChoice === 'addTime';
    const reminds = adding ? mergeInput?.input.remindersOn === true : draft.remindersOn && draft.how !== 'whenNeeded';
    try {
      if (mode === 'add' && duplicate.kind === 'match' && dupChoice === 'addTime') {
        // M03: the new time joins the medicine the person already takes (PUT /courses/:id/schedule); nothing new is made.
        if (!mergeInput) throw new Error('no merge');
        await api.editSchedule(mergeInput.courseId, mergeInput.input, mergeInput.updatedAt);
        notices.set({ message: t('med.m03.dup.timeAdded', { name: mergeInput.name }) });
        nav.openCourse(mergeInput.courseId);
      } else if (mode === 'add') {
        const made = await api.createCourse(withCourseId(createBody(draft, timeZone)));
        notices.set({ message: t('med.m03.added', { name: made.nameAsWritten }) });
        nav.leave();
      } else if (mode === 'start' && courseId) {
        // Start Taking: the one explicit action that makes a "Prescribed, not started" course Active (rule 11).
        await api.startCourse(courseId, startBody(draft, timeZone), updatedAt.current);
        notices.set({ message: t('med.m03.startedTaking', { name: baseName }) });
        nav.leave();
      } else if (mode === 'edit' && courseId) {
        await api.editSchedule(courseId, scheduleInput(draft, timeZone), updatedAt.current);
        notices.set({ message: t('med.m03.scheduleSaved', { name: baseName }) });
        nav.leave();
      } else if (courseId) {
        const made = await api.newCourse(courseId, withCourseId(createBody(draft, timeZone)));
        notices.set({ message: t('med.m03.courseStarted', { name: made.nameAsWritten }) });
        nav.openCourse(made.id);
      }
    } catch (e) {
      if (isChangedElsewhere(e)) changedElsewhere.mark();
      else if (e instanceof ApiError && e.code === 'COURSE_NOT_INACTIVE') {
        // Someone (or another phone) already started it: show the course as it is now, and send nothing again.
        notices.set({ message: t('med.m03.startStale') });
        busy.current = true;
        nav.openCourse(courseId ?? '');
        return;
      } else if (e instanceof ApiError && e.code === 'COURSE_PAUSED') setSaveFailed(t('med.m03.paused409'));
      else if (e instanceof ApiError && (e.code === 'COURSE_NOT_ACTIVE' || e.code === 'COURSE_NOT_FINISHED')) setSaveFailed(t('med.m03.notActive409'));
      else setSaveFailed(t('med.m03.saveFailed'));
      busy.current = false;
      setSaving(false);
      return;
    }
    // The permission question comes here, with the first scheduled medicine. A "no" keeps the choice (D5).
    if (reminds) void turnOnReminders();
    // Stay "saving" after success: the screen is leaving, and a second tap must not send again.
    busy.current = true;
  };

  useHardwareBack(back);
  useUnsaved(draft !== null && mode === 'add' && draftIsDirty(draft, today));

  if (!draft) {
    return (
      <View style={partStyles.page} testID={loadFailed ? 'med-m03-load-failed' : 'med-m03-loading'}>
        {loadFailed ? (
          <NoteCard icon="warning-outline" title={t('med.detail.loadFailed')} action={{ label: t('common.retry'), onPress: () => void loadCourse(), testID: 'med-m03-retry' }} />
        ) : (
          <Skeleton shape="block" height={160} />
        )}
      </View>
    );
  }

  return (
    <ScheduleView
      page={page}
      draft={draft}
      onDraft={(next) => {
        // D5: the system prompt shows only when the person first turns reminders on. A decline keeps their choice.
        if (!draft.remindersOn && next.remindersOn) void turnOnReminders();
        setDraft(next);
        setSaveFailed(null);
      }}
      today={today}
      firstName={name}
      mode={mode}
      onPage={setPage}
      onBack={back}
      onConfirm={() => void confirm()}
      saving={saving}
      saveFailed={saveFailed}
      offline={offline}
      askPermissionNote={askPermissionNote}
      duplicate={duplicate}
      dupGate={dupGate}
      onViewDuplicate={nav.viewCourse}
      reactionTick={tickRequired ? { checked: checkedWithDoctor, onChange: setCheckedWithDoctor } : null}
      reactionSlot={<ReactionNotice matches={reactionMatches} onView={(id) => nav.viewReaction?.(id)} />}
      changedSlot={
        mode === 'edit' || mode === 'start' ? (
          <>
            {changedElsewhere.changed ? <ChangedElsewhereBanner prefix="med-m03" onRefresh={changedElsewhere.onRefresh} /> : null}
            <RefreshLoseSheet prefix="med-m03" state={changedElsewhere} />
          </>
        ) : undefined
      }
      howOpen={howOpen}
      onOpenHow={() => setHowOpen(true)}
      onCloseHow={() => setHowOpen(false)}
      endOpen={endOpen}
      onOpenEnd={() => setEndOpen(true)}
      onCloseEnd={() => setEndOpen(false)}
      discardOpen={discardOpen}
      onDiscard={() => {
        setDiscardOpen(false);
        nav.leave();
      }}
      onKeepEditing={() => setDiscardOpen(false)}
    />
  );
}

export default function ScheduleScreen() {
  const nav = useScheduleNav();
  const params = useLocalSearchParams<{ mode?: string; id?: string }>();
  const mode: ScheduleMode = params.mode === 'edit' || params.mode === 'new' || params.mode === 'start' ? params.mode : 'add';
  const id = typeof params.id === 'string' ? params.id : undefined;
  return <ScheduleContainer mode={id || mode === 'add' ? mode : 'add'} courseId={id} nav={nav} />;
}
