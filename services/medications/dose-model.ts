// Pure dose model for the old on-phone medication store (reminder scheduling and the Records date
// strip). Today no longer uses it: Today reads dose status from the server (features/today/todayModel.ts).
// No React, no clock reads: `nowMs` is always a parameter.
//
// Clinical rules (CLAUDE.md 10-15):
// - A dose is Taken only when the user recorded it. An unrecorded past dose is
//   `notConfirmed`: never Taken, never Missed.
// - A notification being delivered, dismissed or snoozed changes nothing here.
import { doseStatusDisplay, type DoseDisplayState, type StatusDisplay } from '../../design/status';
import type { StringKey } from '../../design/strings';
import type { DoseLog, MedicationRecord } from './medication-service';

/**
 * Minutes after the scheduled time during which an unrecorded dose is still "Due now"
 * (ST-01 status vocabulary, locked 24 November 2026). The window also ends early at the
 * same medicine's next scheduled dose, if that comes sooner.
 */
export const DUE_WINDOW_MINUTES = 120;
const MINUTE_MS = 60_000;

export interface TodayDose {
  dose: DoseLog;
  state: DoseDisplayState;
  scheduledMs: number;
}

export type TodayScreenState = 'loading' | 'newUser' | 'nothingDue' | 'due' | 'allDone' | 'error';

type MedLookup = (medicationId: string) => MedicationRecord | undefined | null;

function parseMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function isActiveMedication(med: MedicationRecord | undefined | null): boolean {
  return !med || med.status === 'ACTIVE';
}

/**
 * When the same medicine's next scheduled dose after `dose` starts, from `doses`, or null.
 * It caps the Due now window (ST-01): a dose stops being due when the next one starts.
 */
export function nextSameMedicineMs(
  dose: Pick<DoseLog, 'id' | 'medicationId' | 'scheduledTime'>,
  doses: readonly Pick<DoseLog, 'id' | 'medicationId' | 'scheduledTime'>[],
): number | null {
  const ms = parseMs(dose.scheduledTime);
  if (ms === null) return null;
  let next: number | null = null;
  for (const d of doses) {
    if (d.id === dose.id || d.medicationId !== dose.medicationId) continue;
    const t = parseMs(d.scheduledTime);
    if (t !== null && t > ms && (next === null || t < next)) next = t;
  }
  return next;
}

/**
 * Display state for one dose (ST-01 status vocabulary).
 * - TAKEN: `takenAt` is the user's recorded `actionTime`. If the server sent no
 *   `actionTime`, fall back to the record's own `updatedAt` (when the user's action
 *   was saved). It is never derived from the scheduled time while a record time exists.
 * - A user-recorded MISSED is `missedByUser`.
 * - PENDING: upcoming, then dueNow from the scheduled time for DUE_WINDOW_MINUTES, or
 *   until `nextScheduledMs` (the same medicine's next dose) if that is sooner, then
 *   `notConfirmed`.
 * - SNOOZED has no word of its own: it follows the same time-based rule as PENDING, and
 *   while Due now carries `remindAt` (`updatedAt + snoozeMinutes`) for the line
 *   "Reminder again at …". A snooze never makes a dose Taken.
 * - PENDING/SNOOZED doses of a medicine that is not ACTIVE are `pausedOrStopped`
 *   (pass `med`; omit it to treat the medicine as active).
 */
