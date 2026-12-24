// M03 Schedule a Medicine or Supplement: the draft, what is missing on each page, and the request
// body. Pure. Nothing here invents a time (B1, D5): dose times and the from/to of "every few hours"
// start empty and are sent only when the person picked them. Strength and the amount are kept as
// written (D6); nothing is converted. Reminders start on for a medicine being scheduled (owner, 22 Dec 2026); a record-only entry has no
// schedule and so never reminds (rule 11).
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import type { Time24 } from '../../design/components/Inputs/time';
import { t, type StringKey } from '../../design/strings';
import type { CourseDetail, CreateCourseBody, StartCourseBody, FoodTiming, Kind, ScheduleInput } from '../../services/medicines/medicine-types';
import {
  addDays,
  clock,
  daysBetween,
  hhmm,
  isRealDate,
  isoToPartial,
  isoWeekday,
  parseDate,
  partialToIso,
  shortDate,
  weekdayName,
} from './medicineFormat';

export type HowOften = 'daily' | 'weekdays' | 'interval' | 'hours' | 'whenNeeded';
export type EndMode = 'untilStopped' | 'onDate' | 'duration';
export type DurationUnit = 'days' | 'weeks' | 'months';

export const FORMS = ['tablet', 'capsule', 'syrup', 'drops', 'inhaler', 'injection', 'cream', 'sachet', 'powder', 'other'] as const;
export type FormKey = (typeof FORMS)[number];
export const UNITS = ['tablet', 'capsule', 'mL', 'drops', 'puffs', 'units', 'sachet', 'scoop', 'g', 'pills', 'spoon'] as const;
export type UnitKey = (typeof UNITS)[number];
export const SPECIALS = ['crush', 'tongue', 'shake', 'water'] as const;
export type SpecialKey = (typeof SPECIALS)[number];

/** The unit a form preselects (owner, 22 Dec 2026). Only a starting point; the person can change it. */
const FORM_UNIT: Record<FormKey, UnitKey | null> = {
  tablet: 'tablet',
  capsule: 'capsule',
  syrup: 'mL',
  drops: 'drops',
  inhaler: 'puffs',
  injection: 'units',
  cream: 'g',
  sachet: 'sachet',
  powder: 'sachet',
  other: null,
};
export function unitForForm(form: FormKey | null): UnitKey | null {
  return form ? FORM_UNIT[form] : null;
}

/** The units offered first for a form. All of them when the form says nothing. */
const FORM_CHOICES: Partial<Record<FormKey, UnitKey[]>> = {
  tablet: ['tablet'],
  capsule: ['capsule'],
  syrup: ['mL', 'spoon'],
  drops: ['drops'],
  inhaler: ['puffs'],
  injection: ['units', 'mL'],
  cream: ['g'],
  sachet: ['sachet'],
  powder: ['sachet', 'scoop', 'g'],
};
export function unitChoicesForForm(form: FormKey | null): readonly UnitKey[] {
  return (form ? FORM_CHOICES[form] : undefined) ?? UNITS;
}

/** The unit after the form changes: the new form's own, unless the person had picked a different one by hand. */
export function unitAfterForm(unit: UnitKey | null, was: FormKey | null, next: FormKey): UnitKey | null {
  return unit === null || unit === unitForForm(was) ? unitForForm(next) : unit;
}

export interface ScheduleDraft {
  kind: Kind | null;
  name: string;
  strength: string;
  form: FormKey | null;
  amount: string;
  /** Preselected from the form (owner, 22 Dec 2026); null when the form says nothing and none was picked. */
  unit: UnitKey | null;
  how: HowOften;
  weekdays: number[];
  intervalDays: number;
  everyHours: number;
  hoursFrom: Time24 | null;
  hoursTo: Time24 | null;
  /** Empty slots stay null until the person picks (never pre-filled). */
  times: (Time24 | null)[];
  /**
   * Phase 8 D14: an optional amount for each time, as typed, kept in step with `times` (same index). Empty means the
   * medicine's own amount applies. Never parsed or converted, never pre-filled with a guess.
   */
  amounts: string[];
  food: FoodTiming | null;
  specials: SpecialKey[];
  specialText: string;
  start: PartialDate | null;
  endMode: EndMode;
  endDate: PartialDate | null;
  durationN: string;
  durationUnit: DurationUnit;
  notes: string;
  /** The person's reminders switch (`remindersOn` on the schedule). On by default for a scheduled medicine. */
  remindersOn: boolean;
}

