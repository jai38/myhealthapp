// DEV ONLY (and the render tests). Synthetic readings for HM-01: "Asha Test", "Dr. Meera Iyer", no real data.
// `fakeMeasurementsApi` is an in-memory server with the real routes' refusals (the typo check with its flags,
// ALREADY_ADDED, the fixed unit, NOT_EDITABLE_HERE), so typing, Save and Delete work in the preview.
import { ApiError } from '../../services/api/client';
import type { MeasurementsApi } from '../../services/measurements/measurements-service';
import type {
  Flag,
  History,
  HistoryQuery,
  MeasurementsList,
  Reading,
  ReadingBody,
  ReadingPatch,
  ReadingType,
  Units,
} from '../../services/measurements/measurements-types';

/** 10:30 on 11 December 2026 in India. */
export const PREVIEW_NOW = new Date('2026-12-11T05:00:00.000Z');

const at = (iso: string): string => new Date(iso).toISOString();
const base = {
  otherName: null,
  systolic: null,
  diastolic: null,
  pulse: null,
  chart: { value: null, diastolic: null },
  timeKnown: true,
  context: null,
  notes: null,
  source: 'USER' as const,
  recordedBy: null,
  sourceRecordId: null,
  sourceItemId: null,
  canEdit: true,
  fromBloodPressure: false,
};

const bp = (id: string, iso: string, sys: string, dia: string, extra: Partial<Reading> = {}): Reading => ({
  ...base,
  id,
  type: 'BLOOD_PRESSURE',
  value: `${sys}/${dia}`,
  systolic: sys,
  diastolic: dia,
  chart: { value: Number(sys), diastolic: Number(dia) },
  unit: 'mmHg',
  takenAt: at(iso),
  ...extra,
});
const one = (id: string, type: ReadingType, iso: string, value: string, unit: string, extra: Partial<Reading> = {}): Reading => ({
  ...base,
  id,
  type,
  value,
  chart: { value: Number(value), diastolic: null },
  unit,
  takenAt: at(iso),
  ...extra,
});

export const READINGS: Reading[] = [
  bp('bp-1', '2026-12-03T08:15:00+05:30', '128', '82', { pulse: '76', context: 'SITTING' }),
  bp('bp-2', '2026-11-26T07:50:00+05:30', '124', '80'),
  bp('bp-3', '2026-11-12T08:05:00+05:30', '132', '86', { notes: 'After a walk.' }),
  bp('bp-4', '2026-10-28T08:20:00+05:30', '126', '81'),
  bp('bp-doc', '2026-10-09T12:00:00Z', '130', '84', {
    timeKnown: false,
    source: 'DOCTOR_NOTE',
    recordedBy: 'Dr. Meera Iyer',
    sourceRecordId: 'rec-visit-1',
    sourceItemId: 'item-bp',
    canEdit: false,
  }),
  bp('bp-5', '2026-09-15T08:00:00+05:30', '122', '78'),
  one('wt-1', 'WEIGHT', '2026-12-03T07:30:00+05:30', '72.4', 'kg'),
  one('wt-2', 'WEIGHT', '2026-11-20T07:45:00+05:30', '72', 'kg'),
  one('wt-3', 'WEIGHT', '2026-10-30T07:40:00+05:30', '71.5', 'kg'),
  one('wt-4', 'WEIGHT', '2026-09-18T07:35:00+05:30', '70.8', 'kg'),
  one('wt-lb', 'WEIGHT', '2026-07-02T07:35:00+05:30', '158.7', 'lb'),
  one('bs-1', 'BLOOD_SUGAR', '2026-12-09T07:00:00+05:30', '5.4', 'mmol/L', { context: 'FASTING' }),
  one('bs-2', 'BLOOD_SUGAR', '2026-12-05T14:10:00+05:30', '7.2', 'mmol/L', { context: 'AFTER_MEAL' }),
  one('bs-3', 'BLOOD_SUGAR', '2026-11-28T07:05:00+05:30', '5.9', 'mmol/L', { context: 'FASTING' }),
  one('pu-1', 'PULSE', '2026-12-06T18:00:00+05:30', '72', 'beats/min'),
  one('tp-1', 'TEMPERATURE', '2026-12-08T21:00:00+05:30', '98.6', '°F'),
  {
    ...base,
    id: 'ot-1',
    type: 'OTHER',
    otherName: 'Peak flow',
    value: '420',
    unit: 'L/min',
    takenAt: at('2026-12-04T08:00:00+05:30'),
  },
];

export const UNITS_SET: Units = { weight: 'kg', bloodSugar: 'mmol/L', temperature: '°F' };
export const UNITS_NONE: Units = { weight: null, bloodSugar: null, temperature: null };

const ORDER: ReadingType[] = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'WEIGHT', 'TEMPERATURE', 'PULSE', 'SPO2', 'OTHER'];
const byNewest = (a: Reading, b: Reading) => (a.takenAt < b.takenAt ? 1 : a.takenAt > b.takenAt ? -1 : 0);

