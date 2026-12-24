// S06 Today's data: GET /today for the phone's own time zone, the actions that write an intake, and
// nothing else. Only an explicit call to markTaken or saveUpdate writes an entry (rules 14, 15); a
// reload, the minute tick, coming back online or opening the app never does. Nothing here logs a
// medicine name (rule 8).
import { assertCanWrite } from '../../services/profile/view-only';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '../../services/api/client';
import { authService } from '../../services/auth/auth-service';
import { createSessionCache } from '../../services/auth/session-cache';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { loadToday, saveToday } from '../../services/medications/today-cache-store';
import { courseListCache } from '../../services/medicines/course-list-cache';
import type { Dose, IntakeBody, Today } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { dateInZone, deviceTimeZone } from '../medicines/medicineFormat';
import { doseQueue, newClientEntryId, type DoseQueue, type QueuedDose, type RefusedDose } from '../../services/offline/dose-queue';
import { createReplayer, doseReplayer, type Replayer } from '../../services/offline/dose-replay';
import {
  QUEUED_ENTRY_PREFIX,
  advanceStatuses,
  applyQueued,
  markTakenBody,
  patchFrom,
  restorePatch,
  todayScreenState,
  unsentDoseKeys,
  withDose,
  type TodayScreenState,
} from './todayModel';
import { systemNow } from '../../services/time/system-now';

const TICK_MS = 60_000;

export type TodayApi = Pick<MedicinesApi, 'getToday' | 'listCourses' | 'recordIntake' | 'deleteIntake'> & Partial<Pick<MedicinesApi, 'updateIntake' | 'getCourse'>>;

// The last successful load, for the offline view. In memory for this app run only.
// It belongs to the signed-in person and is emptied when they sign out or another person signs in.
const todayCache = createSessionCache<{ today: Today; at: number }>();
export function clearTodayCache(): void {
  todayCache.clear();
}

export interface UseTodayResult {
  screenState: TodayScreenState;
  today: Today | null;
  /** Set when the day shown is an earlier one than the phone's and can't be refreshed: its date (T3-16). */
  staleDay: string | null;
  isOffline: boolean;
  /** The last load failed (the cached day, if any, is still shown). */
  failed: boolean;
  /** Epoch ms of the last successful load in this app run, or null. */
  lastUpdatedAt: number | null;
  nowMs: number;
  retry: () => Promise<void>;
  /** Doses with an update waiting to send (doseKey), shown "Not sent yet" (ED-01 §6). */
  unsentKeys: ReadonlySet<string>;
  /** How many dose updates wait to send. */
  unsentCount: number;
  /** Updates the server refused on replay, until the person says OK. */
  refused: RefusedDose[];
  dismissRefused: (id: string) => Promise<void>;
  /** The explicit Mark as Taken tap: logs now. Returns the entry id for Undo. */
  markTaken: (dose: Dose) => Promise<{ entryId: string; before: Dose }>;
  /** Undo within the toast: deletes that entry, so the dose goes back with no trace of Taken. */
  undoTaken: (entryId: string, before: Dose) => Promise<void>;
  /**
   * S07 Save: records exactly what the person chose, or changes what was recorded (T03-01). Throws when it was not
   * saved. Resolves to the Undo for it, or null when there is none.
   */
  saveUpdate: (dose: Dose, body: IntakeBody) => Promise<(() => Promise<void>) | null>;
}

export interface TodayOfflineDeps {
  /** Where unsent dose updates are kept. Defaults to the phone's own queue (D14). */
  queue?: DoseQueue;
  replayer?: Replayer;
}

/** A request that never reached the server (or whose answer never came back): the update is kept on the phone. */
const lostConnection = (e: unknown) => e instanceof ApiError && e.statusCode === 0;