export function emptyDraft(today: string): ScheduleDraft {
  return {
    kind: null,
    name: '',
    strength: '',
    form: null,
    amount: '',
    unit: null,
    how: 'daily',
    weekdays: [],
    intervalDays: 2,
    everyHours: 6,
    hoursFrom: null,
    hoursTo: null,
    times: [null],
    amounts: [''],
    food: null,
    specials: [],
    specialText: '',
    start: isoToPartial(today),
    endMode: 'untilStopped',
    endDate: null,
    durationN: '',
    durationUnit: 'days',
    notes: '',
    remindersOn: true,
  };
}

/** A draft from an existing course, for Edit Schedule and Start a New Course: details and times, as stored. */
export function draftFromCourse(c: CourseDetail, today: string): ScheduleDraft {
  const d = emptyDraft(today);
  d.kind = c.kind;
  d.name = c.nameAsWritten;
  d.strength = c.strength ?? '';
  d.food = c.foodTiming;
  d.notes = c.notes ?? '';
  d.specialText = c.instructions ?? '';
  const amount = /^(\S+)\s+(.+)$/.exec(c.amountPerDose ?? '');
  if (amount) {
    d.amount = amount[1] as string;
    const unit = UNITS.find((u) => u === amount[2]);
    if (unit) d.unit = unit;
    // A unit this form doesn't list stays inside the text, as stored.
    else d.amount = (c.amountPerDose ?? '').trim();
  } else if (c.amountPerDose) {
    d.amount = c.amountPerDose;
  }
  const s = c.schedule;
  if (s) {
    d.remindersOn = s.remindersOn;
    if (s.asNeeded) d.how = 'whenNeeded';
    else if (s.everyHours) {
      d.how = 'hours';
      d.everyHours = s.everyHours.hours;
      d.hoursFrom = toTime(s.everyHours.from);
      d.hoursTo = toTime(s.everyHours.to);
    } else if (s.intervalDays) {
      d.how = 'interval';
      d.intervalDays = s.intervalDays;
      d.times = s.times.map(toTime);
      d.amounts = amountsFor(s.times, s.amounts);
    } else if (s.days.length > 0) {
      d.how = 'weekdays';
      d.weekdays = [...s.days];
      d.times = s.times.map(toTime);
      d.amounts = amountsFor(s.times, s.amounts);
    } else {
      d.how = 'daily';
      d.times = s.times.length > 0 ? s.times.map(toTime) : [null];
      d.amounts = s.times.length > 0 ? amountsFor(s.times, s.amounts) : [''];
    }
  }
  return d;
}

/** The stored amount for each time, in the order of the times; '' where none was typed. */
function amountsFor(times: string[], stored: Record<string, string> | undefined): string[] {
  return times.map((tm) => stored?.[tm] ?? '');
}

/** One amount per time slot, however the draft's times were changed: padded with '' or cut to the number of times. */
export function amountAt(d: Pick<ScheduleDraft, 'amounts'>, i: number): string {
  return d.amounts[i] ?? '';
}

