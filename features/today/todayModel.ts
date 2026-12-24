// S06 Today and S07: the pure model over GET /today. No React, no clock reads (`nowMs` is always a
// parameter). Dose status is worked out on the server (D2); nothing here derives one from a clock.
//
// Clinical rules (CLAUDE.md 10-15):
// - A dose is Taken only through an intake entry the person made with an explicit tap (rule 14).
//   Nothing in this file builds a "taken" body except the two explicit actions below.
// - An unrecorded past dose is Not confirmed: never Taken, never presumed Missed (rule 15).
// - Paused, stopped, completed, inactive and when-needed courses never reach Today (the server
//   leaves them out); a status this app does not know is never offered Taken or Skip.
// - "Other time" is never later than now.
import type { DoseDisplayState } from '../../design/status';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { Dose, IntakeBody, IntakeEntry, IntakePatch, SkipReason, Today, TodayCompact } from '../../services/medicines/medicine-types';
import { clock, hhmmInZone, shownDoseTime } from '../medicines/medicineFormat';
import type { QueuedDose } from '../../services/offline/dose-queue';

export type DayPart = 'night' | 'morning' | 'afternoon' | 'evening';

export const DAY_PART_TITLE: Record<DayPart, StringKey> = {
  night: 'today.night',
  morning: 'today.morning',
  afternoon: 'today.afternoon',
  evening: 'today.evening',
};

/** Rows a group shows before "Show all" (S06: 4 to 5). */
export const ROWS_BEFORE_SHOW_ALL = 5;

/** A stable id for one dose: the server names a dose by course, date and time. */
export function doseKey(d: Pick<Dose, 'courseId' | 'scheduledDate' | 'scheduledTime'>): string {
  return `${d.courseId}-${d.scheduledDate}-${d.scheduledTime.replace(':', '')}`;
}

/** The display state of a dose, from the server's status. Never inferred from the clock. */
export function doseState(d: Dose): DoseDisplayState {
  switch (d.status) {
    case 'UPCOMING':
      return { kind: 'upcoming', scheduledAt: new Date(d.scheduledAt) };
    case 'DUE_NOW':
      return { kind: 'dueNow' };
    case 'TAKEN': {
      const at = d.entry?.actualAt ? new Date(d.entry.actualAt) : null;
      return { kind: 'taken', takenAt: at && !Number.isNaN(at.getTime()) ? at : null };
    }
    case 'SKIPPED':
      return { kind: 'skipped' };
    case 'MISSED':
      return { kind: 'missedByUser' };
    case 'NOT_CONFIRMED':
      return { kind: 'notConfirmed', scheduledAt: new Date(d.scheduledAt) };
  }
}

/** Formats an instant as the clock in the zone Today was asked for ("8:05 AM"). */
export function clockIn(timeZone: string): (d: Date) => string {
  return (d) => clock(hhmmInZone(d.getTime(), timeZone));
}

/** Every dose on Today once: the groups, then the compact rows' lists. */
export function allDoses(today: Today): Dose[] {
  return [...today.groups.flatMap((g) => g.doses), ...today.compact.flatMap((c) => c.doses)];
}

/** The one dose that gets Mark as Taken under its row: the earliest Due now dose in the groups. */
export function markTakenDose(today: Today): Dose | null {
  let best: Dose | null = null;
  for (const g of today.groups) {
    for (const d of g.doses) {
      if (d.status === 'DUE_NOW' && (best === null || d.scheduledAt < best.scheduledAt)) best = d;
    }
  }
  return best;
}

/** S07 opens only for a dose waiting for an answer: Due now or Not confirmed, with no entry yet. */
export function canOpenDoseUpdate(d: Dose): boolean {
  return (d.status === 'DUE_NOW' || d.status === 'NOT_CONFIRMED') && d.entry === null;
}

/** T03-01: a dose already answered can be changed by the person (Taken, Skipped or Missed). */
export function canChangeDose(d: Dose): boolean {
  return d.entry != null && (d.status === 'TAKEN' || d.status === 'SKIPPED' || d.status === 'MISSED');
}

