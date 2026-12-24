// S-RX-04 Review Medicines: the person's choices, the words for them, and the confirm request.
// Pure: no React, no clock reads. Nothing here decides anything for the person:
//   - nothing is preselected; a line has a choice only after a tap (D3),
//   - a dose time is never filled in (D4): slots start empty, the prescribed timing is only a hint,
//   - values read from the document are shown as written, never converted (rules 12, 13),
//   - every decision the server offers is the menu: this module never adds one (D8).
// No medicine name is ever logged from here (rule 8).
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import type { Time24 } from '../../design/components/Inputs/time';
import { t, type StringKey } from '../../design/strings';
import type { ScheduleInput } from '../../services/medicines/medicine-types';
import type { Change, Comparison, ConfirmDecision, ConfirmResult, CourseRef, Decision, Label, Line, LineResult, Reconcile, TestLine } from '../../services/reconcile/reconcile-types';
import { clock, isoToPartial, partialToIso, shortDate } from '../medicines/medicineFormat';
import { amountsMap, durationEnd, emptyDraft, howOftenValue, page2Missing, scheduleInput, timeToHhmm, type DurationUnit, type ScheduleDraft } from '../medicines/scheduleModel';

// ---- Choices ---------------------------------------------------------------------------------------------

/** What the person chose for one line. Held on the phone until Confirm; nothing is saved before. */
export interface Choice {
  decision: Decision;
  /** The medicine a link, change, restart, new course, stop or pause is about. */
  courseId?: string;
  /** Sheet U: the person's own answer in this session (the server keeps it with its time). */
  currentUse?: 'yes' | 'no' | 'not_sure';
  checkedWithDoctor?: boolean;
  /** `track`: the other lines this one schedule covers (T04-12). */
  withLineIds?: string[];
  /** 4B: the person's own times and dates. */
  draft?: ScheduleDraft;
  /** 4E: stop from this date, and why. */
  fromDate?: string;
  reason?: string;
  /** 4C: around when, and a reminder request. */
  aroundDate?: string;
  reminder?: boolean;
}
export type Choices = Record<string, Choice>;

/** A decision that is only a note, never a change to what the person tracks. */
export const NOTE_DECISIONS: ReadonlySet<Decision> = new Set(['decide_later', 'keep_existing']);
/** A decision the server applies once; a line already decided like this is read-only (the server answers ALREADY_APPLIED). */
const SETTLED: ReadonlySet<Decision> = new Set(['link', 'track', 'change', 'restart', 'new_course', 'stop', 'pause', 'add_to_plan']);

export const isNote = (d: Decision) => NOTE_DECISIONS.has(d);

/** The stored decision settles this line: it is shown as done, with no actions. */
export function isSettled(line: { decision: { decision: Decision } | null }): boolean {
  return line.decision !== null && SETTLED.has(line.decision.decision);
}

/** What Confirm counts as "changes": everything stored that is more than a note (Record Only makes a "Prescribed, not started" course). */
export function isChange(d: Decision): boolean {
  return !isNote(d);
}

// ---- Fields as written -----------------------------------------------------------------------------------

type Fields = Line['fields'];
const val = (fields: Fields, key: string): string | null => fields[key]?.value?.trim() || null;

/** A value only when it was confirmed or typed; an unverified value is never presented as fact. */
export function verifiedValue(fields: Fields, key: string): string | null {
  const f = fields[key];
  return f && (f.state === 'confirmed' || f.state === 'edited') && f.value?.trim() ? f.value.trim() : null;
}

/** "Metformin 500 mg": the name as written, with the strength unless the name already holds it. */
export function lineTitle(line: Pick<Line, 'name' | 'fields'>): string {
  const strength = val(line.fields, 'strength');
  if (!strength) return line.name;
  return line.name.toLowerCase().includes(strength.toLowerCase()) ? line.name : `${line.name} ${strength}`;
}

/** "Tablet · 1 twice a day · page 1": only what the document says. */
export function lineMeta(line: Pick<Line, 'fields' | 'sourcePage'>): string {
  const form = val(line.fields, 'form');
  const dose = [val(line.fields, 'amount'), val(line.fields, 'frequency')].filter((x): x is string => !!x).join(' ');
  const parts = [form, dose || null, line.sourcePage ? t('rx4.card.page', { page: line.sourcePage }) : null].filter((x): x is string => !!x);
  return parts.join(' · ');
}

/** A value for the "From the prescription" list: as written, flagged when unverified, "Not on the prescription" when missing. */
export function fromPrescription(fields: Fields, key: string): string {
  const f = fields[key];
  const v = f?.value?.trim();
  if (!f || !v) return t('rx4.card.notOnRx');
  return f.state === 'unverified' ? t('rx4.card.notVerified', { value: v }) : v;
}

// ---- Labels (D2, ST-01) ----------------------------------------------------------------------------------

export type LabelTone = 'caution' | 'good' | 'info' | 'neutral';