/** Patches for the time slots, so each time keeps its own amount when slots are added or removed. */
export function withAddedSlot(d: Pick<ScheduleDraft, 'times' | 'amounts'>): Pick<ScheduleDraft, 'times' | 'amounts'> {
  return { times: [...d.times, null], amounts: [...d.times.map((_, j) => amountAt(d, j)), ''] };
}
export function withoutSlot(d: Pick<ScheduleDraft, 'times' | 'amounts'>, i: number): Pick<ScheduleDraft, 'times' | 'amounts'> {
  return { times: d.times.filter((_, j) => j !== i), amounts: d.times.map((_, j) => amountAt(d, j)).filter((_, j) => j !== i) };
}
export function withAmount(d: Pick<ScheduleDraft, 'times' | 'amounts'>, i: number, value: string): string[] {
  return d.times.map((_, j) => (j === i ? value : amountAt(d, j)));
}

function toTime(v: string): Time24 | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v);
  if (!m) return null;
  return { hour: Number(m[1]) === 24 ? 24 : Number(m[1]), minute: Number(m[2]) };
}

export function timeToHhmm(v: Time24): string {
  return hhmm(v.hour, v.minute);
}

/** "From" 12:00 AM is 00:00; a "to" of 12:00 AM means the midnight ending the day: '24:00' (api.md). */
export function hoursToValue(v: Time24): string {
  return v.hour === 0 && v.minute === 0 ? '24:00' : timeToHhmm(v);
}

// ---- Amount ----------------------------------------------------------------------------------

/** Where each script's digit 0 sits: Arabic-Indic, Persian, Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam, full width. */
const DIGIT_ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xff10];

/**
 * What a phone keyboard can put around or inside a number without the person meaning anything by it: digits of another
 * script or width, full-width punctuation, invisible marks and odd spaces. The number is the same; nothing is converted.
 */
export function normalizeAmount(raw: string): string {
  return raw
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, ' ')
    .replace(/\p{Nd}/gu, (d) => {
      const code = d.codePointAt(0) as number;
      const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9);
      return zero === undefined ? d : String(code - zero);
    })
    .replace(/[\uFF0E]/g, '.')
    .replace(/[\uFF0C\u066B]/g, ',')
    .replace(/[\uFF0F\u2044]/g, '/')
    .trim();
}

/** "1", "½", "1½", "0.5", ".5", "1,5", "1/2", "1 1/2": what a person writes for an amount. */
/** "0", "0.0", "0/2 tablet": the number at the start is nothing (T03-05). */
function isZeroAmount(v: string): boolean {
  const number = /^[\d.,\s/½¼¾⅓⅔]+/.exec(v)?.[0] ?? '';
  if (/[½¼¾⅓⅔]/.test(number)) return false;
  const top = number.trim().split('/')[0] ?? '';
  return /\d/.test(top) && !/[1-9]/.test(top);
}

export function amountIsValid(raw: string): boolean {
  const v = normalizeAmount(raw);
  if (v.length === 0 || v.length > 12 || isZeroAmount(v)) return false;
  return /^(\d+([.,]\d*)?|[.,]\d+|\d*\s?[½¼¾⅓⅔]|(\d+\s)?\d+\/\d+)$/.test(v);
}

/** A number and then words, as a person writes it with the unit inside: "1 tablet", "5 mL", "½ tab". */
const AMOUNT_WITH_UNIT = /^(\d+([.,]\d+)?|\d*\s?[½¼¾⅓⅔]|\d+\/\d+)\s*\p{L}[\p{L}\s./-]{0,30}$/u;

function carriesUnit(v: string): boolean {
  return v.length <= 40 && AMOUNT_WITH_UNIT.test(v) && !isZeroAmount(v);
}

export function amountText(d: Pick<ScheduleDraft, 'amount' | 'unit'>): string {
  const v = normalizeAmount(d.amount);
  // A unit the person wrote with the number wins over the chip, so it is never written twice.
  return d.unit && !carriesUnit(v) ? `${v} ${unitLabel(d.unit)}` : v;
}

/**
 * Whether the amount can be saved: a number with a unit chosen, or the amount text carrying its own ("1 tablet").
 * A bare "1" with no unit anywhere is never given a guessed one (rule 13).
 */
export function amountOk(d: Pick<ScheduleDraft, 'amount' | 'unit'>): boolean {
  const v = normalizeAmount(d.amount);
  return carriesUnit(v) || (d.unit !== null && amountIsValid(v));
}