/** T02-07: an Upcoming dose still outside the early window. It can't be recorded yet. */
export function notDueYet(d: Dose, nowMs: number): boolean {
  return d.status === 'UPCOMING' && d.entry === null && !canRecordEarly(d, nowMs);
}

/** The sheet's answer when it opens on a recorded dose: what was recorded, never a guess. */
export function draftForDose(d: Dose): DoseUpdateDraft {
  const e = d.entry;
  if (!e) return EMPTY_DRAFT;
  if (e.status === 'skipped') return { ...EMPTY_DRAFT, choice: 'skipped', reason: e.skipReason };
  if (e.status === 'missed') return { ...EMPTY_DRAFT, choice: 'missed' };
  const at = e.actualAt ? new Date(e.actualAt) : null;
  if (!at || at.getTime() === Date.parse(d.scheduledAt)) return { ...EMPTY_DRAFT, choice: 'took' };
  return { ...EMPTY_DRAFT, choice: 'took', when: 'other', otherTime: at };
}

/** The `PATCH /intakes/:id` body for a change: the same answer, without the dose's name. */
export function patchFrom(body: IntakeBody): IntakePatch {
  return { status: body.status, ...(body.actualAt ? { actualAt: body.actualAt } : {}), ...(body.skipReason ? { skipReason: body.skipReason } : {}) };
}

/** The patch that puts an entry back as it was (Undo of a change). */
export function restorePatch(e: Pick<IntakeEntry, 'status' | 'actualAt' | 'skipReason'>): IntakePatch {
  return {
    status: e.status,
    ...(e.status === 'taken' && e.actualAt ? { actualAt: e.actualAt } : {}),
    ...(e.status === 'skipped' && e.skipReason ? { skipReason: e.skipReason } : {}),
  };
}

/**
 * DA-11: how long before its time an Upcoming dose can be recorded (taken early, or skipped on purpose).
 * Two hours, as the devil's-advocate review suggested; the clinician sets the final window.
 */
export const EARLY_RECORD_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * An Upcoming dose with no entry, due within EARLY_RECORD_WINDOW_MS: the person may say they already took it
 * (recorded at the time they tap, never the scheduled time) or are skipping it. Never Missed: it is not due yet.
 * Only the person's explicit tap records it (rule 14).
 */
export function canRecordEarly(d: Dose, nowMs: number): boolean {
  if (d.status !== 'UPCOMING' || d.entry !== null) return false;
  const at = Date.parse(d.scheduledAt);
  return !Number.isNaN(at) && at > nowMs && at - nowMs <= EARLY_RECORD_WINDOW_MS;
}

/** The body for Mark as Taken: the dose, and no time, so the server logs now. */
export function markTakenBody(d: Dose): IntakeBody {
  return { status: 'taken', scheduledDate: d.scheduledDate, scheduledTime: d.scheduledTime, scheduledAt: d.scheduledAt };
}

/** The hero and ring numbers, worked out again from the doses after one changed (the server's rules). */
export function recomputeHero(today: Today): Today['hero'] {
  const all = allDoses(today);
  const n = (s: Dose['status']) => all.filter((d) => d.status === s).length;
  const upcoming = all
    .filter((d) => d.status === 'UPCOMING')
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  return {
    taken: n('TAKEN'),
    total: all.length,
    dueNow: n('DUE_NOW'),
    needsConfirming: n('NOT_CONFIRMED'),
    nextDose: upcoming
      ? { courseId: upcoming.courseId, nameAsWritten: upcoming.nameAsWritten, scheduledAt: upcoming.scheduledAt, displayTime: upcoming.displayTime }
      : null,
    allDone: all.length > 0 && n('UPCOMING') + n('DUE_NOW') + n('NOT_CONFIRMED') === 0,
  };
}

