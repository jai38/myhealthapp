// S06 Today's data: GET /today for the phone's own time zone, the actions that write an intake, and
// nothing else. Only an explicit call to markTaken or saveUpdate writes an entry (rules 14, 15); a
// reload, the minute tick, coming back online or opening the app never does. Nothing here logs a
// medicine name (rule 8).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '../../services/api/client';
import { authService } from '../../services/auth/auth-service';
import { createSessionCache } from '../../services/auth/session-cache';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import type { Dose, IntakeBody, Today } from '../../services/medicines/medicine-types';
import { useConnectivity } from '../../services/network/useConnectivity';
import { deviceTimeZone } from '../medicines/medicineFormat';
import { markTakenBody, todayScreenState, withDose, type TodayScreenState } from './todayModel';

const TICK_MS = 60_000;

export type TodayApi = Pick<MedicinesApi, 'getToday' | 'listCourses' | 'recordIntake' | 'deleteIntake'>;

// The last successful load, for the offline view. In memory for this app run only.
// It belongs to the signed-in person and is emptied when they sign out or another person signs in.
const todayCache = createSessionCache<{ today: Today; at: number }>();
export function clearTodayCache(): void {
  todayCache.clear();
}

export interface UseTodayResult {
  screenState: TodayScreenState;
  today: Today | null;
  isOffline: boolean;
  /** The last load failed (the cached day, if any, is still shown). */
  failed: boolean;
  /** Epoch ms of the last successful load in this app run, or null. */
  lastUpdatedAt: number | null;
  nowMs: number;
  retry: () => Promise<void>;
  /** The explicit Mark as Taken tap: logs now. Returns the entry id for Undo. */
  markTaken: (dose: Dose) => Promise<{ entryId: string; before: Dose }>;
  /** Undo within the toast: deletes that entry, so the dose goes back with no trace of Taken. */
  undoTaken: (entryId: string, before: Dose) => Promise<void>;
  /** S07 Save: records exactly what the person chose. Throws when it was not saved. */
  saveUpdate: (dose: Dose, body: IntakeBody) => Promise<void>;
}

export function useToday(api: TodayApi = medicinesApi, now: () => number = () => Date.now()): UseTodayResult {
  const timeZone = useMemo(deviceTimeZone, []);
  const offline = useConnectivity().status === 'offline';
  const [today, setToday] = useState<Today | null>(() => todayCache.get('today')?.today ?? null);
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
      const res = await api.getToday(timeZone);
      if (mine !== seq.current) return;
      const at = now();
      todayCache.set('today', { today: res, at });
      setToday(res);
      setLastUpdatedAt(at);
      setFailed(false);
      if (res.hero.total > 0) setHasCourses(true);
      else {
        // An empty day is "nothing due" for someone with medicines, and the first-time Today (S05) for
        // someone with none at all.
        // The counts cover every tab, so one call tells us.
        const { counts } = await api.listCourses('scheduled', 'all');
        if (mine !== seq.current) return;
        setHasCourses(counts.scheduled + counts.paused + counts.history > 0);
      }
    } catch {
      if (mine !== seq.current) return;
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

  const markTaken = useCallback(
    async (dose: Dose) => {
      if (busy.current) throw new ApiError(0, 'BUSY', 'Already saving');
      busy.current = true;
      try {
        const res = await api.recordIntake(dose.courseId, markTakenBody(dose));
        if (res.dose) setToday((cur) => (cur ? withDose(cur, res.dose as Dose) : cur));
        else void load();
        return { entryId: res.entry.id, before: dose };
      } catch (e) {
        if (e instanceof ApiError && e.statusCode === 409) void load();
        throw e;
      } finally {
        busy.current = false;
      }
    },
    [api, load],
  );

  const undoTaken = useCallback(
    async (entryId: string, before: Dose) => {
      busy.current = true;
      try {
        await api.deleteIntake(entryId);
        setToday((cur) => (cur ? withDose(cur, before) : cur));
      } finally {
        busy.current = false;
        void load();
      }
    },
    [api, load],
  );

  const saveUpdate = useCallback(
    async (dose: Dose, body: IntakeBody) => {
      try {
        const res = await api.recordIntake(dose.courseId, body);
        if (res.dose) setToday((cur) => (cur ? withDose(cur, res.dose as Dose) : cur));
        void load();
      } catch (e) {
        if (e instanceof ApiError && e.statusCode === 409) void load();
        throw e;
      }
    },
    [api, load],
  );

  const screenState = todayScreenState({ today, failed, hasCourses });
  return { screenState, today, failed, isOffline: offline, lastUpdatedAt, nowMs, retry: load, markTaken, undoTaken, saveUpdate };
}