const LABEL_KEYS: Record<string, StringKey> = {
  new: 'rx4.label.new',
  already_tracked: 'rx4.label.already_tracked',
  dose_different: 'rx4.label.dose_different',
  timing_different: 'rx4.label.timing_different',
  needs_careful_review: 'rx4.label.needs_careful_review',
  paused_earlier: 'rx4.label.paused_earlier',
  stopped_or_completed_earlier: 'rx4.label.stopped_or_completed_earlier',
  reaction_on_record: 'rx4.label.reaction_on_record',
  older_prescription: 'rx4.label.older_prescription',
  several_instructions: 'rx4.label.several_instructions',
  changing_dose: 'rx4.label.changing_dose',
  as_needed: 'rx4.label.as_needed',
  different_instructions_other_doctor: 'rx4.label.different_instructions_other_doctor',
  prescribed_not_given_yet: 'rx4.label.prescribed_not_given_yet',
  matching_unavailable: 'rx4.label.matching_unavailable',
  summary_says_stop: 'rx4.label.summary_says_stop',
  summary_says_hold: 'rx4.label.summary_says_hold',
  instructions_disagree: 'rx4.label.instructions_disagree',
};

export interface LabelView {
  code: string;
  text: string;
  tone: LabelTone;
  icon: 'warning-outline' | 'checkmark-circle' | 'information-circle-outline' | 'ellipse-outline' | 'pause-circle-outline' | 'time-outline' | 'git-compare-outline' | 'alert-circle-outline';
}

const TONE: Record<string, LabelTone> = {
  reaction_on_record: 'caution',
  instructions_disagree: 'caution',
  different_instructions_other_doctor: 'caution',
  matching_unavailable: 'caution',
  needs_careful_review: 'caution',
  dose_different: 'caution',
  timing_different: 'caution',
  changing_dose: 'caution',
  summary_says_stop: 'caution',
  summary_says_hold: 'caution',
  already_tracked: 'good',
  new: 'info',
  as_needed: 'info',
};

const ICON: Record<string, LabelView['icon']> = {
  reaction_on_record: 'warning-outline',
  instructions_disagree: 'warning-outline',
  different_instructions_other_doctor: 'warning-outline',
  matching_unavailable: 'alert-circle-outline',
  already_tracked: 'checkmark-circle',
  paused_earlier: 'pause-circle-outline',
  stopped_or_completed_earlier: 'time-outline',
  older_prescription: 'time-outline',
  new: 'information-circle-outline',
  as_needed: 'information-circle-outline',
  dose_different: 'git-compare-outline',
  timing_different: 'git-compare-outline',
  needs_careful_review: 'git-compare-outline',
  changing_dose: 'alert-circle-outline',
  summary_says_stop: 'alert-circle-outline',
  summary_says_hold: 'pause-circle-outline',
};

/** Every label the server sent, safety first as sent. An unknown safety label reads "Needs careful review": it is never hidden. */
export function labelViews(labels: Label[], opts: { maybeSame?: boolean } = {}): LabelView[] {
  const out: LabelView[] = labels.flatMap((l) => {
    const key = LABEL_KEYS[l.code];
    if (!key && l.kind !== 'safety') return [];
    return [{ code: l.code, text: t(key ?? 'rx4.label.unknown'), tone: TONE[l.code] ?? (l.kind === 'safety' ? 'caution' : 'neutral'), icon: ICON[l.code] ?? (l.kind === 'safety' ? 'warning-outline' : 'ellipse-outline') } as LabelView];
  });
  // D1: "May be the same medicine" appears only when the person said so ("This is the same as…").
  if (opts.maybeSame) out.push({ code: 'maybe_same', text: t('rx4.label.maybe_same'), tone: 'neutral', icon: 'git-compare-outline' });
  return out;
}

export const hasLabel = (labels: Label[], code: string) => labels.some((l) => l.code === code);
const labelOf = (labels: Label[], code: string): Label | undefined => labels.find((l) => l.code === code);

// ---- The actions a card offers (the server's menu, in a fixed order) ---------------------------------------

export interface LineAction {
  decision: Decision;
  label: string;
}

const ORDER: Decision[] = ['track', 'link', 'keep_existing', 'change', 'restart', 'new_course', 'add_to_plan', 'record_only', 'decide_later'];

function actionLabel(decision: Decision, line: Pick<Line, 'labels' | 'asNeeded'>): string {
  switch (decision) {
    case 'track':
      if (hasLabel(line.labels, 'as_needed') || line.asNeeded) return t('rx4.act.trackNeeded');
      if (hasLabel(line.labels, 'older_prescription')) return t('rx4.act.reviewTracking');
      if (hasLabel(line.labels, 'several_instructions')) return t('rx4.act.trackSeparate');
      return t('rx4.act.track');
    case 'link':
      return t('rx4.act.link');
    case 'keep_existing':
      return t('rx4.act.keep');
    case 'change':
      return t('rx4.act.change');
    case 'restart':
      return t('rx4.act.restart');
    case 'new_course':
      return t('rx4.act.newCourse');
    case 'add_to_plan':
      return t('rx4.act.addToPlan');
    case 'record_only':
      return t('rx4.act.recordOnly');
    case 'decide_later':
      return t('rx4.act.decideLater');
    default:
      return t('rx4.act.decideLater');
  }
}

/**
 * The buttons a card shows: exactly the decisions the server allows for it (a reaction on record, a
 * changing dose or unavailable matching leave only Record Only and Decide Later). A line already
 * kept as Record Only no longer offers Record Only, only the way on.
 */