/** A good number that only lacks a unit: the screen asks for the unit, not for another number. */
export function amountNeedsUnit(d: Pick<ScheduleDraft, 'amount' | 'unit'>): boolean {
  return d.unit === null && amountIsValid(d.amount);
}

export function unitLabel(u: UnitKey): string {
  return t(`med.unit.${u}` as StringKey);
}

// ---- Instructions --------------------------------------------------------------------------------

/** The chosen special-instruction chips and the free text, as written, joined into one line. */
export function instructionsText(d: Pick<ScheduleDraft, 'specials' | 'specialText'>): string {
  const chips = SPECIALS.filter((s) => d.specials.includes(s)).map((s) => t(`med.m03.special.${s}` as StringKey));
  const own = d.specialText.trim();
  return [...chips, ...(own ? [own] : [])].join('; ');
}

// ---- End date ---------------------------------------------------------------------------------

export function addMonths(date: string, n: number): string {
  const p = parseDate(date);
  if (!p) return date;
  const total = p.m - 1 + n;
  const y = p.y + Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(p.d, last))).toISOString().slice(0, 10);
}

/** "For N days/weeks/months": the course runs N units from the start, so it ends on the last day of them. */
export function durationEnd(start: string, n: number, unit: DurationUnit): string {
  if (unit === 'days') return addDays(start, n - 1);
  if (unit === 'weeks') return addDays(start, n * 7 - 1);
  return addDays(addMonths(start, n), -1);
}

export function endIso(d: ScheduleDraft): string | null {
  if (d.endMode === 'untilStopped') return null;
  if (d.endMode === 'onDate') return partialToIso(d.endDate);
  const n = Number(d.durationN);
  const start = partialToIso(d.start);
  if (!start || !Number.isInteger(n) || n < 1 || n > 999) return null;
  return durationEnd(start, n, d.durationUnit);
}

// ---- Page checks -------------------------------------------------------------------------------

export type MissingKey =
  | 'kind'
  | 'name'
  | 'amount'
  | 'unit'
  | 'times'
  | 'days'
  | 'hours'
  | 'start'
  | 'startPast'
  | 'end'
  | 'endBeforeStart'
  | null;

export function page1Missing(d: ScheduleDraft, needsAmount = true): MissingKey {
  if (d.kind === null) return 'kind';
  if (d.name.trim() === '') return 'name';
  if (needsAmount && !amountOk(d)) return amountNeedsUnit(d) ? 'unit' : 'amount';
  return null;
}

export function page1Ready(d: ScheduleDraft): boolean {
  return page1Missing(d) === null;
}

export function page2Missing(d: ScheduleDraft, today: string, opts: { pastStartAllowed?: boolean } = {}): MissingKey {
  const start = partialToIso(d.start);
  if (!start || !isRealDate(start)) return 'start';
  if (!opts.pastStartAllowed && start < today) return 'startPast';
  if (d.how === 'whenNeeded') return null;
  if (d.how === 'hours') {
    if (!d.hoursFrom || !d.hoursTo) return 'hours';
    if (hoursTimes(d) === null) return 'hours';
  } else {
    if (d.times.length === 0 || d.times.some((x) => x === null)) return 'times';
    if (new Set(d.times.map((x) => timeToHhmm(x as Time24))).size !== d.times.length) return 'times';
    if (d.how === 'weekdays' && d.weekdays.length === 0) return 'days';
  }
  if (d.endMode !== 'untilStopped') {
    const end = endIso(d);
    if (!end || !isRealDate(end)) return 'end';
    if (end < start) return 'endBeforeStart';
    if (end < today) return 'end';
  }
  return null;
}