function compactCounts(c: TodayCompact, doses: Dose[]): TodayCompact {
  const n = (s: Dose['status']) => doses.filter((d) => d.status === s).length;
  const next = doses.find((d) => d.status === 'DUE_NOW') ?? doses.find((d) => d.status === 'UPCOMING') ?? null;
  return {
    ...c,
    doses,
    taken: n('TAKEN'),
    total: doses.length,
    dueNow: n('DUE_NOW'),
    needsConfirming: n('NOT_CONFIRMED'),
    nextDose: next ? { scheduledAt: next.scheduledAt, displayTime: next.displayTime, status: next.status as 'DUE_NOW' | 'UPCOMING' } : null,
  };
}

/** Today with one dose replaced by the server's answer (or an earlier copy, for Undo). */
export function withDose(today: Today, dose: Dose): Today {
  const same = (d: Dose) => doseKey(d) === doseKey(dose);
  const next: Today = {
    ...today,
    groups: today.groups.map((g) => ({ ...g, doses: g.doses.map((d) => (same(d) ? dose : d)) })),
    compact: today.compact.map((c) => (c.doses.some(same) ? compactCounts(c, c.doses.map((d) => (same(d) ? dose : d))) : c)),
  };
  return { ...next, hero: recomputeHero(next) };
}

export type TodayScreenState = 'loading' | 'newUser' | 'nothingDue' | 'due' | 'allDone' | 'error';

/**
 * The state of the day. `hasCourses` is false only for a patient who has never scheduled or recorded
 * a medicine (the first-time Today, S05). allDone needs doses that are all recorded.
 */
export function todayScreenState(input: { today: Today | null; failed: boolean; hasCourses: boolean | null }): TodayScreenState {
  const { today, failed, hasCourses } = input;
  if (!today) return failed ? 'error' : 'loading';
  if (today.hero.total === 0) {
    if (hasCourses === null) return failed ? 'error' : 'loading';
    return hasCourses ? 'nothingDue' : 'newUser';
  }
  return today.hero.allDone ? 'allDone' : 'due';
}

export interface HeroModel {
  headlineKey: StringKey;
  headlineParams?: Record<string, string>;
  lines: { key: StringKey; params?: Record<string, string> }[];
  /** Recorded Taken doses only. */
  taken: number;
  total: number;
}

/** The hero: "N of M taken", the next dose and "K needs confirming". All done says so, full ring, no confetti. */
export function heroModel(state: TodayScreenState, today: Today | null): HeroModel {
  if (!today || state === 'nothingDue') return { headlineKey: 'today.nothingDueTitle', lines: [], taken: 0, total: 0 };
  const { hero } = today;
  if (state === 'allDone') {
    // Recorded is not Taken (rule 15): "All done ✓" only when every dose was Taken. Otherwise say what was recorded.
    if (hero.taken === hero.total) return { headlineKey: 'today.heroAllDone', lines: [], taken: hero.taken, total: hero.total };
    const skipped = allDoses(today).filter((d) => d.status === 'SKIPPED').length;
    const missed = allDoses(today).filter((d) => d.status === 'MISSED').length;
    const parts = [t('today.recorded.taken', { count: String(hero.taken) })];
    if (skipped > 0) parts.push(t('today.recorded.skipped', { count: String(skipped) }));
    if (missed > 0) parts.push(t('today.recorded.missed', { count: String(missed) }));
    return { headlineKey: 'today.heroAllRecorded', lines: [{ key: 'today.recordedLine', params: { parts: parts.join(', ') } }], taken: hero.taken, total: hero.total };
  }
  const lines: HeroModel['lines'] = [];
  if (hero.nextDose) lines.push({ key: 'today.heroNext', params: { name: hero.nextDose.nameAsWritten, time: clock(hero.nextDose.displayTime) } });
  if (hero.needsConfirming > 0) {
    lines.push({
      key: hero.needsConfirming === 1 ? 'today.heroNeedsConfirming' : 'today.heroNeedConfirming',
      params: { count: String(hero.needsConfirming) },
    });
  }
  return {
    headlineKey: 'today.heroCount',
    headlineParams: { taken: String(hero.taken), total: String(hero.total) },
    lines,
    taken: hero.taken,
    total: hero.total,
  };
}