export function lineActions(line: Line): LineAction[] {
  if (isSettled(line)) return [];
  const recordedOnly = line.decision?.decision === 'record_only';
  // A changing dose can't be held by one schedule: no course is offered, only Record Only and Decide Later (M01).
  const noCourse = dayPattern(line.fields) === 'unsupported' ? new Set<Decision>(['track', 'change', 'restart', 'new_course']) : null;
  return ORDER.filter((d) => line.allowedDecisions.includes(d) && !(recordedOnly && d === 'record_only') && !(d === 'link' && !primaryCourse(line)) && !noCourse?.has(d)).map((decision) => ({ decision, label: actionLabel(decision, line) }));
}

/** Why a line offers no Track: its dose or pattern changes over time. */
export function cannotTrack(line: Pick<Line, 'fields'>): boolean {
  return dayPattern(line.fields) === 'unsupported';
}

/** Whether this decision needs a 4B form before it can be confirmed. */
export const needsSetup = (d: Decision): boolean => d === 'track' || d === 'change' || d === 'restart' || d === 'new_course';

/** Sheet U comes first when the server says current use is needed and the person hasn't said "Yes" (RX-MAT-11). */
export function needsCurrentUse(line: Line, decision: Decision, choice?: Choice): boolean {
  if (!line.currentUse.needed || (decision !== 'track' && decision !== 'new_course')) return false;
  return (choice?.currentUse ?? line.currentUse.answer) !== 'yes';
}

/** Change is held until "I've checked with my doctor" when another doctor's instructions differ (RX-MAT-16). */
export function actionDisabled(line: Line, decision: Decision, doctorChecked: boolean): boolean {
  return decision === 'change' && line.requires.checkedWithDoctor && !doctorChecked;
}

// ---- Several lines of one medicine (T04-12) ----------------------------------------------------------------

/** The line with the others the server says can be one schedule with it, in screen order; empty when they can't. */
export function combinedLines(data: Reconcile, line: Line): Line[] {
  const label = line.labels.find((l) => l.code === 'several_instructions');
  if (!label?.combinable) return [];
  const ids = new Set([line.lineId, ...(label.lineIds ?? [])]);
  const lines = data.medicines.filter((m) => ids.has(m.lineId) && !isSettled(m) && m.allowedDecisions.includes('track'));
  return lines.length > 1 && lines.some((l) => l.lineId === line.lineId) ? lines : [];
}

/** Line ids another line's schedule already covers: they get no decision of their own. */
export function coveredLines(choices: Choices): Set<string> {
  return new Set(Object.values(choices).flatMap((c) => c.withLineIds ?? []));
}

/** The lines' amounts differ, so the person must say which amount is at which time. */
export function amountsDiffer(lines: readonly Line[]): boolean {
  return new Set(lines.map((l) => fold(verifiedValue(l.fields, 'amount') ?? ''))).size > 1;
}

/** One slot per dose of each line, times empty (D4). `hints` says which line each slot came from, as written. */
export function combinedDraft(lines: readonly Line[], today: string): { draft: ScheduleDraft; hints: string[] } {
  const draft = newTrackingDraft(lines[0]!, today);
  if (lines.some((l) => dayPattern(l.fields) === 'choose')) draft.how = 'weekdays';
  const slots = lines.flatMap((l) => Array.from({ length: slotCount(verifiedValue(l.fields, 'frequency')) ?? 1 }, () => l));
  draft.times = slots.map(() => null);
  // Amounts as the document gives them, for the person to check against the time they pick.
  draft.amounts = slots.map((l) => (amountsDiffer(lines) ? (verifiedValue(l.fields, 'amount') ?? '') : ''));
  const hints = slots.map((l) => [verifiedValue(l.fields, 'amount'), verifiedValue(l.fields, 'timing') ?? verifiedValue(l.fields, 'frequency')].filter(Boolean).join(' · '));
  return { draft, hints };
}

/** What a combined schedule still needs, on top of the usual form; null when nothing. */
export function combinedMissing(d: ScheduleDraft, lines: readonly Line[]): string | null {
  if (d.how === 'whenNeeded' || d.times.length < 2) return t('rx4.b.needTwoTimes');
  if (!amountsDiffer(lines)) return null;
  const i = d.times.findIndex((_, j) => (d.amounts[j] ?? '').trim() === '');
  return i < 0 ? null : t('rx4.b.needAmount', { n: i + 1 });
}

// ---- A current medicine, in words ------------------------------------------------------------------------

export function freqWord(n: number): string {
  return n === 1 ? t('rx4.b.once') : n === 2 ? t('rx4.b.twice') : t('rx4.b.nTimes', { n });
}

/** "Once a day · 8:00 AM" from times the person already set. */
export function timesLine(times: string[]): string {
  return times.length === 0 ? '' : t('rx4.b.timesAt', { freq: freqWord(times.length), times: times.map(clock).join(', ') });
}

