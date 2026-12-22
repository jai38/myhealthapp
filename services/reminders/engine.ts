// Phase 8 T2 (D1, D3, D8): the reminder engine. It reads the person's courses (GET /courses), works out the
// slots (slots.ts) and makes the phone's scheduled notifications match, idempotently. It writes nothing to
// the server: no intake, no course, nothing. A reminder is a prompt; only the person's own action on a dose
// ever records one (rules 14 and 15). Medicine names never leave the phone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { authService } from '../auth/auth-service';
import { api as appApi } from '../api/client';
import { createMedicinesApi, medicinesApi } from '../medicines/medicines-service';
import { getActingProfile } from '../profile/acting-profile';
import { profileNamedBy, switchForTap } from '../profile/tap-profile';
import { notificationsApi } from '../notifications/notifications-client';
import type { Course } from '../medicines/medicine-types';
import { onCoursesChanged } from './changes';
import { registerPushToken, remindersOnThisPhone, removePushToken, setPhoneOffByChoice } from './device';
import {
  ACTION_SNOOZE,
  CATEGORY_MEDICINE,
  CHANNEL_MEDICINE,
  cancelEverything,
  configureForegroundHandler,
  ensureSetup,
  getNotifications,
} from './native';
import { resetTodayCardDismissal } from './dismissal';
import { canNotify, onPermissionGranted } from './permission';
import { recordedDoses } from './recorded';
import { loadShowMedicineNames, resetShowMedicineNames, showMedicineNames, subscribeShowNames } from './settings';
import { instantOf, planSlots, remindsAt, SLOT_PREFIX, type ReminderCourse, type ReminderSlot } from './slots';

export const SNOOZE_PREFIX = 'ayo-snz-';
export const SNOOZE_SECONDS = 15 * 60;
export const TYPE_DOSE = 'medicine_reminder';
export const TYPE_KEEP_GOING = 'keep_going';

export interface EngineDeps {
  loadCourses: () => Promise<ReminderCourse[]>;
  now: () => number;
  displayZone: () => string;
  showNames: () => boolean;
  remindersOnThisPhone: () => Promise<boolean>;
  canNotify: () => Promise<boolean>;
  /** Who is signed in, to drop what was scheduled for someone else (T3-13). */
  userId: () => string | null;
  /** Doses that already have an entry: from today's answer and from this phone (T3-12, T5-12). */
  loadRecorded: (courses: ReadonlyArray<ReminderCourse>) => Promise<{ courseId: string; at: number }[]>;
}

/** Whose reminders are on the phone. Not wiped with the session: it is needed after the session has expired. */
export const OWNER_KEY = '@ayoreni/reminders-owner';

export async function loadRecordedDoses(courses: ReadonlyArray<ReminderCourse>): Promise<{ courseId: string; at: number }[]> {
  const out: { courseId: string; at: number }[] = [];
  for (const d of await recordedDoses()) {
    const zone = courses.find((c) => c.id === d.courseId)?.schedule?.timeZone;
    if (!zone) continue;
    const [h, m] = d.time.split(':').map(Number) as [number, number];
    const at = h === 24 ? instantOf(d.date, 23, 60, zone) : instantOf(d.date, h, m, zone);
    if (at !== null) out.push({ courseId: d.courseId, at });
  }
  try {
    // Doses recorded elsewhere (another phone, a manager). Offline, what this phone knows stands.
    const own = getActingProfile()?.ownProfileId;
    const today = await (own ? createMedicinesApi(appApi.forProfile(own)) : medicinesApi).getToday(deviceZone());
    const doses = [...today.groups.flatMap((g) => g.doses), ...today.compact.flatMap((c) => c.doses)];
    for (const d of doses) if (d.entry) out.push({ courseId: d.courseId, at: Date.parse(d.scheduledAt) });
  } catch {
    // Nothing more to go on.
  }
  return out;
}

export interface RefreshResult {
  /** 'skipped' when nothing could be done (no notifications, signed out, offline). Existing ones are left alone. */
  outcome: 'scheduled' | 'cancelled' | 'skipped';
  scheduled: number;
}

