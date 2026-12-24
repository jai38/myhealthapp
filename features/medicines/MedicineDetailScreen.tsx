// M02 container: loads one course, runs Pause, Resume, Stop, Complete, Extend, Edit Details, Log a
// Dose and Delete, and sends Edit Schedule, New course and Record Another Dose to their routes.
// Every change is one explicit tap on a button; none is made by loading, reading or a notification.
import { DoseUpdateSheet } from '../today/DoseUpdateSheet';
import { clockIn, patchFrom, restorePatch } from '../today/todayModel';
import type { Dose, IntakeBody, IntakePatch } from '../../services/medicines/medicine-types';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { Toast } from '../../design/components/Feedback/Toast';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { turnOnReminders } from '../../services/reminders';
import { remindersBody } from '../notifications/notificationsModel';
import type { CourseDetail, EditDetailsBody, IntakeEntry } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { clock, deviceTimeZone, hhmmInZone, shortDate } from './medicineFormat';
import { todayFor, type DetailAction } from './medicineModel';
import { medicineNotice, type MedicineNoticeStore } from './medicineNotice';
import { DetailSheets, type DetailSheet } from './DetailSheets';
import { isChangedElsewhere, useChangedElsewhere } from '../system/ChangedElsewhere';
import { MedicineDetailView, type DetailLoad } from './MedicineDetailView';
import { systemNow } from '../../services/time/system-now';

export interface DetailNav {
  back: () => void;
  openSchedule: (mode: 'edit' | 'new' | 'start', id: string) => void;
  openRecord: (fromId: string) => void;
  /** View Reaction: the one entry the server matched, or the list when there are several. */
  viewReaction: (allergyId?: string) => void;
}

export function useDetailNav(): DetailNav {
  const router = useRouter();
  return {
    back: () => (router.canGoBack() ? router.back() : router.replace('/medications')),
    openSchedule: (mode, id) => router.push({ pathname: '/medicine/schedule', params: { mode, id } }),
    openRecord: (fromId) => router.push({ pathname: '/medicine/record', params: { from: fromId } }),
    viewReaction: (id) => (id ? router.push({ pathname: '/allergies', params: { id } }) : router.push('/allergies')),
  };
}

type Api = Pick<
  MedicinesApi,
  'getCourse' | 'editSchedule' | 'setReminders' | 'editDetails' | 'pause' | 'resume' | 'stop' | 'complete' | 'extend' | 'deleteCourse' | 'recordIntake' | 'updateIntake' | 'deleteIntake' | 'listIntakes'
>;

type Toasted = { message: string; undoEntryId?: string; restore?: () => Promise<void> };