/** "500 mg, 1 once a day at 8:00 AM · active since 12 Aug": the person's own course, as stored. */
export function describeCourse(c: CourseRef, today: string): string {
  const s = c.schedule;
  const dose = [c.strength, c.amountPerDose].filter((x): x is string => !!x).join(', ');
  const when = s ? (s.asNeeded ? t('rx4.card.nowWhenNeeded') : timesLine(s.times)) : '';
  const status =
    c.status === 'ACTIVE'
      ? s?.startDate
        ? t('rx4.card.nowActive', { date: shortDate(s.startDate, today) })
        : ''
      : c.status === 'PAUSED'
        ? c.pausedOn
          ? t('rx4.card.nowPaused', { date: shortDate(c.pausedOn, today) })
          : t('rx4.card.nowPausedNoDate')
        : c.status === 'DISCONTINUED'
          ? c.stoppedOn
            ? t('rx4.card.nowStopped', { date: shortDate(c.stoppedOn, today) })
            : t('rx4.label.stopped_or_completed_earlier')
          : c.status === 'COMPLETED'
            ? c.completedOn
              ? t('rx4.card.nowCompleted', { date: shortDate(c.completedOn, today) })
              : t('rx4.label.stopped_or_completed_earlier')
            : t('rx4.card.nowInactive');
  return [[dose, when].filter(Boolean).join(' '), status].filter(Boolean).join(' · ');
}

/** The course a line was compared with (the server's primary match). */
export function primaryCourse(line: Line): CourseRef | null {
  const id = line.comparison?.courseId;
  return (id ? (line.comparison?.now ?? line.matches.find((m) => m.courseId === id)) : null) ?? null;
}

// ---- 4B: the person's tracking ----------------------------------------------------------------------------

const NOT_DAILY = /\b(week|weekly|month|monthly|alternate|every other|every \d+ days?|hour|hourly)\b/;
const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9½¼¾]+/g, ' ').trim();

/**
 * How many doses a day the prescription says, only for wording that says it plainly ("twice a day",
 * "1-0-1"). Anything else is null and never guessed. It only sets how many empty time slots start.
 */
export function slotCount(frequency: string | null): number | null {
  if (!frequency) return null;
  const f = fold(frequency);
  if (!f || NOT_DAILY.test(f)) return null;
  const dash = frequency.trim().match(/^([0-9½¼]+)\s*-\s*([0-9½¼]+)(?:\s*-\s*([0-9½¼]+))?(?:\s*-\s*([0-9½¼]+))?$/);
  if (dash) {
    const n = dash.slice(1).filter((x) => x !== undefined && x !== '0').length;
    return n > 0 ? n : null;
  }
  if (/\b(once|od|qd|one time|1 time|1x)\b/.test(f)) return 1;
  if (/\b(twice|bd|bid|two times|2 times|2x)\b/.test(f)) return 2;
  if (/\b(thrice|tds|tid|three times|3 times|3x)\b/.test(f)) return 3;
  if (/\b(qid|qds|four times|4 times|4x)\b/.test(f)) return 4;
  return null;
}

/** The frequency isn't plainly "every day": say so and offer the days. */
export function oddFrequency(frequency: string | null): boolean {
  return !!frequency && slotCount(frequency) === null;
}

/** Wording that changes the dose or the pattern over time ("2 tablets then 1", "taper", "increase"): no single schedule holds it. */
const CHANGING = /\b(then|taper\w*|tapering|increas\w*|decreas\w*|reduc\w*|titrat\w*|step\s?(up|down)|followed by|thereafter|gradually|alternating doses)\b/;
/** "every 8 hours": several doses a day, so the person picks the clock times; not a days pattern. */
const HOURLY = /\b(hour|hours|hourly|hrly|hrs)\b/;

/** Named days, a weekend, a fortnight, "every second day": the prescription picks the days, so the count of doses a day says nothing about them. */
const NAMED_DAYS = /\b((mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|sday|nesday|rsday|urday)?s?|weekends?|weekdays?|fortnight\w*|fortnightly|biweekly|every (second|third|fourth|fifth|two|three|four|five|six|seven|\d+(st|nd|rd|th)) days?|alt(ernate)? days?)\b/;

export type DayPattern =
  /** Plainly every day, or nothing unusual: a blank days list means every day. */
  | 'daily'
  /** Weekly, alternate days, every N days, or unclear: the person must choose the days or the interval. */
  | 'choose'
  /** Changing doses: no course can hold it. Record Only or Decide Later. */
  | 'unsupported';

/** What the prescription says about which days, read from the confirmed or typed values only (rule 13). */
export function dayPattern(fields: Fields): DayPattern {
  const text = ['frequency', 'duration', 'instructions', 'amount', 'timing'].map((k) => verifiedValue(fields, k)).filter((x): x is string => x !== null).map(fold).join(' | ');
  if (CHANGING.test(text)) return 'unsupported';
  const freq = verifiedValue(fields, 'frequency');
  if (!freq) return 'daily';
  if (HOURLY.test(fold(freq)) && !/\b(week|weekly|month|monthly|alternate|every other)\b/.test(fold(freq))) return 'daily';
  return oddFrequency(freq) || NAMED_DAYS.test(fold(freq)) ? 'choose' : 'daily';
}

