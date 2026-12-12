// Lab results API and "Add to Health Measurements" (api.md, "Readings, lab results and units"). Identity
// comes from the token: no patient id is ever sent (rule 3). Nothing here logs a value, a unit or a test
// name (rule 8). A reading is created only by the person's own Add (D11, rule 10).
import { api, ApiError, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import { LabListSchema, type LabList } from './lab-types';
import { ReadingSchema, type Reading, type ReadingType } from './measurements-types';

export interface LabApi {
  /** GET /measurements/lab: checked result items only. */
  list(): Promise<LabList>;
  /** POST /measurements/lab/join: "Same test as…". Returns the new list. */
  join(groupKey: string, intoGroupKey: string): Promise<LabList>;
  /** POST /measurements/lab/separate: "Separate Tests". 409 NOT_JOINED when nothing is joined. */
  separate(groupKey: string): Promise<LabList>;
}

export function createLabApi(client: ApiClient = api): LabApi {
  return {
    list: () => replyData(client.get('/measurements/lab'), LabListSchema),
    join: (groupKey, intoGroupKey) => replyData(client.post('/measurements/lab/join', { groupKey, intoGroupKey }), LabListSchema),
    separate: (groupKey) => replyData(client.post('/measurements/lab/separate', { groupKey }), LabListSchema),
  };
}
export const labApi = createLabApi();

/** The body of POST /measurements/from-record: what the person typed, a type they picked, the item id. */
export interface FromRecordBody {
  itemId: string;
  type: ReadingType;
  value?: string;
  systolic?: string;
  diastolic?: string;
  unit: string;
  otherName?: string;
  /** Left out: the server dates it at the record's checked visit date. */
  takenAt?: string;
  saveAnyway?: boolean;
  addAnyway?: boolean;
}

export interface FromRecordApi {
  /** 201 with `source: 'DOCTOR_NOTE'`. 409 ALREADY_ADDED, 409 CHECK_THIS_NUMBER, 404 for anything not a checked vital. */
  add(body: FromRecordBody): Promise<Reading>;
}
export function createFromRecordApi(client: ApiClient = api): FromRecordApi {
  return { add: (body) => replyData(client.post('/measurements/from-record', body), ReadingSchema) };
}
export const fromRecordApi = createFromRecordApi();

export type LabRefusal = 'notJoined' | 'notFound' | 'offline' | 'failed';
export function labRefusalOf(e: unknown): LabRefusal {
  if (!(e instanceof ApiError)) return 'failed';
  if (e.code === 'NETWORK_ERROR') return 'offline';
  if (e.code === 'NOT_JOINED') return 'notJoined';
  if (e.statusCode === 404) return 'notFound';
  return 'failed';
}