export function doseDisplayStateFor(
  dose: DoseLog,
  nowMs: number,
  med?: MedicationRecord | null,
  nextScheduledMs?: number | null,
): DoseDisplayState {
  const status: string = dose.status;
  const scheduledMs = parseMs(dose.scheduledTime) ?? 0;
  const scheduledAt = new Date(scheduledMs);

  if (status === 'TAKEN') {
    // No recorded time at all: takenAt is an invalid Date, never the scheduled time.
    // Use doseStatusDisplayFor so the label says "time unknown" instead of a time.
    const takenMs = parseMs(dose.actionTime) ?? parseMs(dose.updatedAt);
    return { kind: 'taken', takenAt: new Date(takenMs ?? Number.NaN) };
  }
  if (status === 'SKIPPED') return { kind: 'skipped' };
  if (status === 'MISSED') return { kind: 'missedByUser' };

  if (!isActiveMedication(med)) return { kind: 'pausedOrStopped' };

  const windowEnd =
    nextScheduledMs != null && nextScheduledMs > scheduledMs
      ? Math.min(scheduledMs + DUE_WINDOW_MINUTES * MINUTE_MS, nextScheduledMs)
      : scheduledMs + DUE_WINDOW_MINUTES * MINUTE_MS;

  // PENDING, SNOOZED (and anything unrecognised): never Taken, never Missed.
  if (nowMs < scheduledMs) return { kind: 'upcoming', scheduledAt };
  if (nowMs < windowEnd) {
    if (status === 'SNOOZED') {
      const remindMs = (parseMs(dose.updatedAt) ?? scheduledMs) + (dose.snoozeMinutes ?? 0) * MINUTE_MS;
      if (remindMs > nowMs) return { kind: 'dueNow', remindAt: new Date(remindMs) };
    }
    return { kind: 'dueNow' };
  }
  return { kind: 'notConfirmed', scheduledAt };
}

/** True when the dose has a valid scheduled time. */
export function hasScheduledTime(dose: Pick<DoseLog, 'scheduledTime'>): boolean {
  return parseMs(dose.scheduledTime) !== null;
}

/** True when a Taken dose has a recorded time (actionTime, else updatedAt). */
export function hasTakenTime(dose: Pick<DoseLog, 'actionTime' | 'updatedAt'>): boolean {
  return parseMs(dose.actionTime) !== null || parseMs(dose.updatedAt) !== null;
}

/**
 * Status pill content for a dose and its state. Same as doseStatusDisplay, except a
 * dose with no valid scheduled time shows "Time unknown" (not a 1970 time), and a Taken
 * dose with no recorded time shows "Taken, time unknown" (rule 13: never guess a time).
 */
export function doseStatusDisplayFor(
  dose: DoseLog,
  state: DoseDisplayState,
  formatTime: (d: Date) => string,
): StatusDisplay | null {
  if (state.kind === 'taken' && !hasTakenTime(dose)) {
    return { labelKey: 'status.takenTimeUnknown', tone: 'success', variant: 'soft', icon: 'checkmark-circle' };
  }
  if ((state.kind === 'notConfirmed' || state.kind === 'upcoming') && !hasScheduledTime(dose)) {
    return { labelKey: 'status.timeUnknown', tone: 'neutral', variant: 'soft', icon: 'help-circle-outline' };
  }
  return doseStatusDisplay(state, formatTime);
}

/**
 * Doses with their display state, sorted by time. Paused/stopped medicines are excluded.
 * Each dose's Due now window is capped by the same medicine's next dose in `doses`.
 */
export function toTodayDoses(doses: DoseLog[], nowMs: number, medFor?: MedLookup): TodayDose[] {
  return doses
    .map((dose) => ({
      dose,
      state: doseDisplayStateFor(
        dose,
        nowMs,
        medFor ? medFor(dose.medicationId) : undefined,
        nextSameMedicineMs(dose, doses),
      ),
      scheduledMs: parseMs(dose.scheduledTime) ?? 0,
    }))
    .filter((d) => d.state.kind !== 'pausedOrStopped')
    .sort((a, b) => a.scheduledMs - b.scheduledMs);
}

function remindMsOf(d: TodayDose): number {
  return d.state.kind === 'snoozed' ? d.state.remindAt.getTime() : d.scheduledMs;
}

function earliestOfKind(
  items: TodayDose[],
  kind: DoseDisplayState['kind'],
  by: (d: TodayDose) => number,
): TodayDose | null {
  return items
    .filter((d) => d.state.kind === kind)
    .reduce<TodayDose | null>((best, d) => (best === null || by(d) < by(best) ? d : best), null);
}

function pickNextTodayDose(items: TodayDose[]): TodayDose | null {
  return (
    earliestOfKind(items, 'dueNow', (d) => d.scheduledMs) ??
    earliestOfKind(items, 'snoozed', remindMsOf) ??
    earliestOfKind(items, 'upcoming', (d) => d.scheduledMs)
  );
}