/** "For 8 weeks", "7 days": a plain length only. Anything else is null. */
export function parseDuration(text: string | null): { n: number; unit: DurationUnit } | null {
  if (!text) return null;
  const f = fold(text);
  if (/\b(every|alternate|per|each|then|after)\b/.test(f)) return null;
  const m = f.match(/(\d{1,3})\s*(day|days|week|weeks|wk|wks|month|months)\b/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isInteger(n) || n < 1) return null;
  const u = m[2] as string;
  const unit: DurationUnit = u.startsWith('day') ? 'days' : u.startsWith('m') ? 'months' : 'weeks';
  return { n, unit };
}

/** The start of a 4B form: times empty, reminders off, the prescribed length offered but editable (D4, D6). */
export function newTrackingDraft(line: Pick<Line, 'asNeeded' | 'fields' | 'labels'>, today: string): ScheduleDraft {
  const d = emptyDraft(today);
  d.kind = 'medicine';
  if (line.asNeeded || hasLabel(line.labels, 'as_needed')) {
    d.how = 'whenNeeded';
    return d;
  }
  // M01: a weekly, alternate-day or unclear prescription never starts as "every day": no day is picked, so Track stays off until the person chooses.
  if (dayPattern(line.fields) === 'choose') d.how = 'weekdays';
  d.times = Array.from({ length: slotCount(verifiedValue(line.fields, 'frequency')) ?? 1 }, () => null);
  // D14: per-time amounts start empty: the prescription gives no per-time rule, so nothing is guessed. The person may type them.
  d.amounts = d.times.map(() => '');
  const dur = parseDuration(verifiedValue(line.fields, 'duration'));
  if (dur) {
    d.endMode = 'duration';
    d.durationN = String(dur.n);
    d.durationUnit = dur.unit;
  }
  return d;
}

/** The first thing missing on 4B, in the person's words; null when it can be added to the plan. */
export function trackingMissing(d: ScheduleDraft, today: string, pastStartAllowed = false): string | null {
  const key = page2Missing(d, today, { pastStartAllowed });
  if (key === null) return null;
  if (key === 'times') {
    const first = d.times.findIndex((x) => x === null);
    return d.times.length === 0 || first < 0 ? t('rx4.b.needTimes') : t('rx4.b.needTime', { n: first + 1 });
  }
  if (key === 'days') return t('rx4.b.needDay');
  if (key === 'start' || key === 'startPast') return t('rx4.b.badStart');
  return t('rx4.b.badEnd');
}

export function draftTimes(d: ScheduleDraft): string[] {
  return d.times.filter((x): x is Time24 => x !== null).map(timeToHhmm).sort();
}

/** "Twice a day · 8:00 AM, 8:00 PM", or "When needed". */
export function draftLine(d: ScheduleDraft): string {
  if (d.how === 'whenNeeded') return t('rx4.b.whenNeeded');
  const times = draftTimes(d);
  const amounts = amountsMap(d);
  // An amount typed for a time is shown as typed ("½ tablet at 9:00 PM"); nothing is worked out from it.
  const base = timesLine(times) + (amounts ? ` · ${times.filter((x) => amounts[x]).map((x) => t('rx4.b.amountAt', { amount: amounts[x] as string, time: clock(x) })).join(', ')}` : '');
  return d.how === 'weekdays' && d.weekdays.length > 0 ? `${base} · ${howOftenValue(d)}` : base;
}

export function draftStart(d: ScheduleDraft): string | null {
  return partialToIso(d.start);
}

export function draftEnd(d: ScheduleDraft): string | null {
  if (d.endMode === 'untilStopped' || d.how === 'whenNeeded') return null;
  if (d.endMode === 'onDate') return partialToIso(d.endDate);
  const n = Number(d.durationN);
  const start = partialToIso(d.start);
  return start && Number.isInteger(n) && n >= 1 ? durationEnd(start, n, d.durationUnit) : null;
}

export function scheduleFor(d: ScheduleDraft, timeZone: string): ScheduleInput {
  return scheduleInput(d, timeZone);
}

export type { PartialDate };
export { isoToPartial };

// ---- Chips: what a choice will do ------------------------------------------------------------------------

function timesSuffix(c: Choice): string {
  if (!c.draft || c.draft.how === 'whenNeeded') return '';
  const times = draftTimes(c.draft);
  return times.length === 0 ? '' : ` ${t('rx4.chip.timesJoin', { times: times.map(clock).join(', ') })}`;
}

export function choiceChip(c: Choice, line: { asNeeded?: boolean }, today: string): string {
  switch (c.decision) {
    case 'link':
      return t('rx4.chip.link');
    case 'track':
      return c.draft?.how === 'whenNeeded' || line.asNeeded ? t('rx4.chip.trackNeeded') : t('rx4.chip.track', { times: timesSuffix(c) });
    case 'change':
      return t('rx4.chip.change', { times: timesSuffix(c) });
    case 'restart':
      return t('rx4.chip.restart', { times: timesSuffix(c) });
    case 'new_course':
      return t('rx4.chip.newCourse', { times: timesSuffix(c) });
    case 'keep_existing':
      return t('rx4.chip.keep');
    case 'record_only':
      return t('rx4.chip.recordOnly');
    case 'decide_later':
      return t('rx4.chip.decideLater');
    case 'stop':
      return t('rx4.chip.stop', { date: shortDate(c.fromDate ?? today, today) });
    case 'pause':
      return t('rx4.chip.pause', { date: shortDate(c.fromDate ?? today, today) });
    case 'add_to_plan':
      return t('rx4.chip.addToPlan');
    default:
      return t('rx4.chip.decideLater');
  }
}