const partOf = (hour: number): Today['groups'][number]['group'] => (hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening');

/**
 * Morning, Afternoon and Evening as the server grouped them. Empty groups are left out. When a dose's zone differs from
 * the phone's, the server's groups would not match the times on the rows (T4-27), so the doses are grouped by the time
 * the row shows, with the same boundaries (api.md: before 12:00, 12:00-16:59, from 17:00). Display only.
 */
export function dayGroups(today: Today): { part: DayPart; doses: Dose[]; taken: number }[] {
  return withNight(groupsAsShown(today), today.timeZone)
    .filter((g) => g.doses.length > 0)
    .map((g) => ({ part: g.group, doses: g.doses, taken: g.doses.filter((d) => d.status === 'TAKEN').length }));
}

/** T02-06: a dose shown before 5 AM is not "Morning": it goes under Night, first on the list. Display only. */
function withNight(groups: Today['groups'], timeZone: string): { group: DayPart; doses: Dose[] }[] {
  const small = (d: Dose) => Number(hhmmInZone(Date.parse(d.scheduledAt), timeZone).slice(0, 2)) < 5;
  const night = groups.flatMap((g) => (g.group === 'morning' ? g.doses.filter(small) : []));
  if (night.length === 0) return groups;
  return [{ group: 'night', doses: night }, ...groups.map((g) => (g.group === 'morning' ? { ...g, doses: g.doses.filter((d) => !small(d)) } : g))];
}

function groupsAsShown(today: Today): Today['groups'] {
  const doses = today.groups.flatMap((g) => g.doses);
  if (!doses.some((d) => shownDoseTime(d, today.timeZone).differs)) return today.groups;
  const due = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const partFor = (d: Dose) => partOf(Number(hhmmInZone(Date.parse(d.scheduledAt), today.timeZone).slice(0, 2)));
  return (['morning', 'afternoon', 'evening'] as const).map((group) => ({ group, doses: due.filter((d) => partFor(d) === group) }));
}

/**
 * The amount for one dose (D14): the server's `amount` (typed for that time, else the course's). An older server sends
 * only the course's `amountPerDose`. Null when neither: nothing is invented, parsed or converted.
 */
export function doseAmount(d: { amount?: string | null; amountPerDose?: string | null }): string | null {
  return d.amount ?? d.amountPerDose ?? null;
}

/** "500 mg · 1 tablet · 10:00 AM": what is recorded, nothing invented. */
export function doseDetail(parts: { strength?: string | null; amount?: string | null; time: string }): string {
  return [parts.strength, parts.amount, parts.time]
    .map((p) => (p ?? '').trim())
    .filter((p) => p !== '')
    .join(' · ');
}

/** "every 6 hours · 2 of 4 taken" */
export function compactLine(c: TodayCompact): { key: StringKey; params: Record<string, string> } {
  return { key: 'today.compactLine', params: { hours: String(c.intervalHours), taken: String(c.taken), total: String(c.total) } };
}

// ---- S07 ---------------------------------------------------------------------------------------

export type DoseChoice = 'took' | 'skipped' | 'missed';
export type TakenWhen = 'scheduled' | 'now' | 'other';

export interface DoseUpdateDraft {
  choice: DoseChoice | null;
  when: TakenWhen;
  /** Chosen with the wheel when `when` is 'other'. */
  otherTime: Date | null;
  reason: SkipReason | null;
}

export const EMPTY_DRAFT: DoseUpdateDraft = { choice: null, when: 'scheduled', otherTime: null, reason: null };

export const SKIP_REASONS: { value: SkipReason; labelKey: StringKey }[] = [
  { value: 'FELT_UNWELL', labelKey: 'doseUpdate.reason.feltUnwell' },
  { value: 'DOCTOR_ADVISED', labelKey: 'doseUpdate.reason.doctorAdvised' },
  { value: 'RAN_OUT', labelKey: 'doseUpdate.reason.ranOut' },
  { value: 'SIDE_EFFECTS', labelKey: 'doseUpdate.reason.sideEffects' },
  { value: 'OTHER', labelKey: 'doseUpdate.reason.other' },
];

/** Save stays off until there is a complete choice. */
export function canSave(draft: DoseUpdateDraft): boolean {
  if (draft.choice === null) return false;
  if (draft.choice === 'took' && draft.when === 'other') return draft.otherTime !== null;
  return true;
}

/** The latest time the wheel may offer: now. */
export function latestTakenTime(nowMs: number): Date {
  return new Date(nowMs);
}

/**
 * The intake S07 sends on Save, or null when Save should be off or the time is not allowed.
 * A taken time later than now is refused (null), never clamped silently. Missed only comes from
 * "No, I missed it"; nothing here infers it.
 */
export function buildDoseUpdate(draft: DoseUpdateDraft, dose: Dose, nowMs: number): IntakeBody | null {
  if (!canSave(draft)) return null;
  if (notDueYet(dose, nowMs)) return null; // T02-07
  const named = { scheduledDate: dose.scheduledDate, scheduledTime: dose.scheduledTime, scheduledAt: dose.scheduledAt };
  // DA-11: an Upcoming dose recorded early. Taken is logged at the time of the tap (now), never the scheduled time,
  // which is still ahead; a dose not yet due can't be Missed.
  if (isAhead(dose, nowMs)) {
    if (draft.choice === 'took') return { status: 'taken', ...named, actualAt: dose.entry?.actualAt ?? new Date(nowMs).toISOString() };
    if (draft.choice === 'skipped') return draft.reason ? { status: 'skipped', ...named, skipReason: draft.reason } : { status: 'skipped', ...named };
    return null;
  }
  switch (draft.choice) {
    case 'took': {
      const chosenMs =
        draft.when === 'now'
          ? nowMs
          : draft.when === 'scheduled'
            ? Date.parse(dose.scheduledAt)
            : (draft.otherTime as Date).getTime();
      if (Number.isNaN(chosenMs) || chosenMs > nowMs || tooEarly(chosenMs, dose)) return null;
      return { status: 'taken', ...named, actualAt: new Date(chosenMs).toISOString() };
    }
    case 'skipped':
      return draft.reason ? { status: 'skipped', ...named, skipReason: draft.reason } : { status: 'skipped', ...named };
    case 'missed':
      return { status: 'missed', ...named };
    default:
      return null;
  }
}

/** T03-13: the server refuses a taken time more than the early window before the dose. */
export function tooEarly(takenMs: number, dose: Pick<Dose, 'scheduledAt'>): boolean {
  return takenMs < Date.parse(dose.scheduledAt) - EARLY_RECORD_WINDOW_MS;
}

/** True while the dose's time is still to come: recorded early or about to be, so no "As scheduled" time and no Missed. */
export function isAhead(dose: Dose, nowMs: number): boolean {
  return dose.status === 'UPCOMING' || (dose.entry != null && Date.parse(dose.scheduledAt) > nowMs);
}

// ---- Greeting ----------------------------------------------------------------------------------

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

export function greetingFor(
  hour: number,
  fullName: string | null | undefined,
): { key: StringKey; params?: { name: string } } {
  const base = greetingKey(hour);
  const name = firstNameOf(fullName);
  return name ? { key: base, params: { name } } : { key: `${base}NoName` as StringKey };
}

/** Icon shape for a dose, from its recorded form. Unknown forms get "other". */
export function medicineFormFor(form: string | null | undefined): import('../../design/components/Foundations/iconNames').MedicineForm {
  const f = (form ?? '').toLowerCase();
  if (f.includes('syrup') || f.includes('liquid') || f.includes('suspension')) return 'liquid';
  if (f.includes('drop')) return 'drops';
  if (f.includes('inject')) return 'injection';
  if (f.includes('inhal')) return 'inhaler';
  if (f.includes('cream') || f.includes('ointment') || f.includes('gel') || f.includes('lotion')) return 'topical';
  if (f.includes('capsule')) return 'capsule';
  if (f.includes('tablet')) return 'tablet';
  return 'other';
}

/** What wants the single notice slot. While the Undo toast shows, the slot stays empty. */
export function todayNotices(input: {
  toastVisible: boolean;
  loadError: string | null;
  uploading: string | null;
  saved: string | null;
}): import('../../design/components/Glass/glassStyle').Notice[] {
  if (input.toastVisible) return [];
  const out: import('../../design/components/Glass/glassStyle').Notice[] = [];
  if (input.loadError) out.push({ id: 'load-error', kind: 'error', message: input.loadError });
  if (input.uploading) out.push({ id: 'uploading', kind: 'uploading', message: input.uploading });
  if (input.saved) out.push({ id: 'saved', kind: 'saved', message: input.saved });
  return out;
}

// ---- Offline queue overlay (Phase 10 D14, ED-01 §6) ---------------------------------------------

/** The id the Undo toast carries for an update that is only queued on this phone. */
export const QUEUED_ENTRY_PREFIX = 'queued:';

const QUEUED_STATUS = { taken: 'TAKEN', skipped: 'SKIPPED', missed: 'MISSED' } as const;

/**
 * Today as the person left it: the server's day with their own queued taps laid over it, so a dose they marked
 * while offline shows what they chose, with "Not sent yet". Only an explicit queued tap changes a dose here
 * (rule 14); an Undo puts the dose back as Upcoming, Due now or Not confirmed, never as Taken or Missed (rule 15).
 */
export function applyQueued(today: Today, items: readonly QueuedDose[], nowMs: number): Today {
  let out = today;
  for (const item of items) {
    const dose = allDoses(out).find((d) => doseKey(d) === doseKey(item));
    if (!dose) continue;
    if (item.kind === 'record' && item.status) {
      out = withDose(out, {
        ...dose,
        status: QUEUED_STATUS[item.status],
        entry: { id: `${QUEUED_ENTRY_PREFIX}${item.id}`, status: item.status, actualAt: item.actualAt ?? null, skipReason: (item.skipReason as SkipReason | undefined) ?? null },
      });
    } else if (item.kind === 'undo' && dose.entry) {
      const at = Date.parse(dose.scheduledAt);
      const until = dose.dueUntil ? Date.parse(dose.dueUntil) : NaN;
      const status: Dose['status'] = nowMs < at ? 'UPCOMING' : !Number.isNaN(until) && nowMs <= until ? 'DUE_NOW' : 'NOT_CONFIRMED';
      out = withDose(out, { ...dose, status, entry: null });
    }
  }
  return out;
}

/**
 * While the server can't be asked (T3-16), the phone moves an unrecorded dose on from Upcoming to Due now to Not
 * confirmed by its own clock, from the reply's `dueFrom`/`dueUntil`. Only forward, and never to Taken or Missed
 * (rules 14, 15). A dose with an entry is left as it is.
 */
export function advanceStatuses(today: Today, nowMs: number): Today {
  let out = today;
  for (const dose of allDoses(today)) {
    if (dose.entry || (dose.status !== 'UPCOMING' && dose.status !== 'DUE_NOW')) continue;
    const from = Date.parse(dose.dueFrom ?? dose.scheduledAt);
    const until = dose.dueUntil ? Date.parse(dose.dueUntil) : NaN;
    const status: Dose['status'] = !Number.isNaN(until) && nowMs > until ? 'NOT_CONFIRMED' : nowMs >= from ? 'DUE_NOW' : dose.status;
    if (status !== dose.status) out = withDose(out, { ...dose, status });
  }
  return out;
}

/** The doses (by doseKey) that have an update waiting to send. */
export function unsentDoseKeys(items: readonly QueuedDose[]): Set<string> {
  return new Set(items.map((i) => doseKey(i)));
}

// ---- DA-09: one notice card at a time ----------------------------------------------------------------

export type TodayNoticeCard = 'reminders' | 'scheduleBack' | 'recovery';

/**
 * Today answers "what do I take now?" first: at most one notice card, shown under the doses. The most urgent wins:
 * reminders that can't reach this phone, then reminders to turn back on, then saving a recovery code.
 */
export function pickTodayNotice(shown: { reminders: boolean; scheduleBack: boolean; recovery: boolean }): TodayNoticeCard | null {
  if (shown.reminders) return 'reminders';
  if (shown.scheduleBack) return 'scheduleBack';
  if (shown.recovery) return 'recovery';
  return null;
}