export function MedicineDetailContainer({
  id,
  nav,
  api = medicinesApi,
  notices = medicineNotice,
  now = systemNow,
  initialSheet = null,
  initialMenu = false,
}: {
  id: string;
  nav: DetailNav;
  api?: Api;
  notices?: MedicineNoticeStore;
  now?: () => number;
  /** The dev preview opens a sheet over the loaded course. */
  initialSheet?: DetailSheet | null;
  initialMenu?: boolean;
}) {
  const timeZone = deviceTimeZone();
  const [load, setLoad] = useState<DetailLoad>('loading');
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [more, setMore] = useState<IntakeEntry[]>([]);
  const [changing, setChanging] = useState<Dose | null>(null);
  const offline = useConnectivity().status === 'offline';
  const [loadingMore, setLoadingMore] = useState(false);
  const [sheet, setSheet] = useState<DetailSheet | null>(initialSheet);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [failedText, setFailedText] = useState<string | null>(null);
  const [toast, setToast] = useState<Toasted | null>(null);
  const [nowMs, setNowMs] = useState(now);
  const seq = useRef(0);
  const busy = useRef(false);
  const [editDirty, setEditDirty] = useState(false);

  const fetchCourse = useCallback(async () => {
    const mine = ++seq.current;
    setNowMs(now());
    try {
      const c = await api.getCourse(id, timeZone);
      if (mine !== seq.current) return null;
      setCourse(c);
      setMore([]);
      setLoad('ready');
      return c;
    } catch (e) {
      if (mine !== seq.current) return null;
      if (e instanceof ApiError && e.statusCode === 404) setLoad('notFound');
      else setLoad(offline && !course ? 'offlineNone' : course ? 'ready' : 'failed');
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id, timeZone, now, offline]);

  useEffect(() => {
    void fetchCourse();
  }, [fetchCourse]);

  // Back from Edit Schedule (M03) or Record (M04): show what changed.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void fetchCourse();
      focusedOnce.current = true;
    }, [fetchCourse]),
  );

  const today = todayFor(nowMs, timeZone);
  const formatTime = (iso: string) => clock(hhmmInZone(new Date(iso).getTime(), timeZone));

  // D15: Edit Details sends the updatedAt of the last read; a refusal shows the banner and keeps what was typed.
  const changedElsewhere = useChangedElsewhere({ hasUnsaved: editDirty, reload: () => void fetchCourse() });

  /** Runs one change. A 409 means the course moved on: ask again and say so. */
  const run = async (work: () => Promise<{ message: string; undoEntryId?: string } | void>) => {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setFailed(false);
    setFailedText(null);
    try {
      const done = await work();
      setSheet(null);
      if (done) setToast(done);
    } catch (e) {
      if (isChangedElsewhere(e)) {
        changedElsewhere.mark();
      } else if (e instanceof ApiError && e.statusCode === 409) {
        setSheet(null);
        await fetchCourse();
        setToast({ message: t(e.code === 'COURSE_NOT_STARTED' ? 'med.err.notStarted' : 'med.detail.stateChanged') });
      } else {
        setFailed(true);
      }
    } finally {
      busy.current = false;
      setWorking(false);
    }
  };

  const name = course?.nameAsWritten ?? '';

  const onAction = (action: DetailAction) => {
    if (!course) return;
    setFailed(false);
    setFailedText(null);
    switch (action) {
      case 'logDose':
        return setSheet('log');
      case 'editDetails':
        return setSheet('edit');
      case 'editSchedule':
        return nav.openSchedule('edit', course.id);
      case 'pause':
        return setSheet('pause');
      case 'stop':
        return setSheet('stop');
      case 'complete':
        return setSheet('complete');
      case 'extend':
        return setSheet('extend');
      case 'delete':
        return setSheet('delete');
      case 'startTaking':
        return setSheet('startQuestion');
      case 'newCourse':
      case 'scheduleInstead':
        return nav.openSchedule('new', course.id);
      case 'recordAnother':
      case 'iTookThis':
        return nav.openRecord(course.id);
      case 'resume':
        return void run(async () => {
          const next = await api.resume(course.id);
          setCourse(next);
          // Back on the list: if this was the last paused medicine the Paused tab goes and the list says so.
          notices.set({ message: t('med.resumedToast', { name }) });
          nav.back();
        });
      default: {
        const unhandled: never = action;
        return unhandled;
      }
    }
  };

  // T03-01: a recorded dose is changed only by the person's own Save here. Throws when not saved, so the sheet
  // offers Retry.
  const onSaveChange = async (dose: Dose, body: IntakeBody) => {
    const entry = dose.entry;
    if (!entry) return;
    const change = async (patch: IntakePatch) => {
      const res = await api.updateIntake(entry.id, patch);
      setMore((m) => m.map((e) => (e.id === res.entry.id ? res.entry : e)));
      await fetchCourse();
    };
    await change(patchFrom(body));
    setChanging(null);
    setToast({
      message: t('doseUpdate.saved', { name: dose.nameAsWritten || t('today.unknownMedicine') }),
      restore: () => change(restorePatch(entry)),
    });
  };

  const doEdit = (body: EditDetailsBody) =>
    run(async () => {
      setCourse(await api.editDetails(course!.id, body, course!.updatedAt));
      changedElsewhere.reset();
      return { message: t('med.detail.edited') };
    });

  const sheetsProps = course
    ? {
        sheet,
        course,
        today,
        nowMs,
        working,
        failed,
        failedText,
        changedElsewhere,
        onEditDirty: setEditDirty,
        onStartYes: () => {
          setSheet(null);
          nav.openSchedule('start', course.id);
        },
        onClose: () => {
          setSheet(null);
          setFailed(false);
          setFailedText(null);
          changedElsewhere.reset();
        },
        onPause: (reason: string) =>
          void run(async () => {
            setCourse(await api.pause(course.id, reason || undefined));
            return { message: t('med.detail.paused', { name }) };
          }),
        onStop: (input: { stoppedOn: string; reason: string }) =>
          void run(async () => {
            try {
              setCourse(await api.stop(course.id, { stoppedOn: input.stoppedOn, ...(input.reason ? { reason: input.reason } : {}) }));
            } catch (e) {
              // The only input here the server can refuse is the date: before the start, or before a dose taken.
              if (e instanceof ApiError && e.statusCode === 400 && (e.code === 'DATE_TOO_EARLY' || e.code === 'VALIDATION_ERROR')) {
                setFailedText(t('med.err.stopDate'));
              }
              throw e;
            }
            return { message: t('med.detail.stopped', { name }) };
          }),
        onExtend: (endDate: string) =>
          void run(async () => {
            setCourse(await api.extend(course.id, endDate));
            return { message: t('med.detail.extended', { name, date: shortDate(endDate, today) }) };
          }),
        onComplete: () =>
          void run(async () => {
            setCourse(await api.complete(course.id));
            return { message: t('med.detail.completedToast', { name }) };
          }),
        onEdit: (body: EditDetailsBody) => void doEdit(body),
        // Log a Dose: the person tapped Log Dose. "Just now" sends no time; the server stamps it.
        onLog: (actualAt?: string) =>
          void run(async () => {
            const res = await api.recordIntake(course.id, { status: 'taken', ...(actualAt ? { actualAt } : {}) });
            await fetchCourse();
            const at = res.entry.actualAt ?? actualAt ?? new Date(now()).toISOString();
            return { message: t('med.detail.doseLogged', { name, time: formatTime(at) }), undoEntryId: res.entry.id };
          }),
        onDelete: () =>
          void run(async () => {
            await api.deleteCourse(course.id);
            notices.set({ message: t('med.detail.deleted', { name }) });
            nav.back();
          }),
      }
    : null;

  const loadMore = async () => {
    if (!course || loadingMore) return;
    const shown = [...course.history, ...more];
    const last = shown[shown.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const page = await api.listIntakes(course.id, { limit: 20, before: last.occurredAt });
      setMore((m) => [...m, ...page.entries]);
    } catch {
      setFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const shownCount = course ? course.history.length + more.length : 0;

  return (
    <>
      <MedicineDetailView
        initialMenu={initialMenu}
        load={load}
        course={course}
        today={today}
        timeZone={timeZone}
        moreEntries={more}
        canLoadMore={!!course && course.historyCount > shownCount}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMore()}
        workFailed={failed && sheet === null}
        busy={working}
        onBack={nav.back}
        onRetry={() => {
          setLoad('loading');
          void fetchCourse();
        }}
        onAction={onAction}
        // M02 switch: the same permission flow as M03 and Screen B, then PATCH /courses/:id/reminders (in place: no new
        // schedule version, times and per-time amounts untouched). It changes no dose and marks nothing taken. A
        // when-needed medicine has no switch and is never sent `remindersOn: true`.
        onToggleReminders={(on) =>
          void run(async () => {
            const s = course?.schedule;
            const body = remindersBody(on, s ?? null, course?.whenNeeded);
            if (!s || !body) return;
            if (on) await turnOnReminders();
            await api.setReminders(course!.id, body);
            await fetchCourse();
          })
        }
        onSetEveryHours={(mode) =>
          void run(async () => {
            const s = course?.schedule;
            if (!s?.everyHours) return; // first_dose without everyHours is a 400
            await api.setReminders(course!.id, { everyHoursReminder: mode });
            await fetchCourse();
          })
        }
        onChangeDose={setChanging}
        onViewReaction={() => nav.viewReaction(course?.reactionDetails.length === 1 ? course.reactionDetails[0]!.allergyId : undefined)}
      />
      {sheetsProps ? <DetailSheets {...sheetsProps} /> : null}
      <DoseUpdateSheet
        dose={changing}
        nowMs={now()}
        offline={offline}
        formatTime={clockIn(timeZone)}
        zone={timeZone}
        onClose={() => setChanging(null)}
        onSave={onSaveChange}
      />
      {toast?.undoEntryId || toast?.restore ? (
        <UndoToast
          testID="med-detail-toast"
          visible
          message={toast.message}
          onUndo={() => {
            const { undoEntryId, restore } = toast;
            setToast(null);
            void (restore ? restore() : api.deleteIntake(undoEntryId as string).then(() => fetchCourse()))
              .then(() => setToast({ message: t('med.detail.doseUndone') }))
              .catch(() => setFailed(true));
          }}
          onDismiss={() => setToast(null)}
        />
      ) : toast ? (
        <Toast testID="med-detail-toast" visible message={toast.message} onHide={() => setToast(null)} />
      ) : null}
    </>
  );
}

export default function MedicineDetailScreen({ id, openExtend = false }: { id: string; openExtend?: boolean }) {
  const nav = useDetailNav();
  return <MedicineDetailContainer id={id} nav={nav} initialSheet={openExtend ? 'extend' : null} />;
}