/** A line the server already settled (Reviewing again later): its stored decision in words. */
export function storedChip(d: Decision): string {
  switch (d) {
    case 'link':
      return t('rx4.chip.doneLink');
    case 'track':
      return t('rx4.chip.doneTrack');
    case 'change':
      return t('rx4.chip.doneChange');
    case 'restart':
      return t('rx4.chip.doneRestart');
    case 'new_course':
      return t('rx4.chip.doneNewCourse');
    case 'stop':
      return t('rx4.chip.doneStop');
    case 'pause':
      return t('rx4.chip.donePause');
    case 'add_to_plan':
      return t('rx4.chip.donePlan');
    case 'record_only':
      return t('rx4.chip.recordOnly');
    case 'keep_existing':
      return t('rx4.chip.keep');
    default:
      return t('rx4.chip.decideLater');
  }
}

// ---- Progress --------------------------------------------------------------------------------------------

/** The lines that take a decision on 4A: ready medicines, and change cards that are not just information. */
export function decidableChanges(changes: Change[]): Change[] {
  return changes.filter((c) => c.matchState === 'matched' || c.matchState === 'ask');
}

export function progressOf(data: Reconcile, choices: Choices): { total: number; decided: number } {
  const ids = [...data.medicines.map((m) => m.lineId), ...decidableChanges(data.changes).map((c) => c.lineId)];
  const lineOf = (id: string) => data.medicines.find((m) => m.lineId === id) ?? data.changes.find((c) => c.lineId === id);
  const covered = coveredLines(choices);
  const decided = ids.filter((id) => {
    if (covered.has(id)) return true;
    const c = choices[id];
    if (c) return c.decision !== 'decide_later';
    const stored = lineOf(id)?.decision?.decision;
    return stored !== undefined && stored !== 'decide_later';
  }).length;
  return { total: ids.length, decided };
}

export function changeCount(choices: Choices): number {
  return Object.values(choices).filter((c) => isChange(c.decision)).length;
}

// ---- The confirm request -------------------------------------------------------------------------------------

type AnyLine = Line | Change | TestLine;

function lineById(data: Reconcile, id: string): { kind: 'medicine' | 'notReady' | 'change' | 'test'; line: AnyLine } | null {
  const m = data.medicines.find((x) => x.lineId === id);
  if (m) return { kind: 'medicine', line: m };
  const n = data.notReady.find((x) => x.lineId === id);
  if (n) return { kind: 'notReady', line: n };
  const c = data.changes.find((x) => x.lineId === id);
  if (c) return { kind: 'change', line: c };
  const tl = data.tests.find((x) => x.lineId === id);
  return tl ? { kind: 'test', line: tl } : null;
}

/** One line's request. A line that changes what the person tracks carries the basis it was matched on, so a change since is noticed. */
export function toDecision(line: AnyLine, choice: Choice, timeZone: string): ConfirmDecision {
  const basis = 'basis' in line && line.basis ? line.basis : undefined;
  const out: ConfirmDecision = { lineId: line.lineId, decision: choice.decision, ...(basis ? { basis } : {}) };
  if (choice.currentUse) out.currentUse = choice.currentUse;
  if (choice.checkedWithDoctor) out.checkedWithDoctor = true;
  switch (choice.decision) {
    case 'link':
      if (choice.courseId) out.courseId = choice.courseId;
      break;
    case 'track':
    case 'change':
    case 'restart':
    case 'new_course':
      if (choice.courseId) out.courseId = choice.courseId;
      if (choice.draft) out.schedule = scheduleFor(choice.draft, timeZone);
      if (choice.decision === 'track' && choice.withLineIds?.length) out.withLineIds = choice.withLineIds;
      break;
    case 'stop':
      if (choice.courseId) out.courseId = choice.courseId;
      if (choice.fromDate) out.fromDate = choice.fromDate;
      if (choice.reason?.trim()) out.reason = choice.reason.trim();
      break;
    case 'pause':
      if (choice.courseId) out.courseId = choice.courseId;
      if (choice.reason?.trim()) out.reason = choice.reason.trim();
      break;
    case 'add_to_plan':
      if (choice.aroundDate) out.aroundDate = choice.aroundDate;
      if (choice.reminder) out.reminder = true;
      break;
    default:
      break;
  }
  return out;
}

/** Lines that can be left open: every one the person can decide on, except information rows and ones already settled. */
function openLineIds(data: Reconcile): string[] {
  return [
    ...data.medicines.filter((m) => !isSettled(m)).map((m) => m.lineId),
    ...data.notReady.filter((m) => !isSettled(m)).map((m) => m.lineId),
    ...decidableChanges(data.changes).filter((c) => !isSettled(c)).map((c) => c.lineId),
    ...data.tests.filter((x) => !isSettled(x)).map((x) => x.lineId),
  ];
}

/**
 * Every chosen line, in screen order, then the ones left undecided as Decide Later so they can be
 * resumed (AT-04-26). With `onlyNotes`, only notes are sent (Finish Without Changes, Finish Later):
 * a choice that would change something is never sent without Confirm (D3).
 */