function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Phase 12: this phone rings only for its OWNER's own medicines. The request names the person's own profile
 * whatever profile is current, so switching to Mom's never schedules her doses here. What a manager needs to know
 * about Mom's doses comes from the server's follow-up push, not from a local schedule.
 */
export async function loadActiveCourses(): Promise<ReminderCourse[]> {
  const own = getActingProfile()?.ownProfileId;
  const list = await (own ? createMedicinesApi(appApi.forProfile(own)) : medicinesApi).listCourses('scheduled', 'all');
  return list.courses as Course[];
}

const defaultDeps: EngineDeps = {
  loadCourses: loadActiveCourses,
  now: () => Date.now(),
  displayZone: deviceZone,
  showNames: showMedicineNames,
  remindersOnThisPhone,
  canNotify,
  userId: () => authService.getSession()?.userId ?? null,
  loadRecorded: loadRecordedDoses,
};

type ScheduledRequest = { identifier: string; content?: { data?: { courseIds?: unknown; doseAt?: unknown } | null } };

export function createReminderEngine(overrides: Partial<EngineDeps> = {}) {
  const deps: EngineDeps = { ...defaultDeps, ...overrides };
  let running: Promise<RefreshResult> | null = null;
  let again = false;
  let setAgain = false;

  async function scheduled(): Promise<ScheduledRequest[]> {
    const N = getNotifications();
    if (!N || typeof N.getAllScheduledNotificationsAsync !== 'function') return [];
    return (await N.getAllScheduledNotificationsAsync()) as ScheduledRequest[];
  }

  async function cancel(ids: string[]): Promise<void> {
    const N = getNotifications();
    if (!N) return;
    for (const id of ids) await N.cancelScheduledNotificationAsync(id).catch(() => {});
  }

  async function schedule(slot: ReminderSlot): Promise<boolean> {
    const N = getNotifications();
    if (!N) return false;
    const dose = slot.type === 'dose';
    const types = N.SchedulableTriggerInputTypes ?? { DATE: 'date' };
    try {
      await N.scheduleNotificationAsync({
        identifier: slot.id,
        content: {
          title: slot.title,
          ...(slot.body ? { body: slot.body } : {}),
          sound: 'default',
          // Ids only in the payload (rule 8).
          data: { type: dose ? TYPE_DOSE : TYPE_KEEP_GOING, courseIds: slot.courseIds },
          ...(dose ? { categoryIdentifier: CATEGORY_MEDICINE } : {}),
          // D4: medicine reminders are Time Sensitive on iPhone. Never critical.
          interruptionLevel: dose ? 'timeSensitive' : 'active',
        },
        trigger: { type: types.DATE ?? 'date', date: new Date(slot.at), channelId: CHANNEL_MEDICINE },
      });
      return true;
    } catch {
      return false;
    }
  }

  async function run(): Promise<RefreshResult> {
    const N = getNotifications();
    if (!N || !authService.isAuthenticated()) return { outcome: 'skipped', scheduled: 0 };
    configureForegroundHandler();
    await ensureSetup();

    // Another person signed in after a session expired (which keeps reminders): the last person's go first (T3-13).
    const user = deps.userId();
    if (user) {
      const owner = await AsyncStorage.getItem(OWNER_KEY).catch(() => null);
      if (owner && owner !== user) {
        const stale = (await scheduled()).map((n) => n.identifier);
        await cancel(stale.filter((id) => id.startsWith(SLOT_PREFIX) || id.startsWith(SNOOZE_PREFIX)));
        await N.dismissAllNotificationsAsync?.().catch(() => {});
        // The last person's "Not now" on the reminders card is not this person's (T3-33).
        void resetTodayCardDismissal();
      }
      if (owner !== user) await AsyncStorage.setItem(OWNER_KEY, user).catch(() => {});
    }

    // Not allowed to notify: nothing can ring, and we never ask here. Leave what exists as it is.
    if (!(await deps.canNotify())) return { outcome: 'skipped', scheduled: 0 };

    const existing = await scheduled();
    const ours = existing.filter((n) => n.identifier.startsWith(SLOT_PREFIX));
    const snoozes = existing.filter((n) => n.identifier.startsWith(SNOOZE_PREFIX));

    // D7: this phone does not ring. Take our reminders and snoozes off it.
    if (!(await deps.remindersOnThisPhone())) {
      await cancel([...ours, ...snoozes].map((n) => n.identifier));
      return { outcome: 'cancelled', scheduled: 0 };
    }

    let courses: ReminderCourse[];
    try {
      courses = await deps.loadCourses();
    } catch {
      return { outcome: 'skipped', scheduled: 0 }; // offline: what is scheduled keeps ringing
    }

    const done = new Set((await deps.loadRecorded(courses).catch(() => [])).map((d) => `${d.courseId}|${d.at}`));
    const plan = planSlots(courses, { now: deps.now(), showNames: deps.showNames(), displayZone: deps.displayZone(), recorded: done });
    const want = new Map(plan.slots.map((s) => [s.id, s]));
    const have = new Set(ours.map((n) => n.identifier));

    await cancel(ours.filter((n) => !want.has(n.identifier)).map((n) => n.identifier));
    // A snooze for a medicine whose reminders are now off, paused or stopped must not ring.
    const live = new Set(courses.filter(remindsAt).map((c) => c.id));
    await cancel(
      snoozes
        .filter((n) => {
          const ids = n.content?.data?.courseIds;
          const doseAt = n.content?.data?.doseAt;
          if (!Array.isArray(ids)) return false;
          // Every medicine of the snoozed reminder was recorded for that time: it must not ring again (T3-12).
          if (typeof doseAt === 'number' && ids.length > 0 && ids.every((id) => done.has(`${String(id)}|${doseAt}`))) return true;
          return !ids.some((id) => live.has(String(id)));
        })
        .map((n) => n.identifier),
    );
    let failed = 0;
    // After a restart of the app or a visit to "Alarms & reminders", what is already scheduled is set again (same id, so
    // it replaces itself): an alarm set while exact alarms were not allowed stays inexact otherwise.
    const resetAll = setAgain;
    setAgain = false;
    for (const slot of plan.slots) {
      if (have.has(slot.id) && !resetAll) continue;
      if (!(await schedule(slot))) failed++;
    }
    return { outcome: 'scheduled', scheduled: plan.slots.length - failed };
  }

  /**
   * Makes the scheduled notifications match the person's courses. Calls made while one is running are
   * folded into one more run, so a burst of saves does one extra pass, not many.
   */
  function refresh(): Promise<RefreshResult> {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        let result = await run().catch((): RefreshResult => ({ outcome: 'skipped', scheduled: 0 }));
        while (again) {
          again = false;
          result = await run().catch((): RefreshResult => ({ outcome: 'skipped', scheduled: 0 }));
        }
        return result;
      } finally {
        running = null;
        again = false;
      }
    })();
    return running;
  }

  const cancelAll = cancelEverything;

  /** The next top-up sets every reminder again. */
  function rearm(): void {
    setAgain = true;
  }

  return { refresh, cancelAll, rearm };
}

