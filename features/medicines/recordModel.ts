// M04 Record a Medicine Taken: the draft, its checks and the request body. Pure.
// A recorded medicine is never in the future, never invents a time, and "approximate" stays
// approximate (rule 13). It makes no schedule, no reminder and nothing on Today.
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import type { Time24 } from '../../design/components/Inputs/time';
import { t, type StringKey } from '../../design/strings';
import type { Course, Kind, RecordMedicineBody, RecordWhen } from '../../services/medicines/medicine-types';
import { dateInZone, daysBetween, hhmm, hhmmInZone, isRealDate, partialToIso, shortDate } from './medicineFormat';
import type { FormKey, UnitKey } from './scheduleModel';
import { amountOk, amountText, FORMS, UNITS } from './scheduleModel';

export type HowLong = 'once' | 'fewDays' | 'longer';
export type ApproxLabel = 'today' | 'yesterday' | 'this_week' | 'about_2_weeks_ago' | 'this_month' | 'earlier';
export const APPROX_LABELS: ApproxLabel[] = ['today', 'yesterday', 'this_week', 'about_2_weeks_ago', 'this_month', 'earlier'];
export type SuggestedBy = 'MYSELF' | 'DOCTOR' | 'PHARMACIST' | 'FAMILY_FRIEND';
export const SUGGESTED_BY: SuggestedBy[] = ['MYSELF', 'DOCTOR', 'PHARMACIST', 'FAMILY_FRIEND'];

export interface RecordDraft {
  kind: Kind | null;
  name: string;
  how: HowLong | null;
  // Once
  date: PartialDate | null;
  time: Time24 | null;
  notSure: boolean;
  approx: ApproxLabel | null;
  /** 'Earlier': the month and year. */
  earlierMonth: PartialDate | null;
  // A few days
  from: PartialDate | null;
  to: PartialDate | null;
  timesPerDay: 1 | 2 | 3 | 4 | null;
  // A longer period (month and year)
  fromMonth: PartialDate | null;
  toMonth: PartialDate | null;
  periodApprox: boolean;
  strength: string;
  amount: string;
  unit: UnitKey | null;
  takenFor: string;
  felt: string;
  suggestedBy: SuggestedBy | null;
  form: FormKey | null;
  route: string;
  notes: string;
}

export function emptyRecord(): RecordDraft {
  return {
    kind: null,
    name: '',
    how: null,
    date: null,
    time: null,
    notSure: false,
    approx: null,
    earlierMonth: null,
    from: null,
    to: null,
    timesPerDay: null,
    fromMonth: null,
    toMonth: null,
    periodApprox: false,
    strength: '',
    amount: '',
    unit: null,
    takenFor: '',
    felt: '',
    suggestedBy: null,
    form: null,
    route: '',
    notes: '',
  };
}

/** I Took This / Record Another Dose: name, strength, form and amount from the earlier entry; the date stays empty. */
export function recordFromCourse(c: Pick<Course, 'kind' | 'nameAsWritten' | 'strength' | 'form' | 'amountPerDose'>): RecordDraft {
  const d = emptyRecord();
  d.kind = c.kind;
  d.name = c.nameAsWritten;
  d.strength = c.strength ?? '';
  const form = FORMS.find((f) => t(`med.form.${f}` as StringKey) === c.form);
  d.form = form ?? null;
  const amount = /^(\S+)\s+(.+)$/.exec(c.amountPerDose ?? '');
  if (amount) {
    const unit = UNITS.find((u) => u === amount[2]);
    if (unit) {
      d.amount = amount[1] as string;
      d.unit = unit;
    } else d.amount = (c.amountPerDose ?? '').trim();
  } else if (c.amountPerDose) d.amount = c.amountPerDose;
  return d;
}

const monthIso = (p: PartialDate | null): string | null =>
  p && p.month !== undefined ? `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}` : null;