export function buildDecisions(data: Reconcile, choices: Choices, timeZone: string, opts: { onlyNotes?: boolean } = {}): ConfirmDecision[] {
  const out: ConfirmDecision[] = [];
  const covered = coveredLines(choices);
  for (const id of openLineIds(data)) {
    const found = lineById(data, id);
    if (!found || covered.has(id)) continue;
    const choice = choices[id];
    if (choice && (!opts.onlyNotes || isNote(choice.decision))) out.push(toDecision(found.line, choice, timeZone));
    else if (!choice && found.line.decision === null) out.push({ lineId: id, decision: 'decide_later' });
  }
  return out;
}

// ---- 4D groups ------------------------------------------------------------------------------------------------

export interface SummaryGroup {
  id: string;
  title: string;
  lines: { id: string; text: string }[];
}

function planDate(date: string | null | undefined, today: string): string {
  return date ? ` ${t('rx4.tests.around', { date: shortDate(date, today) })}` : '';
}

function failReason(line: Line): string {
  const r = line.reasons[0];
  return r?.message || t('rx4.card.notOnRx');
}

/** What each chosen line will do, in the spec's order (S-RX-04 §8, v1.1 §5). Names are as written. */
export function confirmGroups(data: Reconcile, choices: Choices, today: string): SummaryGroup[] {
  const groups: Record<string, SummaryGroup['lines']> = {};
  const add = (g: string, id: string, text: string) => (groups[g] ??= []).push({ id, text });
  const reminderSuffix = (c: Choice) => ` ${c.draft?.remindersOn ? t('rx4.d.line.reminderOn') : t('rx4.d.line.reminderOff')}`;
  const covered = coveredLines(choices);
  for (const id of openLineIds(data)) {
    const found = lineById(data, id);
    if (!found || covered.has(id)) continue;
    const c = choices[id];
    const line = found.line;
    if (!c) {
      if (found.kind === 'notReady') add('notReady', id, t('rx4.d.line.notReady', { name: lineTitle(line as Line), reason: failReason(line as Line) }));
      else if (found.kind === 'medicine') add('later', id, lineTitle(line as Line));
      else if (found.kind === 'change') add('later', id, (line as Change).medicineAsWritten);
      else add('later', id, (line as TestLine).title);
      continue;
    }
    const name = found.kind === 'change' ? (line as Change).medicineAsWritten : found.kind === 'test' ? (line as TestLine).title : lineTitle(line as Line);
    const start = c.draft ? (draftStart(c.draft) ?? today) : today;
    const sched = c.draft ? draftLine(c.draft) : '';
    const was = (() => {
      const cur = found.kind === 'medicine' ? primaryCourse(line as Line) : null;
      const text = cur?.schedule ? (cur.schedule.asNeeded ? t('rx4.card.nowWhenNeeded') : timesLine(cur.schedule.times)) : '';
      return text ? ` ${t('rx4.d.line.was', { was: text })}` : '';
    })();
    switch (c.decision) {
      case 'link':
        add('link', id, t('rx4.d.line.link', { name }));
        break;
      case 'track':
        if (c.draft?.how === 'whenNeeded') add('track', id, t('rx4.d.line.trackNeeded', { name }));
        else add('track', id, `${t('rx4.d.line.track', { name, schedule: sched, date: shortDate(start, today) })}${reminderSuffix(c)}`);
        break;
      case 'change':
        add('change', id, `${t('rx4.d.line.change', { name, schedule: sched, date: shortDate(start, today), was })}${reminderSuffix(c)}`);
        break;
      case 'restart':
        add('restart', id, `${t('rx4.d.line.restart', { name, schedule: sched, date: shortDate(start, today) })}${reminderSuffix(c)}`);
        break;
      case 'new_course':
        add('newCourse', id, `${t('rx4.d.line.newCourse', { name, schedule: sched, date: shortDate(start, today) })}${reminderSuffix(c)}`);
        break;
      case 'stop':
        add('stop', id, t('rx4.d.line.stop', { name, date: shortDate(c.fromDate ?? today, today) }));
        break;
      case 'pause':
        add('pause', id, t('rx4.d.line.pause', { name, date: shortDate(c.fromDate ?? today, today) }));
        break;
      case 'add_to_plan':
        add('plan', id, t('rx4.d.line.plan', { name, date: planDate(c.aroundDate, today), reminder: c.reminder ? ` ${t('rx4.d.line.planReminder')}` : '' }));
        break;
      case 'keep_existing':
        add('keep', id, name);
        break;
      case 'record_only':
        add('recordOnly', id, name);
        break;
      default:
        add('later', id, name);
    }
  }
  const spec: Array<[string, StringKey]> = [
    ['link', 'rx4.d.group.link'],
    ['track', 'rx4.d.group.track'],
    ['change', 'rx4.d.group.change'],
    ['restart', 'rx4.d.group.restart'],
    ['newCourse', 'rx4.d.group.newCourse'],
    ['stop', 'rx4.d.group.stop'],
    ['pause', 'rx4.d.group.pause'],
    ['plan', 'rx4.d.group.plan'],
    ['keep', 'rx4.d.group.keep'],
    ['recordOnly', 'rx4.d.group.recordOnly'],
    ['later', 'rx4.d.group.later'],
    ['notReady', 'rx4.d.group.notReady'],
  ];
  return spec.filter(([id]) => groups[id]?.length).map(([id, key]) => ({ id, title: t(key), lines: groups[id]! }));
}