export function missingText(key: MissingKey): string | null {
  switch (key) {
    case null:
      return null;
    case 'kind':
      return t('med.m03.missing.kind');
    case 'name':
    case 'amount':
      return t('med.m03.missing.p1');
    case 'unit':
      return t('med.m03.missing.unit');
    case 'times':
      return t('med.m03.missing.p2times');
    case 'days':
      return t('med.m03.missing.p2days');
    case 'hours':
      return t('med.m03.missing.p2hours');
    case 'start':
    case 'startPast':
      return t('med.m03.missing.p2start');
    case 'end':
    case 'endBeforeStart':
      return t('med.m03.missing.p2end');
    default: {
      const unhandled: never = key;
      return unhandled;
    }
  }
}

// ---- Every few hours -------------------------------------------------------------------------------

/**
 * The doses a day of "every N hours from–to" makes, worked out the way the server does (api.md):
 * 6:00 AM to 12:00 AM every 6 hours is 06:00, 12:00, 18:00, 24:00. Null when from/to are missing, the
 * range is empty, or it would make more than 24 doses a day. Only for the example line.
 */
export function hoursTimes(d: Pick<ScheduleDraft, 'everyHours' | 'hoursFrom' | 'hoursTo'>): string[] | null {
  if (!d.hoursFrom || !d.hoursTo) return null;
  const from = d.hoursFrom.hour * 60 + d.hoursFrom.minute;
  const to = d.hoursTo.hour === 0 && d.hoursTo.minute === 0 ? 24 * 60 : d.hoursTo.hour * 60 + d.hoursTo.minute;
  if (to <= from || d.everyHours < 1) return null;
  const out: string[] = [];
  for (let m = from; m <= to; m += d.everyHours * 60) out.push(hhmm(Math.floor(m / 60), m % 60));
  return out.length > 24 ? null : out;
}

/** The dose times a draft would ring at, 'HH:mm', sorted. Every-few-hours uses the times worked out from from/to. */
export function scheduleTimesOf(d: ScheduleDraft): string[] {
  if (d.how === 'whenNeeded') return [];
  if (d.how === 'hours') return hoursTimes(d) ?? [];
  return d.times.filter((x): x is Time24 => x !== null).map(timeToHhmm).sort();
}

export interface PreviewDose {
  date: string;
  time: string;
}

/**
 * The next doses this draft would create, from the start date (never before `today`): every day, the chosen days of the
 * week, or a dose day every N days counted from the start (api.md: the cadence counts from startDate). Empty when the
 * draft is not complete enough to say, so a preview never guesses (rule 13).
 */
export function nextDoses(d: ScheduleDraft, today: string, count = 3): PreviewDose[] {
  const start = partialToIso(d.start);
  const times = scheduleTimesOf(d);
  if (!start || !isRealDate(start) || times.length === 0 || d.how === 'whenNeeded') return [];
  if (d.how === 'weekdays' && d.weekdays.length === 0) return [];
  const end = endIso(d);
  const out: PreviewDose[] = [];
  for (let i = 0; i < 800 && out.length < count; i += 1) {
    const date = addDays(start, i);
    if (end && date > end) break;
    if (date < today) continue;
    if (d.how === 'weekdays' && !d.weekdays.includes(isoWeekday(date))) continue;
    if (d.how === 'interval' && i % Math.max(2, d.intervalDays) !== 0) continue;
    for (const time of times) {
      if (out.length < count) out.push({ date, time });
    }
  }
  return out;
}

// ---- The request ---------------------------------------------------------------------------------

export function scheduleInput(d: ScheduleDraft, timeZone: string): ScheduleInput {
  const start = partialToIso(d.start) ?? undefined;
  if (d.how === 'whenNeeded') return { asNeeded: true, startDate: start, timeZone, remindersOn: false };
  const end = endIso(d);
  const base: ScheduleInput = { startDate: start, endDate: end, timeZone, remindersOn: d.remindersOn };
  if (d.how === 'hours') {
    return {
      ...base,
      everyHours: {
        hours: d.everyHours,
        from: timeToHhmm(d.hoursFrom as Time24),
        to: hoursToValue(d.hoursTo as Time24),
      },
    };
  }
  const times = (d.times.filter((x): x is Time24 => x !== null).map(timeToHhmm)).sort();
  const amounts = amountsMap(d);
  const withAmounts = amounts ? { ...base, times, amounts } : { ...base, times };
  if (d.how === 'weekdays') return { ...withAmounts, days: [...d.weekdays].sort() };
  if (d.how === 'interval') return { ...withAmounts, intervalDays: d.intervalDays };
  return withAmounts;
}