export type RecordIssue =
  | 'kind'
  | 'name'
  | 'how'
  | 'when'
  | 'future'
  | 'range'
  | 'tooLong'
  | 'amount'
  | null;

/** The first thing that stops Save. `nowMs` and `tz` decide what "future" means. */
export function recordIssue(d: RecordDraft, nowMs: number, tz: string): RecordIssue {
  if (d.kind === null) return 'kind';
  if (d.name.trim() === '') return 'name';
  if (d.how === null) return 'how';
  const today = dateInZone(nowMs, tz);
  if (d.amount.trim() !== '' && !amountOk(d)) return 'amount';
  if (d.how === 'once') {
    if (d.notSure) {
      if (d.approx === null) return 'when';
      if (d.approx === 'earlier') {
        const m = monthIso(d.earlierMonth);
        if (!m || !isRealDate(`${m}-01`)) return 'when';
        if (`${m}-01` > today) return 'future';
      }
      return null;
    }
    const date = partialToIso(d.date);
    if (!date || !isRealDate(date) || !d.time) return 'when';
    if (date > today) return 'future';
    if (date === today && d.time.hour * 60 + d.time.minute > minutesNow(nowMs, tz) + 2) return 'future';
    return null;
  }
  if (d.how === 'fewDays') {
    const from = partialToIso(d.from);
    const to = partialToIso(d.to);
    if (!from || !to || !isRealDate(from) || !isRealDate(to) || d.timesPerDay === null) return 'when';
    if (to < from) return 'range';
    if (to > today) return 'future';
    if (daysBetween(from, to) + 1 > 31) return 'tooLong';
    return null;
  }
  const f = monthIso(d.fromMonth);
  const to = monthIso(d.toMonth);
  if (!f || !to || !isRealDate(`${f}-01`) || !isRealDate(`${to}-01`)) return 'when';
  if (to < f) return 'range';
  if (`${to}-01` > today) return 'future';
  return null;
}

function minutesNow(nowMs: number, tz: string): number {
  const [h, m] = hhmmInZone(nowMs, tz).split(':').map(Number);
  return (h as number) * 60 + (m as number);
}

export function recordMissingText(issue: RecordIssue): string | null {
  switch (issue) {
    case null:
      return null;
    case 'future':
      return t('med.m04.future');
    case 'range':
      return t('med.m04.rangeOrder');
    case 'tooLong':
      return t('med.m04.fewDaysTooLong');
    case 'amount':
      return t('med.f.amountInvalid');
    case 'kind':
    case 'name':
    case 'how':
    case 'when':
      return t('med.m04.missing');
    default: {
      const unhandled: never = issue;
      return unhandled;
    }
  }
}

export function recordWhen(d: RecordDraft): RecordWhen {
  if (d.how === 'once') {
    if (d.notSure) {
      const label = d.approx as ApproxLabel;
      return label === 'earlier'
        ? { type: 'once', approximate: { label, month: monthIso(d.earlierMonth) as string } }
        : { type: 'once', approximate: { label } };
    }
    const t24 = d.time as Time24;
    return { type: 'once', date: partialToIso(d.date) as string, time: hhmm(t24.hour, t24.minute) };
  }
  if (d.how === 'fewDays') {
    return { type: 'few_days', from: partialToIso(d.from) as string, to: partialToIso(d.to) as string, timesPerDay: d.timesPerDay as 1 | 2 | 3 | 4 };
  }
  return {
    type: 'period',
    fromMonth: monthIso(d.fromMonth) as string,
    toMonth: monthIso(d.toMonth) as string,
    ...(d.periodApprox ? { approximate: true } : {}),
  };
}

function blankToNull(s: string): string | null {
  const v = s.trim();
  return v === '' ? null : v;
}