export function useToday(
  api: TodayApi = medicinesApi,
  now: () => number = systemNow,
  deps: TodayOfflineDeps = {},
): UseTodayResult {
  const timeZone = useMemo(deviceTimeZone, []);
  const offline = useConnectivity().status === 'offline';
  const queue = deps.queue ?? doseQueue;
  const replayer = useMemo<Replayer>(
    () => deps.replayer ?? (deps.queue ? createReplayer({ queue: deps.queue, api: () => api as never }) : doseReplayer),
    [deps.replayer, deps.queue, api],
  );
  const [queued, setQueued] = useState<QueuedDose[]>([]);
  const [refused, setRefused] = useState<RefusedDose[]>([]);
  const [rawToday, setToday] = useState<Today | null>(() => todayCache.get('today')?.today ?? null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(() => todayCache.get('today')?.at ?? null);
  const [failed, setFailed] = useState(false);
  const [hasCourses, setHasCourses] = useState<boolean | null>(null);
  const [nowMs, setNowMs] = useState(now);
  const seq = useRef(0);
  const busy = useRef(false);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setNowMs(now());
    try {
      // T02-26: on a cold start the day saved on the phone is drawn before the network is asked, so opening with no
      // connection never waits on a request (or its retries) to show it. Only today's copy: an older one waits for the
      // failed load below, which labels it with its date.
      if (!todayCache.get('today')) {
        const saved = await loadToday();
        if (mine !== seq.current) return;
        if (saved && saved.today.date === dateInZone(now(), timeZone)) {
          todayCache.set('today', { today: saved.today, at: saved.at });
          setToday(saved.today);
          setLastUpdatedAt(saved.at);
          setHasCourses(saved.hasCourses);
        }
      }
      const res = await api.getToday(timeZone);
      if (mine !== seq.current) return;
      const at = now();
      todayCache.set('today', { today: res, at });
      void saveToday({ today: res, at, hasCourses: res.hero.total > 0 ? true : null });
      setToday(res);
      setLastUpdatedAt(at);
      setFailed(false);
      if (res.hero.total > 0) setHasCourses(true);
      else {
        // An empty day is "nothing due" for someone with medicines, and the first-time Today (S05) for
        // someone with none at all.
        // The counts cover every tab, so one call tells us.
        const list = await api.listCourses('scheduled', 'all');
        if (mine !== seq.current) return;
        // The Medications tab opens on this same list: it draws from this copy and refreshes behind it.
        courseListCache.set('scheduled', 'all', list);
        const { counts } = list;
        const any = counts.scheduled + counts.paused + counts.history > 0;
        setHasCourses(any);
        void saveToday({ today: res, at, hasCourses: any });
      }
    } catch {
      if (mine !== seq.current) return;
      // After a restart there is nothing in memory: show the day saved on the phone, with its age (T08-06).
      if (!todayCache.get('today')) {
        const saved = await loadToday();
        if (mine !== seq.current) return;
        if (saved) {
          todayCache.set('today', { today: saved.today, at: saved.at });
          setToday(saved.today);
          setLastUpdatedAt(saved.at);
          setHasCourses(saved.hasCourses);
        }
      }
      setFailed(true);
    }
  }, [api, timeZone, now]);

  useEffect(() => {
    void load();
  }, [load]);

  // Another person signed in, or the session ended: drop what the last person's screen held and ask again.
  const userRef = useRef<string | null>(authService.getSession()?.userId ?? null);
  useEffect(
    () =>
      authService.subscribe((session) => {
        const id = session?.userId ?? null;
        if (id === userRef.current) return;
        userRef.current = id;
        seq.current++;
        setToday(null);
        setLastUpdatedAt(null);
        setHasCourses(null);
        setFailed(false);
        if (id !== null) void load();
      }),
    [load],
  );

  // The server moves a dose from Upcoming to Due now to Not confirmed with time; ask again each minute.
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(now());
      if (!busy.current) void load();
    }, TICK_MS);
    return () => clearInterval(id);
  }, [load, now]);

  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) void load();
      focused.current = true;
    }, [load]),
  );
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) void load();
    wasOffline.current = offline;
  }, [offline, load]);

  const offlineRef = useRef(offline);
  offlineRef.current = offline;

  // The queue: read at start, and again whenever it changes. Another person signing in clears it (queue.syncWithSession).
  const readQueue = useCallback(async () => {
    const [q, r] = await Promise.all([queue.list(), queue.refused()]);
    if (!alive.current) return;
    setQueued(q);
    setRefused(r);
  }, [queue]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void readQueue();
    // Opening Today sends what waits too (single-flight, so the app's own replay and this one never overlap).
    if (!offlineRef.current) void replayer.replay().catch(() => undefined);
    const stop = queue.subscribe(() => void readQueue());
    // D14: after a replay sent or refused something, ask the server for the day again (the server's entry wins).
    const stopReplay = replayer.subscribe(() => void load());
    return () => {
      alive.current = false;
      stop();
      stopReplay();
    };
  }, [queue, replayer, readQueue, load]);

  // D14: back online, send what waits (the app also does this on reconnect, on foreground and after each request).
  const wasOfflineForReplay = useRef(offline);
  useEffect(() => {
    if (wasOfflineForReplay.current && !offline) void replayer.replay().catch(() => undefined);
    wasOfflineForReplay.current = offline;
  }, [offline, replayer]);

  const toastEntryId = (id: string) => `${QUEUED_ENTRY_PREFIX}${id}`;

  const markTaken = useCallback(
    async (dose: Dose) => {
      assertCanWrite(); // View only: nothing is sent or queued
      if (busy.current) throw new ApiError(0, 'BUSY', 'Already saving');
      busy.current = true;
      const tapped = new Date(now());
      const clientEntryId = newClientEntryId();
      try {
        if (!offlineRef.current) {
          try {
            const res = await api.recordIntake(dose.courseId, { ...markTakenBody(dose), clientEntryId });
            if (res.dose) setToday((cur) => (cur ? withDose(cur, res.dose as Dose) : cur));
            else void load();
            return { entryId: res.entry.id, before: dose };
          } catch (e) {
            if (!lostConnection(e)) {
              if (e instanceof ApiError && e.statusCode === 409) void load();
              throw e;
            }
          }
        }
        // Offline, or the connection dropped mid-request: kept on the phone with the same id, so a send that
        // already got through is still one entry. The tap time is the entry's actualAt.
        const kept = await queue.enqueueRecord(
          { courseId: dose.courseId, scheduledDate: dose.scheduledDate, scheduledTime: dose.scheduledTime, scheduledAt: dose.scheduledAt, status: 'taken', actualAt: tapped.toISOString(), clientEntryId },
          tapped,
        );
        if (!kept) throw new ApiError(0, 'NETWORK_ERROR', 'Not saved');
        return { entryId: toastEntryId(kept.id), before: dose };
      } finally {
        busy.current = false;
      }
    },
    [api, load, queue, now],
  );

  const undoTaken = useCallback(
    async (entryId: string, before: Dose) => {
      assertCanWrite(); // View only: nothing is sent or queued
      busy.current = true;
      try {
        if (entryId.startsWith(QUEUED_ENTRY_PREFIX)) {
          // Only on this phone: Taken then Undo sends nothing (AT-ED-07). If it was already sent, nothing here can
          // say which entry it became, so the screen asks the server again and the person is told it was not undone.
          // Paused: a send of this very entry finishes first, so it is either still here to remove or already sent.
          const removed = await replayer.whilePaused(() => queue.cancel(before));
          if (!removed) throw new ApiError(0, 'NOT_QUEUED', 'Already sent');
          return;
        }
        try {
          if (offlineRef.current) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
          await api.deleteIntake(entryId);
          setToday((cur) => (cur ? withDose(cur, before) : cur));
        } catch (e) {
          if (!lostConnection(e)) throw e;
          await queue.enqueueUndo(
            { courseId: before.courseId, scheduledDate: before.scheduledDate, scheduledTime: before.scheduledTime, entryId },
            new Date(now()),
          );
        }
      } finally {
        busy.current = false;
        if (!offlineRef.current) void load();
      }
    },
    [api, load, queue, now, replayer],
  );

  const saveUpdate = useCallback(
    async (dose: Dose, body: IntakeBody) => {
      assertCanWrite(); // View only: nothing is sent or queued
      const entry = dose.entry;
      // T03-01: a dose the server already holds is changed in place; a change needs the connection.
      if (entry && !entry.id.startsWith(QUEUED_ENTRY_PREFIX)) {
        if (offlineRef.current || !api.updateIntake) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
        const change = async (patch: ReturnType<typeof patchFrom>) => {
          const res = await api.updateIntake!(entry.id, patch);
          if (res.dose) setToday((cur) => (cur ? withDose(cur, res.dose as Dose) : cur));
          void load();
        };
        await change(patchFrom(body));
        return () => change(restorePatch(entry));
      }
      const clientEntryId = newClientEntryId();
      if (!offlineRef.current) {
        try {
          const res = await api.recordIntake(dose.courseId, { ...body, clientEntryId });
          if (res.dose) setToday((cur) => (cur ? withDose(cur, res.dose as Dose) : cur));
          void load();
          // A queued record being changed has no server entry to take back to what it said before.
          return entry ? null : () => undoTaken(res.entry.id, dose);
        } catch (e) {
          if (!lostConnection(e)) {
            if (e instanceof ApiError && e.statusCode === 409) void load();
            throw e;
          }
        }
      }
      const kept = await replayer.whilePaused(() => queue.enqueueRecord(
        {
          courseId: dose.courseId,
          scheduledDate: dose.scheduledDate,
          scheduledTime: dose.scheduledTime,
          scheduledAt: dose.scheduledAt,
          status: body.status,
          ...(body.actualAt ? { actualAt: body.actualAt } : {}),
          ...(body.skipReason ? { skipReason: body.skipReason } : {}),
          clientEntryId,
        },
        new Date(now()),
      ));
      if (!kept) throw new ApiError(0, 'NETWORK_ERROR', 'Not saved');
      return entry ? null : () => undoTaken(toastEntryId(kept.id), dose);
    },
    [api, load, queue, now, replayer, undoTaken],
  );

  const dismissRefused = useCallback((id: string) => queue.dismissRefused(id), [queue]);

  // The day with the person's own unsent taps laid over it.
  // Offline or after a failed load, statuses follow the phone's clock (T3-16); online the server's word stands (D2).
  const stale = offline || failed;
  const today = useMemo(() => {
    if (!rawToday) return null;
    const day = applyQueued(rawToday, queued, nowMs);
    return stale ? advanceStatuses(day, nowMs) : day;
  }, [rawToday, queued, nowMs, stale]);
  const staleDay = stale && today && today.date < dateInZone(nowMs, today.timeZone) ? today.date : null;
  const unsentKeys = useMemo(() => unsentDoseKeys(queued), [queued]);

  const screenState = todayScreenState({ today, failed, hasCourses });
  return {
    screenState,
    today,
    staleDay,
    failed,
    isOffline: offline,
    lastUpdatedAt,
    nowMs,
    retry: load,
    unsentKeys,
    unsentCount: queued.length,
    refused,
    dismissRefused,
    markTaken,
    undoTaken,
    saveUpdate,
  };
}
