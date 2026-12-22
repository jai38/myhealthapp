// PR-05 (Phase 8 T3): the phone-side reads the Notifications screens and the Today card share. Each one
// fails quietly to "unknown": a failed read must never invent a problem or hide one.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { ApiError } from '../../services/api/client';
import type { Course } from '../../services/medicines/medicine-types';
import { getReminderStatus, phonesSignedIn, remindersOnThisPhone, ringingPhoneName, turnOnReminders } from '../../services/reminders';
import type { ReminderStatus } from '../../services/reminders';
import { reminderEngine } from '../../services/reminders/engine';
import { canSetRemindersOnThisPhone, setPhoneOffByChoice, setRemindersOnThisPhone } from '../../services/reminders/device';
import { listedCourses, remindersBody, type ListedCourse } from './notificationsModel';

/** Notification permission now. Re-read when the app comes back to the front (the person may have changed it in Settings). */
export function useReminderStatus(): { status: ReminderStatus | null; refresh: () => Promise<void> } {
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    const next = await getReminderStatus();
    if (alive.current) setStatus(next);
  }, []);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      alive.current = false;
      sub?.remove?.();
    };
  }, [refresh]);
  return { status, refresh };
}

/** How many phones are signed in (D7), from this phone's reminders read. null when unknown. */
export function usePhoneCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    void phonesSignedIn().then((n) => {
      if (alive) setCount(n);
    });
    return () => {
      alive = false;
    };
  }, []);
  return count;
}

/** Reminders on this phone (D7): the server's value, and the phone that rings when this one is off. */
export function useThisPhoneReminders(): {
  on: boolean | null;
  ringing: string | null;
  canChange: boolean;
  failed: boolean;
  change: (on: boolean) => Promise<boolean>;
  reload: () => Promise<void>;
} {
  const [on, setOn] = useState<boolean | null>(null);
  const [ringing, setRinging] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    const [value, name] = await Promise.all([remindersOnThisPhone(), ringingPhoneName()]);
    if (!alive.current) return;
    setOn(value);
    setRinging(name);
  }, []);
  useEffect(() => {
    alive.current = true;
    void reload();
    return () => {
      alive.current = false;
    };
  }, [reload]);
  const change = useCallback(
    async (next: boolean) => {
      setFailed(false);
      try {
        await setRemindersOnThisPhone(next);
        await setPhoneOffByChoice(!next);
        if (next) void turnOnReminders();
        if (alive.current) setOn(next);
        void reminderEngine.refresh();
        void reload();
        return true;
      } catch {
        if (alive.current) setFailed(true);
        return false;
      }
    },
    [reload],
  );
  return { on, ringing, canChange: canSetRemindersOnThisPhone(), failed, change, reload };
}

export type CoursesLoad = 'loading' | 'ready' | 'failed';
type ListApi = Pick<MedicinesApi, 'listCourses' | 'setReminders'>;

export type ToggleResult = 'ok' | 'declined' | 'conflict' | 'failed';

/**
 * Turns one medicine's reminders on or off with PATCH /courses/:id/reminders: in place, no new schedule version, times
 * and per-time amounts untouched. The first turn-on asks the system for notification permission (D5). A refusal keeps
 * the person's choice and is reported as 'declined'. A when-needed medicine is never turned on (it has no reminders).
 */
export async function setCourseReminders(api: Pick<MedicinesApi, 'setReminders'>, course: ListedCourse, on: boolean): Promise<{ result: ToggleResult; schedule?: Course['schedule'] }> {
  const body = remindersBody(on, course.schedule, course.whenNeeded);
  if (!course.schedule || !body) return { result: 'failed' };
  try {
    // First turn-on: this phone takes the "rings here" role if free (D7), then the system prompt (D5). Claim and
    // prompt come first so the engine's top-up after the write already sees this phone as on. A refusal keeps
    // the person's choice.
    const permission = on ? await turnOnReminders() : 'granted';
    const saved = await api.setReminders(course.id, body);
    return { result: on && permission === 'denied' ? 'declined' : 'ok', schedule: saved.schedule };
  } catch (e) {
    if (e instanceof ApiError && e.statusCode === 409) return { result: 'conflict' };
    return { result: 'failed' };
  }
}

/** The active, scheduled medicines (PR-05 Screen B), kept in step with each switch. */
export function useScheduledCourses(api: ListApi = medicinesApi): {
  load: CoursesLoad;
  courses: ListedCourse[] | null;
  reload: () => Promise<void>;
  set: (course: ListedCourse, on: boolean) => Promise<ToggleResult>;
  busyId: string | null;
} {
  const [load, setLoad] = useState<CoursesLoad>('loading');
  const [courses, setCourses] = useState<ListedCourse[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    try {
      const list = await api.listCourses('scheduled', 'all');
      if (!alive.current) return;
      setCourses(listedCourses(list.courses));
      setLoad('ready');
    } catch {
      if (!alive.current) return;
      setLoad((prev) => (prev === 'ready' ? 'ready' : 'failed'));
    }
  }, [api]);
  useEffect(() => {
    alive.current = true;
    void reload();
    return () => {
      alive.current = false;
    };
  }, [reload]);
  const set = useCallback(
    async (course: ListedCourse, on: boolean): Promise<ToggleResult> => {
      setBusyId(course.id);
      const { result, schedule } = await setCourseReminders(api, course, on);
      if (alive.current) {
        setBusyId(null);
        if (result === 'ok' || result === 'declined') {
          setCourses((prev) => prev?.map((c) => (c.id === course.id ? { ...c, schedule: schedule ?? (c.schedule ? { ...c.schedule, remindersOn: on } : c.schedule) } : c)) ?? prev);
        } else if (result === 'conflict') {
          void reload();
        }
      }
      return result;
    },
    [api, reload],
  );
  return { load, courses, reload, set, busyId };
}