/** POST /medicine-records body. Never carries a patient id, a source or a status. */
export function recordBody(d: RecordDraft, timeZone: string): RecordMedicineBody {
  // "How you felt" has its own place only in the notes: it is the person's words, kept as written.
  const notes = [d.notes.trim(), d.felt.trim()].filter((x) => x !== '').join('\n');
  return {
    kind: d.kind as Kind,
    nameAsWritten: d.name.trim(),
    strength: blankToNull(d.strength),
    form: d.form ? t(`med.form.${d.form}` as StringKey) : null,
    amountPerDose: amountOk(d) ? amountText(d) : null,
    takenFor: blankToNull(d.takenFor),
    suggestedBy: d.suggestedBy,
    route: blankToNull(d.route),
    systemOfMedicine: null,
    notes: notes === '' ? null : notes,
    timeZone,
    when: recordWhen(d),
  };
}

export function recordIsDirty(d: RecordDraft): boolean {
  const e = emptyRecord();
  return (Object.keys(e) as (keyof RecordDraft)[]).some((k) => JSON.stringify(d[k]) !== JSON.stringify(e[k]));
}

/** "Saves 3 doses": the doses a few-days range makes (api.md: one entry per dose). */
export function fewDaysCount(d: RecordDraft): number | null {
  const from = partialToIso(d.from);
  const to = partialToIso(d.to);
  if (!from || !to || !isRealDate(from) || !isRealDate(to) || to < from || d.timesPerDay === null) return null;
  return (daysBetween(from, to) + 1) * d.timesPerDay;
}

/** The "when" words in the saved toast: "last night" is not guessed; it says the date the person gave. */
export function savedWhen(d: RecordDraft, today: string): string {
  if (d.how === 'once') {
    if (d.notSure) {
      return t('med.m04.savedApprox', { label: t(`med.m04.approx.${d.approx}` as StringKey).toLowerCase() });
    }
    const date = partialToIso(d.date) as string;
    const t24 = d.time as Time24;
    return t('med.m04.savedExact', { date: date === today ? t('med.when.today') : shortDate(date, today), time: hhmmLabel(t24) });
  }
  if (d.how === 'fewDays') {
    return t('med.m04.savedFew', { from: shortDate(partialToIso(d.from) as string, today), to: shortDate(partialToIso(d.to) as string, today) });
  }
  return t('med.m04.savedPeriod', { from: monthLabel(d.fromMonth), to: monthLabel(d.toMonth) });
}

function monthLabel(p: PartialDate | null): string {
  if (!p || p.month === undefined) return '';
  return `${t(`month.${p.month}` as StringKey)} ${p.year}`;
}

function hhmmLabel(v: Time24): string {
  const am = v.hour < 12;
  const h = v.hour % 12 === 0 ? 12 : v.hour % 12;
  return `${h}:${String(v.minute).padStart(2, '0')} ${am ? t('time.am') : t('time.pm')}`;
}

/** A same-name course for the information line (M04 §4.1, M03 duplicate check): exact name, any status. */
export function sameNameCourse(courses: readonly Course[], name: string): Course | null {
  const n = name.trim().toLowerCase();
  if (n === '') return null;
  return courses.find((c) => c.nameAsWritten.trim().toLowerCase() === n) ?? null;
}

function norm(v: string | null | undefined): string {
  return (v ?? '').toLowerCase().replace(/\s+/g, '');
}

/**
 * M03 (release review): an ACTIVE course that is the same medicine as the one being added: the same name, form and
 * strength, each compared as written without case or spaces. A missing form or strength matches only a missing one:
 * "500 mg" is never assumed to be the same as "no strength given".
 */
export function sameMedicineCourse(courses: readonly Course[], d: { name: string; form: string | null; strength: string | null }): Course | null {
  const n = norm(d.name);
  if (n === '') return null;
  return courses.find((c) => c.status === 'ACTIVE' && norm(c.nameAsWritten) === n && norm(c.form) === norm(d.form) && norm(c.strength) === norm(d.strength)) ?? null;
}