export const reminderEngine = createReminderEngine();

// ---- Snooze and tap (D3) ---------------------------------------------------------------------------

interface ResponseLike {
  actionIdentifier?: string;
  notification?: { date?: number; request?: { identifier?: string; content?: { title?: string; body?: string; data?: unknown } } };
}

const handled = new Set<string>();

/** Where a tap on a server push (Phase 8 AT-NB-14) goes. `phones` is Signed-in phones; `centre` is the Notifications centre. */
export interface ServerPushPlaces {
  phones?: () => void;
  centre?: () => void;
  /** POST /notifications/:id/read. Best effort. Defaults to the app's own client. */
  markRead?: (notificationId: string) => Promise<unknown>;
  /**
   * Phase 12: makes `profileId` the current profile before the tap opens its place. Resolves false when that
   * profile is not open to this person any more (nothing is then opened). Without it, no switch is made.
   */
  switchProfile?: (profileId: string) => Promise<boolean>;
}


/**
 * Reacts to the person's own action on a reminder. Snooze schedules the same notification once, 15 minutes
 * from now. Anything else (a tap) opens Today. Nothing here reads or writes a dose, a course or the server.
 */
export async function handleReminderResponse(res: ResponseLike, openToday: () => void, openRecord?: (recordId: string) => void, places: ServerPushPlaces = {}): Promise<void> {
  const key = `${res.notification?.request?.identifier ?? ''}|${res.notification?.date ?? ''}|${res.actionIdentifier ?? ''}`;
  if (handled.has(key)) return;
  handled.add(key);
  if (handled.size > 50) handled.delete(handled.values().next().value as string);

  const content = res.notification?.request?.content;
  const data = (content?.data ?? null) as { type?: string; courseIds?: unknown; recordId?: unknown; notificationId?: unknown } | null;
  // A tap (not Snooze, not a dismiss) on something of ours first moves to the profile it is about.
  const isTap = res.actionIdentifier !== ACTION_SNOOZE && !(res.actionIdentifier && res.actionIdentifier.endsWith('.DISMISS'));
  const ours =
    !!data &&
    (data.type === 'record_reminder' ||
      data.type === TYPE_DOSE ||
      data.type === TYPE_KEEP_GOING ||
      typeof data.notificationId === 'string' ||
      profileNamedBy(data) !== null);
  if (ours && isTap && !(await switchForTap(data, places.switchProfile))) return;
  // D13: a record-checking reminder opens that record (the app lock comes first, as for any open). It changes nothing.
  if (data?.type === 'record_reminder') {
    if (res.actionIdentifier && res.actionIdentifier.endsWith('.DISMISS')) return;
    if (typeof data.recordId === 'string' && openRecord) openRecord(data.recordId);
    else openToday();
    return;
  }
  // AT-NB-14: a server push (the new-phone alert) that carries its bell item's id marks that item read, then opens its
  // place. Best effort: a failure or a 404 changes nothing. Without `notificationId` nothing extra happens. No intake.
  if (data && data.type !== TYPE_DOSE && data.type !== TYPE_KEEP_GOING && typeof data.notificationId === 'string' && data.notificationId !== '') {
    if (res.actionIdentifier && res.actionIdentifier.endsWith('.DISMISS')) return;
    const markRead = places.markRead ?? ((id: string) => notificationsApi.markRead(id));
    try {
      void Promise.resolve(markRead(data.notificationId)).catch(() => {});
    } catch {
      // A read that could not be sent is not retried.
    }
    (data.type === 'new_phone' ? places.phones : places.centre)?.();
    return;
  }
  // Phase 12: a follow-up push about someone else's dose carries `{ type, patientProfileId }` only. After the switch it
  // opens the Notification centre, where the item names the person. Nothing is recorded by it (rules 14, 15).
  if (data && profileNamedBy(data) !== null && data.type !== TYPE_DOSE && data.type !== TYPE_KEEP_GOING) {
    if (isTap) places.centre?.();
    return;
  }
  if (!data || (data.type !== TYPE_DOSE && data.type !== TYPE_KEEP_GOING)) return; // not one of ours

  if (res.actionIdentifier === ACTION_SNOOZE) {
    if (data.type !== TYPE_DOSE) return;
    const N = getNotifications();
    if (!N) return;
    const types = N.SchedulableTriggerInputTypes ?? { TIME_INTERVAL: 'timeInterval' };
    // The minute of the dose the reminder was for, from its id, or the one an earlier snooze carried.
    const slot = new RegExp(`^${SLOT_PREFIX}dose-(\\d+)-`).exec(res.notification?.request?.identifier ?? '');
    const doseAt = slot ? Number(slot[1]) * 60_000 : (data as { doseAt?: unknown }).doseAt;
    try {
      await N.scheduleNotificationAsync({
        identifier: `${SNOOZE_PREFIX}${Date.now().toString(36)}`,
        content: {
          title: content?.title ?? '',
          ...(content?.body ? { body: content.body } : {}),
          sound: 'default',
          data: { type: TYPE_DOSE, courseIds: Array.isArray(data.courseIds) ? data.courseIds : [], ...(typeof doseAt === 'number' ? { doseAt } : {}) },
          categoryIdentifier: CATEGORY_MEDICINE,
          interruptionLevel: 'timeSensitive',
        },
        trigger: { type: types.TIME_INTERVAL ?? 'timeInterval', seconds: SNOOZE_SECONDS, repeats: false, channelId: CHANNEL_MEDICINE },
      });
    } catch {
      // A snooze that could not be set is not retried by itself.
    }
    return;
  }

  // A dismiss is not an action of ours; a tap opens Today.
  if (res.actionIdentifier && res.actionIdentifier.endsWith('.DISMISS')) return;
  openToday();
}

