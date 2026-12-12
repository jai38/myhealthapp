// Pure rules for Health Measurements (HM-01 v1.3.3, Plan v2 Phase 9 T9). No React, no I/O.
//
// Rules this file keeps:
// - Values and units are shown exactly as stored. Nothing is converted, rounded or reworded (D9, D21).
// - The wording of a check is "Check this number." Never high, low or normal (HM-01 §6, AT-HM-08).
// - A time in the future is clamped to now (AT-HM-09).
// - Numbers go to the server as strings, to keep trailing zeros.
import { t, type StringKey } from '../../design/strings';
import type { Flag, Reading, ReadingBody, ReadingPatch, ReadingType, Units } from '../../services/measurements/measurements-types';
import { READING_TYPES } from '../../services/measurements/measurements-types';

// ---- Types, units and wording -----------------------------------------------------------------------

/** The order the types are offered in (HM-01 §3, §5). */
export const TYPE_ORDER: readonly ReadingType[] = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'WEIGHT', 'TEMPERATURE', 'PULSE', 'SPO2', 'OTHER'];
/** The types with a chart: "Other" is listed only (HM-01 §12.8). */
export const CHARTED: readonly ReadingType[] = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'WEIGHT', 'TEMPERATURE', 'PULSE', 'SPO2'];

export const TYPE_KEYS: Record<ReadingType, StringKey> = {
  BLOOD_PRESSURE: 'hm.type.bloodPressure',
  BLOOD_SUGAR: 'hm.type.bloodSugar',
  WEIGHT: 'hm.type.weight',
  TEMPERATURE: 'hm.type.temperature',
  PULSE: 'hm.type.pulse',
  SPO2: 'hm.type.spo2',
  OTHER: 'hm.type.other',
};
const TYPE_LOWER_KEYS: Record<ReadingType, StringKey> = {
  BLOOD_PRESSURE: 'hm.typeLower.bloodPressure',
  BLOOD_SUGAR: 'hm.typeLower.bloodSugar',
  WEIGHT: 'hm.typeLower.weight',
  TEMPERATURE: 'hm.typeLower.temperature',
  PULSE: 'hm.typeLower.pulse',
  SPO2: 'hm.typeLower.spo2',
  OTHER: 'hm.typeLower.other',
};

export const isReadingType = (v: unknown): v is ReadingType => typeof v === 'string' && (READING_TYPES as readonly string[]).includes(v);

/** The unit words the server accepts, each with the string it is shown as. */
const UNIT_KEYS: Record<string, StringKey> = {
  mmHg: 'hm.unit.mmHg',
  'mg/dL': 'hm.unit.mgdL',
  'mmol/L': 'hm.unit.mmolL',
  kg: 'hm.unit.kg',
  lb: 'hm.unit.lb',
  '°C': 'hm.unit.celsius',
  '°F': 'hm.unit.fahrenheit',
  'beats/min': 'hm.unit.bpm',
  '%': 'hm.unit.percent',
};
/** A unit as shown. A unit from a doctor's note keeps its own wording (nothing is renamed). */
export const unitLabel = (unit: string): string => (UNIT_KEYS[unit] ? t(UNIT_KEYS[unit]!) : unit);

/** The units a type offers (api.md). Blood pressure, pulse and SpO2 have one each; Other is free text. */
export const OFFERED_UNITS: Record<ReadingType, readonly string[]> = {
  BLOOD_PRESSURE: ['mmHg'],
  BLOOD_SUGAR: ['mg/dL', 'mmol/L'],
  WEIGHT: ['kg', 'lb'],
  TEMPERATURE: ['°C', '°F'],
  PULSE: ['beats/min'],
  SPO2: ['%'],
  OTHER: [],
};

/** What a person's first reading of a type uses when no unit is set yet (HM-01 §5). */
const FIRST_TIME_UNIT: Partial<Record<ReadingType, string>> = { BLOOD_SUGAR: 'mg/dL', WEIGHT: 'kg', TEMPERATURE: '°F' };

export function fixedUnitOf(type: ReadingType, units: Units | null): string | null {
  if (type === 'WEIGHT') return units?.weight ?? null;
  if (type === 'BLOOD_SUGAR') return units?.bloodSugar ?? null;
  if (type === 'TEMPERATURE') return units?.temperature ?? null;
  return null;
}

/** The unit a new reading of this type is saved in: the person's fixed one, else the first-time default. */
export function unitForNew(type: ReadingType, units: Units | null): string {
  return fixedUnitOf(type, units) ?? FIRST_TIME_UNIT[type] ?? OFFERED_UNITS[type][0] ?? '';
}