// ---- After Confirm (S-RX-05): said exactly, read back from what the server answered ------------------------------

export interface ResultLine {
  id: string;
  group: 'medicines' | 'tests' | 'reminders';
  text: string;
  /** Reminder lines: the dose times, for the shared reminder-state line. */
  times?: string[];
}

export interface ResultView {
  lines: ResultLine[];
  /** A line that didn't finish: listed with Retry when it failed, or with Review Again when it was turned down. */
  failed: { lineId: string; name: string; what: string; retryable: boolean }[];
  /** Something about the person's medicines changed: a link, a start, a change, a stop or a pause. */
  medicinesChanged: boolean;
  /** The medicines changed while the person was choosing: nothing was overwritten, they reopen. */
  conflicts: string[];
  /** Left undecided, still open on the record. */
  later: string[];
  applied: number;
}

function codeText(code: string | undefined): string {
  const key = `rx4.r.code.${code ?? 'default'}` as StringKey;
  const text = t(key);
  return text === key ? t('rx4.r.code.default') : text;
}

/** Joins what the server said with what the person chose. A line that didn't apply is never worded as done. */
export function resultView(data: Reconcile, choices: Choices, results: LineResult[], today: string): ResultView {
  const out: ResultView = { lines: [], failed: [], medicinesChanged: false, conflicts: [], later: [], applied: 0 };
  for (const r of results) {
    const found = lineById(data, r.lineId);
    if (!found) continue;
    const c = choices[r.lineId];
    const name = found.kind === 'change' ? (found.line as Change).medicineAsWritten : found.kind === 'test' ? (found.line as TestLine).title : lineTitle(found.line as Line);
    if (r.status === 'conflict') {
      out.conflicts.push(r.lineId);
      continue;
    }
    if (r.status === 'rejected' || r.status === 'failed') {
      out.failed.push({ lineId: r.lineId, name, what: r.code !== 'DATE_TOO_EARLY' && r.code !== 'INSTRUCTIONS_DISAGREE' && r.message?.trim() ? r.message : codeText(r.code), retryable: r.status === 'failed' });
      continue;
    }
    // applied or unchanged
    if (SETTLED.has(r.decision) && r.decision !== 'add_to_plan') out.medicinesChanged = true;
    if (r.decision !== 'decide_later') out.applied += 1;
    const start = c?.draft ? (draftStart(c.draft) ?? today) : today;
    const sched = c?.draft ? draftLine(c.draft) : '';
    const add = (group: ResultLine['group'], text: string) => out.lines.push({ id: r.lineId, group, text });
    switch (r.decision) {
      case 'link':
        add('medicines', t('rx4.r.linked', { name }));
        break;
      case 'track':
        add('medicines', c?.draft?.how === 'whenNeeded' ? t('rx4.r.trackedNeeded', { name }) : t('rx4.r.tracked', { name, schedule: sched, date: shortDate(start, today) }));
        if (c?.draft?.remindersOn) out.lines.push({ id: `${r.lineId}-rem`, group: 'reminders', text: t('rx4.r.reminderSetting', { name, times: draftTimes(c.draft).map(clock).join(', ') }), times: draftTimes(c.draft) });
        break;
      case 'change':
        add('medicines', t('rx4.r.changed', { name, schedule: sched, date: shortDate(start, today) }));
        if (c?.draft?.remindersOn) out.lines.push({ id: `${r.lineId}-rem`, group: 'reminders', text: t('rx4.r.reminderSetting', { name, times: draftTimes(c.draft).map(clock).join(', ') }), times: draftTimes(c.draft) });
        break;
      case 'restart':
        add('medicines', t('rx4.r.restarted', { name, schedule: sched, date: shortDate(start, today) }));
        break;
      case 'new_course':
        add('medicines', t('rx4.r.newCourse', { name, schedule: sched, date: shortDate(start, today) }));
        break;
      case 'stop':
        add('medicines', t('rx4.r.stopped', { name, date: shortDate(c?.fromDate ?? today, today) }));
        break;
      case 'pause':
        add('medicines', t('rx4.r.paused', { name, date: shortDate(c?.fromDate ?? today, today) }));
        break;
      case 'keep_existing':
        add('medicines', t('rx4.r.kept', { name }));
        break;
      case 'record_only':
        add(found.kind === 'test' ? 'tests' : 'medicines', t('rx4.r.recordOnly', { name }));
        break;
      case 'decide_later':
        out.later.push(name);
        break;
      case 'add_to_plan':
        add('tests', t(r.alreadyPlanned ? 'rx4.r.alreadyPlanned' : 'rx4.r.planned', { title: name, date: planDate(c?.aroundDate, today) }));
        break;
      default:
        break;
    }
  }
  return out;
}

export function resultNeedsAttention(r: ConfirmResult): boolean {
  return !r.allApplied;
}

export type { Comparison };