/** Listens for taps and the Snooze action, including the one that launched the app. Returns the unsubscribe. */
export function registerReminderResponses(openToday: () => void, openRecord?: (recordId: string) => void, places?: ServerPushPlaces): () => void {
  const N = getNotifications();
  if (!N) return () => {};
  if (typeof N.getLastNotificationResponseAsync === 'function') {
    N.getLastNotificationResponseAsync()
      .then((r: ResponseLike | null) => {
        if (r) void handleReminderResponse(r, openToday, openRecord, places);
      })
      .catch(() => {});
  }
  if (typeof N.addNotificationResponseReceivedListener !== 'function') return () => {};
  const sub = N.addNotificationResponseReceivedListener((r: ResponseLike) => void handleReminderResponse(r, openToday, openRecord, places));
  return () => sub?.remove?.();
}

// ---- Wiring (D1, D8) -------------------------------------------------------------------------------

/**
 * Starts the engine for the life of the app: tops up now, when the app returns to the foreground, after a
 * course or schedule change and when the names setting changes; cancels everything when the person leaves.
 * Call once from the root layout. Returns a function that stops it.
 */
export function startReminders(engine = reminderEngine): () => void {
  const topUp = () => void engine.refresh();
  let userId: string | null = authService.getSession()?.userId ?? null;

  onPermissionGranted(() => {
    topUp();
    void registerPushToken();
  });
  engine.rearm?.();
  void loadShowMedicineNames().then(topUp);

  const offChanges = onCoursesChanged(topUp);
  const offNames = subscribeShowNames(topUp);
  const appState = AppState.addEventListener('change', (s) => {
    if (s === 'active') topUp();
  });

  // As session-cache.ts does: follow the signed-in person, whether or not any screen is open.
  const offAuth = authService.subscribe((session) => {
    const next = session?.userId ?? null;
    const reason = authService.getEndReason();
    const left = userId !== null && next === null && (reason !== 'expired' || authService.wasAccountInactive());
    const switched = userId !== null && next !== null && next !== userId;
    userId = next;
    if (left || switched) {
      // D8: signed out, deactivated, deleted or another person. An expired session keeps its reminders:
      // a missed dose is the worse harm (the person signs in again and it carries on). That includes a
      // refresh the server refused (refresh token expired, this device revoked). Only an explicit sign-out
      // (logout) or the server saying the account is inactive (401 ACCOUNT_INACTIVE, Phase 10 D5/D12)
      // cancels them; the wipe in auth-service.ts follows the same rule.
      // Sign-out removes the token itself while it still has a session (T3-30); only a direct switch needs it here.
      if (switched) void removePushToken();
      void resetShowMedicineNames();
      void resetTodayCardDismissal();
      void setPhoneOffByChoice(false);
      void engine.cancelAll();
    }
    if (next !== null) {
      topUp();
      void registerPushToken();
    }
  });

  if (userId !== null) void registerPushToken();

  return () => {
    offChanges();
    offNames();
    offAuth();
    appState?.remove?.();
    onPermissionGranted(null);
  };
}

/** Used by tests only: forget handled responses. */
export function resetHandledResponsesForTesting(): void {
  handled.clear();
}