export const hasFixedUnit = (type: ReadingType): boolean => type === 'WEIGHT' || type === 'BLOOD_SUGAR' || type === 'TEMPERATURE';

export const CONTEXTS: Partial<Record<ReadingType, readonly string[]>> = {
  BLOOD_SUGAR: ['FASTING', 'BEFORE_MEAL', 'AFTER_MEAL', 'ANY_OTHER_TIME', 'BEDTIME'],
  BLOOD_PRESSURE: ['SITTING', 'STANDING', 'LYING_DOWN'],
};
const CONTEXT_KEYS: Record<string, StringKey> = {
  FASTING: 'hm.context.fasting',
  BEFORE_MEAL: 'hm.context.beforeMeal',
  AFTER_MEAL: 'hm.context.afterMeal',
  ANY_OTHER_TIME: 'hm.context.anyOtherTime',
  BEDTIME: 'hm.context.bedtime',
  SITTING: 'hm.context.sitting',
  STANDING: 'hm.context.standing',
  LYING_DOWN: 'hm.context.lyingDown',
};
export const contextLabel = (code: string | null | undefined): string | null => (code && CONTEXT_KEYS[code] ? t(CONTEXT_KEYS[code]!) : null);

// ---- Dates ------------------------------------------------------------------------------------------

const MONTH_KEYS: StringKey[] = [
  'pr3.month.1', 'pr3.month.2', 'pr3.month.3', 'pr3.month.4', 'pr3.month.5', 'pr3.month.6',
  'pr3.month.7', 'pr3.month.8', 'pr3.month.9', 'pr3.month.10', 'pr3.month.11', 'pr3.month.12',
];
export const monthName = (monthIndex: number): string => t(MONTH_KEYS[monthIndex]!);

/** "3 Dec", and "3 Dec 2024" when the year is not this year (PR-03 AT-PR3-10). */
export function shortDate(iso: string, now: Date, timeKnown = true): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // A day-only reading is dated at noon UTC: read its day in UTC, so a time zone never moves the day.
  const day = timeKnown ? d.getDate() : d.getUTCDate();
  const month = timeKnown ? d.getMonth() : d.getUTCMonth();
  const year = timeKnown ? d.getFullYear() : d.getUTCFullYear();
  const text = `${day} ${monthName(month)}`;
  return year === now.getFullYear() ? text : `${text} ${year}`;
}