/**
 * `schedule.amounts`: only for times the person picked and typed an amount for (as typed, trimmed, 100 characters at
 * most). Undefined when none, and never for every-few-hours or when-needed schedules (the server refuses it). A blank
 * amount is "not given": the medicine's own amount applies, and nothing is filled in.
 */
export function amountsMap(d: Pick<ScheduleDraft, 'how' | 'times' | 'amounts'>): Record<string, string> | undefined {
  if (d.how === 'hours' || d.how === 'whenNeeded') return undefined;
  const out: Record<string, string> = {};
  d.times.forEach((tm, i) => {
    const v = amountAt(d, i).trim().slice(0, 100);
    if (tm !== null && v !== '') out[timeToHhmm(tm)] = v;
  });
  return Object.keys(out).length > 0 ? out : undefined;
}

function blankToNull(s: string): string | null {
  const v = s.trim();
  return v === '' ? null : v;
}

/** POST /courses body. Name and strength go as typed (D6); notes are the only "additional detail" the API takes. */
export function createBody(d: ScheduleDraft, timeZone: string): CreateCourseBody {
  const instructions = instructionsText(d);
  return {
    kind: d.kind as Kind,
    nameAsWritten: d.name.trim(),
    strength: blankToNull(d.strength),
    form: d.form ? t(`med.form.${d.form}` as StringKey) : null,
    amountPerDose: d.how === 'whenNeeded' && !amountOk(d) ? null : amountText(d),
    foodTiming: d.food,
    instructions: instructions === '' ? null : instructions,
    notes: blankToNull(d.notes),
    schedule: scheduleInput(d, timeZone),
  };
}

/** Whether the person has typed anything worth a "Discard this medicine?" question. */
export function draftIsDirty(d: ScheduleDraft, today: string): boolean {
  const e = emptyDraft(today);
  return (
    d.kind !== null ||
    d.name !== '' ||
    d.strength !== '' ||
    d.form !== null ||
    d.amount !== '' ||
    d.unit !== null ||
    d.times.some((x) => x !== null) ||
    d.amounts.some((a) => a !== '') ||
    d.food !== null ||
    d.specials.length > 0 ||
    d.specialText !== '' ||
    d.notes !== '' ||
    d.remindersOn !== e.remindersOn ||
    d.how !== e.how ||
    d.endMode !== e.endMode
  );
}

// ---- Words for the sheets and the review page -------------------------------------------------------

export function howOftenValue(d: ScheduleDraft): string {
  switch (d.how) {
    case 'daily':
      return t('med.m03.often.daily');
    case 'weekdays':
      return d.weekdays.length === 0
        ? t('med.m03.often.weekdays')
        : t('med.m03.often.weekdaysValue', { days: [...d.weekdays].sort().map(weekdayName).join(', ') });
    case 'interval':
      return t('med.m03.often.intervalValue', { n: d.intervalDays });
    case 'hours':
      return d.hoursFrom && d.hoursTo
        ? t('med.m03.often.hoursValue', {
            n: d.everyHours,
            from: clock(timeToHhmm(d.hoursFrom)),
            to: clock(hoursToValue(d.hoursTo)),
          })
        : t('med.m03.often.hours');
    case 'whenNeeded':
      return t('med.m03.often.whenNeeded');
    default: {
      const unhandled: never = d.how;
      return unhandled;
    }
  }
}