/** Pulse typed with a blood pressure also shows in Pulse history, "From BP reading" (HM-01 §11.4). */
const pulseOf = (r: Reading): Reading => ({
  ...r,
  type: 'PULSE',
  value: r.pulse!,
  systolic: null,
  diastolic: null,
  pulse: null,
  chart: { value: Number(r.pulse), diastolic: null },
  unit: 'beats/min',
  context: null,
  fromBloodPressure: true,
  canEdit: false,
});
const ofType = (all: readonly Reading[], type: ReadingType): Reading[] =>
  type === 'PULSE' ? [...all.filter((r) => r.type === 'PULSE'), ...all.filter((r) => r.type === 'BLOOD_PRESSURE' && r.pulse).map(pulseOf)] : all.filter((r) => r.type === type);

export function listOf(all: readonly Reading[], units: Units = UNITS_SET): MeasurementsList {
  const types = ORDER.map((type) => {
    const rows = ofType(all, type).sort(byNewest);
    return rows.length === 0 ? null : { type, count: rows.length, latest: rows[0]! };
  }).filter((x): x is NonNullable<typeof x> => x !== null);
  return { types, units };
}

const RANGE_DAYS: Record<string, number | null> = { '1M': 31, '3M': 92, '1Y': 366, ALL: null };

export interface FakeMeasurements extends MeasurementsApi {
  calls: unknown[][];
  all(): Reading[];
  unitsNow(): Units;
}