/** "10:30 AM". */
export function timeText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? t('time.am') : t('time.pm')}`;
}

/** The date, and the time when it is known: "3 Dec · 10:30 AM". */
export function whenText(r: Pick<Reading, 'takenAt' | 'timeKnown'>, now: Date): string {
  const date = shortDate(r.takenAt, now, r.timeKnown);
  return r.timeKnown ? `${date} · ${timeText(r.takenAt)}` : date;
}

/** The month a reading is grouped under in history: "Dec 2026". */
export function monthKey(iso: string, timeKnown = true): string {
  const d = new Date(iso);
  return timeKnown ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
export function monthTitle(key: string): string {
  const [y, m] = key.split('-');
  return `${monthName(Number(m) - 1)} ${y}`;
}

/** Newest first, grouped by month, in the order given. */
export function groupByMonth(readings: readonly Reading[]): { key: string; title: string; items: Reading[] }[] {
  const groups: { key: string; title: string; items: Reading[] }[] = [];
  for (const r of readings) {
    const key = monthKey(r.takenAt, r.timeKnown);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(r);
    else groups.push({ key, title: monthTitle(key), items: [r] });
  }
  return groups;
}

/** Never later than now (AT-HM-09). */
export const clampToNow = (d: Date, now: Date): Date => (d.getTime() > now.getTime() ? new Date(now.getTime()) : d);

// ---- Showing a reading -------------------------------------------------------------------------------

/** "128/82 mmHg": exactly as typed, with its own unit. */
export function valueText(r: Pick<Reading, 'value' | 'unit'>): string {
  return `${r.value} ${unitLabel(r.unit)}`;
}

/** The line under the value: "Added by you", or "Recorded by Dr. Meera Iyer · 20 Nov". */
export function sourceLine(r: Pick<Reading, 'source' | 'recordedBy' | 'takenAt' | 'timeKnown'>, now: Date): string {
  if (r.source === 'USER') return t('hm.source.addedByYou');
  const doctor = r.recordedBy?.trim() || t('hm.source.aDoctor');
  if (!r.recordedBy?.trim()) return `${doctor} · ${shortDate(r.takenAt, now, r.timeKnown)}`;
  return t('hm.source.recordedBy', { doctor, date: shortDate(r.takenAt, now, r.timeKnown) });
}

/** What the screen reader says for a reading: the value with its unit, then when and where from (AT-HM-10). */
export function readingSpoken(r: Reading, now: Date): string {
  const type = r.type === 'OTHER' && r.otherName ? r.otherName : t(TYPE_KEYS[r.type]);
  return [type, valueText(r), whenText(r, now), sourceLine(r, now), r.fromBloodPressure ? t('hm.pulseFromBp') : null, contextLabel(r.context)].filter(Boolean).join(', ');
}

export const typeTitle = (r: Pick<Reading, 'type' | 'otherName'>): string => (r.type === 'OTHER' && r.otherName?.trim() ? r.otherName.trim() : t(TYPE_KEYS[r.type]));

/** The weight row on Health Details: the latest reading as typed, with its unit. */
export function weightLine(value: number | null | undefined, unit: string | null | undefined): string | null {
  if (value == null) return null;
  return `${value} ${unit ? unitLabel(unit) : ''}`.trim();
}

// ---- The Add Reading form ------------------------------------------------------------------------------

export type WhenKind = 'now' | 'earlier' | 'yesterday' | 'picked';

export interface ReadingDraft {
  editingId: string | null;
  type: ReadingType | null;
  value: string;
  systolic: string;
  diastolic: string;
  pulse: string;
  otherName: string;
  otherUnit: string;
  context: string | null;
  notes: string;
  when: { kind: WhenKind; at: Date };
  /** The unit as saved when editing (Fix a wrong unit can change it); a new reading takes the fixed unit. */
  unit: string | null;
}

export const newDraft = (now: Date, type: ReadingType | null = null): ReadingDraft => ({
  editingId: null,
  type,
  value: '',
  systolic: '',
  diastolic: '',
  pulse: '',
  otherName: '',
  otherUnit: '',
  context: null,
  notes: '',
  when: { kind: 'now', at: now },
  unit: null,
});

export function draftFromReading(r: Reading): ReadingDraft {
  return {
    editingId: r.id,
    type: r.type,
    value: r.type === 'BLOOD_PRESSURE' ? '' : r.value,
    systolic: r.systolic ?? '',
    diastolic: r.diastolic ?? '',
    pulse: r.pulse ?? '',
    otherName: r.otherName ?? '',
    otherUnit: r.type === 'OTHER' ? r.unit : '',
    context: r.context ?? null,
    notes: r.notes ?? '',
    when: { kind: 'picked', at: new Date(r.takenAt) },
    unit: r.unit,
  };
}

/** Save & Add Another keeps the time and clears the rest (HM-01 §11.5). */
export const nextDraft = (d: ReadingDraft): ReadingDraft => ({ ...newDraft(d.when.at, null), when: d.when });

/** Keeps digits and one point, at most 6 digits and 3 decimals (api.md). Never rewrites what is typed beyond that. */
export function cleanNumber(text: string): string {
  const stripped = text.replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = stripped.split('.');
  const decimals = rest.join('').slice(0, 3);
  const w = whole.slice(0, 6);
  return rest.length > 0 ? `${w}.${decimals}` : w;
}

const isPositive = (s: string): boolean => /^\d{1,6}(\.\d{1,3})?$/.test(s.trim()) && Number(s) > 0;

/** What is still needed before Save is on. Pulse with a blood pressure is optional but must be a number when typed. */
export function canSaveDraft(d: ReadingDraft): boolean {
  if (d.type === null) return false;
  if (d.type === 'BLOOD_PRESSURE') return isPositive(d.systolic) && isPositive(d.diastolic) && (d.pulse.trim() === '' || isPositive(d.pulse));
  if (d.type === 'OTHER') return d.otherName.trim() !== '' && d.value.trim() !== '' && d.otherUnit.trim() !== '';
  return isPositive(d.value);
}

export function isDirtyDraft(d: ReadingDraft, original: ReadingDraft): boolean {
  const pick = (x: ReadingDraft) => JSON.stringify({ ...x, when: x.when.kind === 'now' ? 'now' : x.when.at.getTime() });
  return pick(d) !== pick(original);
}

/** True once the person has typed anything: leaving then asks "Discard this reading?" (HM-01 §14.7). */
export function hasEntries(d: ReadingDraft): boolean {
  return [d.value, d.systolic, d.diastolic, d.pulse, d.otherName, d.otherUnit, d.notes].some((s) => s.trim() !== '') || d.context !== null;
}

const text = (s: string): string | null => (s.trim() === '' ? null : s.trim());

/** The POST body. Numbers go as the typed text. Never a patient id. The time is never later than now. */
export function createBody(d: ReadingDraft, units: Units | null, now: Date, extra: { saveAnyway?: boolean; addAnyway?: boolean } = {}): ReadingBody {
  const type = d.type!;
  const at = d.when.kind === 'now' ? now : clampToNow(d.when.at, now);
  const body: ReadingBody = { type, unit: type === 'OTHER' ? d.otherUnit.trim() : unitForNew(type, units), takenAt: at.toISOString() };
  if (type === 'BLOOD_PRESSURE') {
    body.systolic = d.systolic.trim();
    body.diastolic = d.diastolic.trim();
    if (d.pulse.trim() !== '') body.pulse = d.pulse.trim();
  } else {
    body.value = d.value.trim();
    if (type === 'OTHER') body.otherName = d.otherName.trim();
  }
  if (d.context) body.context = d.context;
  const notes = text(d.notes);
  if (notes) body.notes = notes;
  if (extra.saveAnyway) body.saveAnyway = true;
  if (extra.addAnyway) body.addAnyway = true;
  return body;
}

/** The PATCH body: only what changed. Empty means nothing to send. */
export function patchBody(d: ReadingDraft, original: ReadingDraft, now: Date, extra: { saveAnyway?: boolean } = {}): ReadingPatch {
  const patch: ReadingPatch = {};
  const type = d.type!;
  if (type === 'BLOOD_PRESSURE') {
    if (d.systolic.trim() !== original.systolic.trim()) patch.systolic = d.systolic.trim();
    if (d.diastolic.trim() !== original.diastolic.trim()) patch.diastolic = d.diastolic.trim();
    if (d.pulse.trim() !== original.pulse.trim()) patch.pulse = text(d.pulse);
  } else {
    if (d.value.trim() !== original.value.trim()) patch.value = d.value.trim();
    if (type === 'OTHER') {
      if (d.otherName.trim() !== original.otherName.trim()) patch.otherName = d.otherName.trim();
      if (d.otherUnit.trim() !== original.otherUnit.trim()) patch.unit = d.otherUnit.trim();
    }
  }
  if (type !== 'OTHER' && d.unit !== null && d.unit !== original.unit) patch.unit = d.unit;
  if (d.when.at.getTime() !== original.when.at.getTime()) patch.takenAt = clampToNow(d.when.at, now).toISOString();
  if (d.context !== original.context) patch.context = d.context;
  if (d.notes.trim() !== original.notes.trim()) patch.notes = text(d.notes);
  if (Object.keys(patch).length > 0 && extra.saveAnyway) patch.saveAnyway = true;
  return patch;
}

/** "128/82 mmHg" for the toast, from what the person typed. */
export function draftValueText(d: ReadingDraft, units: Units | null): string {
  const type = d.type!;
  if (type === 'BLOOD_PRESSURE') return `${d.systolic.trim()}/${d.diastolic.trim()} ${unitLabel('mmHg')}`;
  const unit = type === 'OTHER' ? d.otherUnit.trim() : unitForNew(type, units);
  return `${d.value.trim()} ${unitLabel(unit)}`;
}

export function savedMessage(d: ReadingDraft, units: Units | null): string {
  const type = d.type!;
  const name = type === 'OTHER' ? d.otherName.trim() : t(TYPE_KEYS[type]);
  return t('hm.add.saved', { type: name, value: draftValueText(d, units) });
}

// ---- The check card ("Check this number.", never a judgement) -------------------------------------------------

/** The words for each flag. Typed values are quoted exactly as typed. */
export function checkLines(flags: readonly Flag[], d: ReadingDraft, unit: string): string[] {
  const lines: string[] = [];
  for (const f of flags) {
    if (f.code === 'UNUSUAL_VALUE') {
      const typed = f.field === 'systolic' ? d.systolic : f.field === 'diastolic' ? d.diastolic : f.field === 'pulse' ? d.pulse : d.value;
      const fieldUnit = f.field === 'pulse' ? 'beats/min' : unit;
      lines.push(t('hm.check.unusual', { value: `${typed.trim()} ${unitLabel(fieldUnit)}`, type: t(f.field === 'pulse' ? TYPE_LOWER_KEYS.PULSE : TYPE_LOWER_KEYS[d.type ?? 'OTHER']) }));
    } else if (f.code === 'CHECK_ORDER') {
      lines.push(t('hm.check.order'));
    } else {
      lines.push(t('hm.check.weightChange', { last: `${f.previous.value} ${unitLabel(f.previous.unit)}` }));
    }
  }
  return lines;
}
