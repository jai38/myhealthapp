// Readings API (api.md, "Readings, lab results and units"). Identity comes from the token: no patient id
// is ever sent. Nothing here logs: a value, unit, note or date never reaches a log (rule 8). Nothing is
// created without the person's own Save (rule 10); no route here calls the model.
import { api, ApiError, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import {
  HistorySchema,
  MeasurementsListSchema,
  ReadingSchema,
  UnitsSchema,
  type Flag,
  type History,
  type HistoryQuery,
  type MeasurementsList,
  type Reading,
  type ReadingBody,
  type ReadingPatch,
  type Units,
  type UnitsPatch,
} from './measurements-types';

export interface MeasurementsApi {
  /** GET /measurements: one row per type the person has data for. */
  list(): Promise<MeasurementsList>;
  /** GET /measurements/history. */
  history(q: HistoryQuery): Promise<History>;
  /** GET /measurements/:id (Edit). A deleted or another person's reading is 404. */
  get(id: string): Promise<Reading>;
  /** POST /measurements. 409 CHECK_THIS_NUMBER (details.flags) unless `saveAnyway`; 409 ALREADY_ADDED unless `addAnyway`. */
  create(body: ReadingBody): Promise<Reading>;
  /** PATCH /measurements/:id, with the fields that changed. A doctor's reading is 409 NOT_EDITABLE_HERE. */
  update(id: string, patch: ReadingPatch): Promise<Reading>;
  /** DELETE /measurements/:id. The app sends it only after the Undo window ends. */
  remove(id: string): Promise<void>;
  units(): Promise<Units>;
  setUnits(patch: UnitsPatch): Promise<Units>;
}

const enc = encodeURIComponent;

export function historyPath(q: HistoryQuery): string {
  const params = [`type=${enc(q.type)}`, `range=${enc(q.range ?? '3M')}`];
  if (q.context) params.push(`context=${enc(q.context)}`);
  if (q.limit) params.push(`limit=${q.limit}`);
  if (q.cursor) params.push(`cursor=${enc(q.cursor)}`);
  return `/measurements/history?${params.join('&')}`;
}

export function createMeasurementsApi(client: ApiClient = api): MeasurementsApi {
  return {
    list: () => replyData(client.get('/measurements'), MeasurementsListSchema),
    history: (q) => replyData(client.get(historyPath(q)), HistorySchema),
    get: (id) => replyData(client.get(`/measurements/${enc(id)}`), ReadingSchema),
    create: (body) => replyData(client.post('/measurements', body), ReadingSchema),
    update: (id, patch) => replyData(client.patch(`/measurements/${enc(id)}`, patch), ReadingSchema),
    async remove(id) {
      await client.delete(`/measurements/${enc(id)}`);
    },
    units: () => replyData(client.get('/patient/units'), UnitsSchema),
    setUnits: (patch) => replyData(client.put('/patient/units', patch), UnitsSchema),
  };
}

export const measurementsApi = createMeasurementsApi();

// ---- What a 409 means ------------------------------------------------------------------------------

export type Refusal =
  | { kind: 'check'; flags: Flag[]; duplicateOf: string | null }
  | { kind: 'duplicate'; measurementId: string | null }
  | { kind: 'notEditable' }
  | { kind: 'unit'; message: string | null }
  | { kind: 'time' }
  | { kind: 'offline' }
  | { kind: 'failed' };

const FLAG_CODES = ['UNUSUAL_VALUE', 'CHECK_ORDER', 'WEIGHT_CHANGE'];

/** The check the server returned, as flags the screen can word. Anything it cannot read is dropped. */
export function flagsOf(details: unknown): Flag[] {
  const raw = (details as { flags?: unknown } | null | undefined)?.flags;
  if (!Array.isArray(raw)) return [];
  return raw.filter((f): f is Flag => typeof f === 'object' && f !== null && FLAG_CODES.includes((f as { code?: string }).code ?? ''));
}

/** Sorts a failed save into the thing the screen shows. Never reads or keeps a value. */
export function refusalOf(e: unknown): Refusal {
  if (!(e instanceof ApiError)) return { kind: 'failed' };
  if (e.code === 'NETWORK_ERROR') return { kind: 'offline' };
  if (e.code === 'CHECK_THIS_NUMBER') {
    const d = e.details as { duplicateOf?: unknown } | null | undefined;
    return { kind: 'check', flags: flagsOf(e.details), duplicateOf: typeof d?.duplicateOf === 'string' ? d.duplicateOf : null };
  }
  if (e.code === 'ALREADY_ADDED') {
    const d = e.details as { measurementId?: unknown } | null | undefined;
    return { kind: 'duplicate', measurementId: typeof d?.measurementId === 'string' ? d.measurementId : null };
  }
  if (e.code === 'NOT_EDITABLE_HERE') return { kind: 'notEditable' };
  if (e.code === 'VALIDATION_ERROR') {
    const fields = e.fields ?? [];
    if (fields.some((f) => f.path === 'takenAt')) return { kind: 'time' };
    if (fields.some((f) => f.path === 'unit')) return { kind: 'unit', message: fields.find((f) => f.path === 'unit')?.message ?? null };
  }
  return { kind: 'failed' };
}