/** An in-memory server with the real routes' refusals. `now` is the clock the ranges and "future" use. */
export function fakeMeasurementsApi(
  start: readonly Reading[] = READINGS,
  opts: { units?: Units; fail?: boolean; never?: boolean; now?: Date } = {},
): FakeMeasurements {
  let all = start.map((r) => ({ ...r }));
  let units: Units = { ...(opts.units ?? UNITS_SET) };
  let n = 100;
  const now = () => opts.now ?? PREVIEW_NOW;
  const calls: unknown[][] = [];
  const respond = <T,>(name: string, args: unknown[], fn: () => T): Promise<T> => {
    calls.push([name, ...args]);
    if (opts.never) return new Promise<T>(() => {});
    return new Promise<T>((resolve, reject) =>
      setTimeout(() => {
        try {
          if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
          resolve(fn());
        } catch (e) {
          reject(e);
        }
      }, 0),
    );
  };

  /** The typo check (HM-01 §6, §12.5): codes only, never a judgement. */
  const flagsFor = (b: { type: ReadingType; value?: string; systolic?: string; diastolic?: string; pulse?: string | null; unit: string; takenAt?: string }): Flag[] => {
    const out: Flag[] = [];
    const outside = (field: 'value' | 'systolic' | 'diastolic' | 'pulse', v: string | null | undefined, lo: number, hi: number) => {
      if (v == null || v === '') return;
      const x = Number(v);
      if (x < lo || x > hi) out.push({ code: 'UNUSUAL_VALUE', field });
    };
    if (b.type === 'BLOOD_PRESSURE') {
      outside('systolic', b.systolic, 50, 260);
      outside('diastolic', b.diastolic, 30, 160);
      outside('pulse', b.pulse, 25, 250);
      if (Number(b.diastolic) > Number(b.systolic)) out.push({ code: 'CHECK_ORDER' });
    } else if (b.type === 'BLOOD_SUGAR') b.unit === 'mmol/L' ? outside('value', b.value, 1, 33) : outside('value', b.value, 20, 600);
    else if (b.type === 'TEMPERATURE') b.unit === '°C' ? outside('value', b.value, 30, 44) : outside('value', b.value, 86, 111);
    else if (b.type === 'PULSE') outside('value', b.value, 25, 250);
    else if (b.type === 'SPO2') outside('value', b.value, 50, 100);
    else if (b.type === 'WEIGHT') {
      b.unit === 'lb' ? outside('value', b.value, 2, 660) : outside('value', b.value, 1, 300);
      const last = all.filter((r) => r.type === 'WEIGHT' && r.unit === b.unit && r.takenAt <= (b.takenAt ?? now().toISOString())).sort(byNewest)[0];
      if (last && b.value && Math.abs(Number(b.value) - Number(last.value)) / Number(last.value) > 0.2) {
        out.push({ code: 'WEIGHT_CHANGE', previous: { value: last.value, unit: last.unit, takenAt: last.takenAt } });
      }
    }
    return out;
  };
  const find = (id: string): Reading => {
    const r = all.find((x) => x.id === id);
    if (!r) throw new ApiError(404, 'NOT_FOUND', 'Not found');
    return r;
  };
  const unitKey = (type: ReadingType): keyof Units | null => (type === 'WEIGHT' ? 'weight' : type === 'BLOOD_SUGAR' ? 'bloodSugar' : type === 'TEMPERATURE' ? 'temperature' : null);

  return {
    calls,
    all: () => all,
    unitsNow: () => units,
    list: () => respond('list', [], () => listOf(all, units)),
    history: (q: HistoryQuery) =>
      respond('history', [q], (): History => {
        let rows = ofType(all, q.type).sort(byNewest);
        const latest = rows[0] ?? null;
        const days = RANGE_DAYS[q.range ?? '3M'];
        if (days) rows = rows.filter((r) => new Date(r.takenAt).getTime() >= now().getTime() - days * 86_400_000);
        if (q.context) rows = rows.filter((r) => r.context === q.context);
        const counts = new Map<string, number>();
        rows.forEach((r) => counts.set(r.unit, (counts.get(r.unit) ?? 0) + 1));
        const offset = q.cursor ? Number(q.cursor) : 0;
        const limit = q.limit ?? 200;
        const page = rows.slice(offset, offset + limit);
        return {
          type: q.type,
          range: q.range ?? '3M',
          readings: page,
          count: rows.length,
          nextCursor: offset + limit < rows.length ? String(offset + limit) : null,
          latest,
          units: [...counts].map(([unit, count]) => ({ unit, count })),
        };
      }),
    get: (id) => respond('get', [id], () => find(id)),
    create: (body: ReadingBody) =>
      respond('create', [body], () => {
        if (body.takenAt && new Date(body.takenAt).getTime() > now().getTime()) throw new ApiError(400, 'VALIDATION_ERROR', 'future', undefined, [{ path: 'takenAt' }]);
        const key = unitKey(body.type);
        if (key && units[key] && units[key] !== body.unit) throw new ApiError(400, 'VALIDATION_ERROR', 'unit', undefined, [{ path: 'unit', message: `Your unit for this reading is ${units[key]}. Change it in Units` }]);
        const flags = flagsFor(body);
        if (flags.length > 0 && !body.saveAnyway) throw new ApiError(409, 'CHECK_THIS_NUMBER', 'check', { flags, duplicateOf: null });
        const typed = body.type === 'BLOOD_PRESSURE' ? `${body.systolic}/${body.diastolic}` : body.value ?? '';
        const dup = all.find((r) => r.source === 'USER' && r.type === body.type && r.value === typed && r.unit === body.unit && r.takenAt.slice(0, 16) === (body.takenAt ?? now().toISOString()).slice(0, 16));
        if (dup && !body.addAnyway) throw new ApiError(409, 'ALREADY_ADDED', 'dup', { measurementId: dup.id });
        if (key && !units[key]) units = { ...units, [key]: body.unit };
        const made: Reading = {
          ...base,
          id: `new-${n++}`,
          type: body.type,
          otherName: body.otherName ?? null,
          value: typed,
          systolic: body.systolic ?? null,
          diastolic: body.diastolic ?? null,
          pulse: body.pulse ?? null,
          chart: { value: body.type === 'BLOOD_PRESSURE' ? Number(body.systolic) : Number(body.value) || null, diastolic: body.type === 'BLOOD_PRESSURE' ? Number(body.diastolic) : null },
          unit: body.unit,
          takenAt: body.takenAt ?? now().toISOString(),
          context: body.context ?? null,
          notes: body.notes ?? null,
        };
        all = [...all, made];
        return made;
      }),
    update: (id: string, patch: ReadingPatch) =>
      respond('update', [id, patch], () => {
        const r = find(id);
        if (!r.canEdit) throw new ApiError(409, 'NOT_EDITABLE_HERE', 'Corrected on its record');
        const next: Reading = { ...r, ...(patch.unit ? { unit: patch.unit } : {}), ...(patch.value ? { value: patch.value, chart: { value: Number(patch.value), diastolic: null } } : {}) };
        const flags = flagsFor({ type: r.type, value: next.value, systolic: next.systolic ?? undefined, diastolic: next.diastolic ?? undefined, unit: next.unit, takenAt: r.takenAt }).filter((f) => f.code !== 'WEIGHT_CHANGE');
        if (flags.length > 0 && !patch.saveAnyway) throw new ApiError(409, 'CHECK_THIS_NUMBER', 'check', { flags, duplicateOf: null });
        const key = unitKey(r.type);
        if (key && patch.useUnitFromNowOn && patch.unit) units = { ...units, [key]: patch.unit as never };
        all = all.map((x) => (x.id === id ? next : x));
        return next;
      }),
    remove: (id) =>
      respond('remove', [id], () => {
        const r = find(id);
        if (!r.canEdit) throw new ApiError(409, 'NOT_EDITABLE_HERE', 'Corrected on its record');
        all = all.filter((x) => x.id !== id);
      }),
    units: () => respond('units', [], () => units),
    setUnits: (patch) =>
      respond('setUnits', [patch], () => {
        units = { ...units, ...patch };
        return units;
      }),
  };
}