export function timesValue(d: ScheduleDraft): string {
  if (d.how === 'whenNeeded') return t('med.m03.sum.timeUnknown');
  const list = d.how === 'hours' ? (hoursTimes(d) ?? []) : d.times.filter((x): x is Time24 => x !== null).map(timeToHhmm).sort();
  const amounts = amountsMap(d);
  // An amount typed for a time is shown beside it exactly as typed.
  return list.map((x) => (amounts?.[x] ? `${clock(x)} (${amounts[x]})` : clock(x))).join(' · ');
}

export function endValue(d: ScheduleDraft, today: string): string {
  if (d.how === 'whenNeeded' || d.endMode === 'untilStopped') return t('med.m03.end.untilStopped');
  const end = endIso(d);
  if (!end) return t('med.m03.end.untilStopped');
  return d.endMode === 'duration'
    ? t('med.m03.end.durationValue', { n: d.durationN, unit: t(`med.m03.end.${d.durationUnit}` as StringKey), date: shortDate(end, today) })
    : t('med.m03.end.endsOn', { date: shortDate(end, today) });
}

export function startEndValue(d: ScheduleDraft, today: string): string {
  const start = partialToIso(d.start);
  const startText = start ? (start === today ? t('med.when.today') : shortDate(start, today)) : '';
  const endText = d.how === 'whenNeeded' ? '' : ` · ${endValue(d, today)}`;
  return `${startText}${endText}`;
}

export { daysBetween };

/**
 * The POST /courses/:id/start body (Start Taking): the schedule the person set up, and nothing else of the course.
 * The name and the kind are never sent (the server refuses them). Times are only what the person picked.
 */
export function startBody(d: ScheduleDraft, timeZone: string): StartCourseBody {
  return { schedule: scheduleInput(d, timeZone) };
}

// ---- M03: adding a time to the medicine the person already takes ---------------------------------------------

export type AddTimeBlock = 'cadence' | 'noTimes' | 'sameTimes';

/**
 * The existing course's schedule with the new draft's times added (PUT /courses/:id/schedule). Only when both repeat the
 * same way on fixed times: a different cadence is a different medicine plan, and is never merged silently. The existing
 * end date, reminders switch and per-time amounts stay as they are; a new time keeps its own amount when that differs
 * from the existing medicine's.
 */
export function mergeNewTimes(existing: CourseDetail, d: ScheduleDraft, today: string, timeZone: string): { ok: true; input: ScheduleInput } | { ok: false; reason: AddTimeBlock } {
  const ex = draftFromCourse(existing, today);
  const fixed = (h: HowOften) => h === 'daily' || h === 'weekdays' || h === 'interval';
  const sameDays = [...ex.weekdays].sort().join() === [...d.weekdays].sort().join();
  if (!existing.schedule || !fixed(ex.how) || ex.how !== d.how || !sameDays || (d.how === 'interval' && ex.intervalDays !== d.intervalDays)) return { ok: false, reason: 'cadence' };
  const wanted = d.times.map((tm, i) => ({ tm, i })).filter((x): x is { tm: Time24; i: number } => x.tm !== null);
  if (wanted.length === 0) return { ok: false, reason: 'noTimes' };
  const have = ex.times.map((tm, i) => ({ tm, a: amountAt(ex, i) })).filter((x): x is { tm: Time24; a: string } => x.tm !== null);
  const keys = new Set(have.map((x) => timeToHhmm(x.tm)));
  const ownAmount = amountText(d);
  const added = wanted
    .filter((x) => !keys.has(timeToHhmm(x.tm)))
    .map((x) => ({ tm: x.tm, a: amountAt(d, x.i).trim() || (ownAmount !== '' && ownAmount !== (existing.amountPerDose ?? '').trim() ? ownAmount : '') }));
  if (added.length === 0) return { ok: false, reason: 'sameTimes' };
  const all = [...have, ...added];
  ex.times = all.map((x) => x.tm);
  ex.amounts = all.map((x) => x.a);
  return { ok: true, input: { ...scheduleInput(ex, timeZone), endDate: existing.schedule.endDate ?? undefined } };
}