/**
 * THE next-dose rule, for Today and Medicines: earliest dueNow; else the snoozed dose
 * with the earliest reminder time; else the earliest upcoming; else null.
 * `notConfirmed` doses are never the next dose.
 */
export function pickNextDose(doses: DoseLog[], nowMs: number, medFor?: MedLookup): DoseLog | null {
  return pickNextTodayDose(toTodayDoses(doses, nowMs, medFor))?.dose ?? null;
}

export interface GroupedTodayDoses {
  next: TodayDose | null;
  dueNow: TodayDose[];
  /** Unrecorded doses past their window ("earlier today"), so the patient can record them. */
  earlierNotConfirmed: TodayDose[];
  /** Upcoming and snoozed doses other than `next`. */
  later: TodayDose[];
  /** Recorded: taken, skipped, missedByUser. */
  done: TodayDose[];
}

const RECORDED_KINDS: ReadonlyArray<DoseDisplayState['kind']> = ['taken', 'skipped', 'missedByUser'];

export function groupTodayDoses(doses: DoseLog[], nowMs: number, medFor?: MedLookup): GroupedTodayDoses {
  const items = toTodayDoses(doses, nowMs, medFor);
  const next = pickNextTodayDose(items);
  return {
    next,
    dueNow: items.filter((d) => d.state.kind === 'dueNow'),
    earlierNotConfirmed: items.filter((d) => d.state.kind === 'notConfirmed'),
    later: items.filter(
      (d) =>
        (d.state.kind === 'upcoming' || d.state.kind === 'snoozed') &&
        !(next !== null && d.dose.id === next.dose.id),
    ),
    done: items.filter((d) => RECORDED_KINDS.includes(d.state.kind)),
  };
}

/**
 * Screen state per the brief's T1 row. Offline is orthogonal (see useToday).
 * allDone: every scheduled dose today is recorded and none is pending. A not-confirmed
 * dose is unrecorded, so it keeps the screen in `due`.
 */
export function todayScreenState(input: {
  initialized: boolean;
  loadFailed: boolean;
  medications: MedicationRecord[];
  doses: DoseLog[];
  nowMs: number;
  /**
   * False while the first server load is still running. With nothing cached, Today then shows
   * loading, not "Add your first medicine". Omitted means settled.
   */
  loadSettled?: boolean;
}): TodayScreenState {
  const { initialized, loadFailed, medications, doses, nowMs, loadSettled = true } = input;
  const nothingCached = medications.length === 0 && doses.length === 0;
  if (nothingCached) {
    if (loadFailed) return 'error';
    if (!initialized || !loadSettled) return 'loading';
  }
  if (medications.length === 0) return 'newUser';
  const items = toTodayDoses(doses, nowMs, (id) => medications.find((m) => m.id === id));
  if (items.length === 0) return 'nothingDue';
  return items.every((d) => RECORDED_KINDS.includes(d.state.kind)) ? 'allDone' : 'due';
}

export type GreetingKey = 'today.greeting.morning' | 'today.greeting.afternoon' | 'today.greeting.evening';

/** Morning 5-11, afternoon 12-16, evening otherwise. */
export function greetingKey(hour: number): GreetingKey {
  if (hour >= 5 && hour <= 11) return 'today.greeting.morning';
  if (hour >= 12 && hour <= 16) return 'today.greeting.afternoon';
  return 'today.greeting.evening';
}

export function firstNameOf(fullName: string | null | undefined): string | null {
  const first = (fullName ?? '').trim().split(/\s+/)[0];
  return first ? first : null;
}

/** Greeting string key and params. Without a name, the `...NoName` variant is returned. */
export function greetingFor(
  hour: number,
  fullName: string | null | undefined,
): { key: StringKey; params?: { name: string } } {
  const base = greetingKey(hour);
  const name = firstNameOf(fullName);
  return name ? { key: base, params: { name } } : { key: `${base}NoName` as StringKey };
}
