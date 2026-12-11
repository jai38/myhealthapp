// Plan v2 Phase 7 T2: the app's side of /records/:id/reconcile and the planned tasks (api.md).
// Identity comes from the token: no patient id is ever sent. Nothing here logs names, strengths,
// reasons or notes (rule 8). Reading changes nothing; only confirm does, and it is idempotent.
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import {
  ComparisonSchema,
  ConfirmResultSchema,
  ReconcileSchema,
  TaskSchema,
  type Comparison,
  type ConfirmBody,
  type ConfirmResult,
  type Reconcile,
  type Task,
} from './reconcile-types';

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

export interface ReconcileApi {
  /** GET /records/:id/reconcile: every line against the person's courses. Nothing is preselected. */
  get(recordId: string): Promise<Reconcile>;
  /** GET /records/:id/reconcile/compare: "This is the same as…". Information only; stores nothing. */
  compare(recordId: string, lineId: string, courseId: string): Promise<Comparison>;
  /** POST /records/:id/reconcile/confirm: idempotent per key. Creates no intake entry. */
  confirm(recordId: string, body: ConfirmBody): Promise<ConfirmResult>;
  /** GET /records/:id/tasks: planned only; never booked or done. */
  listTasks(recordId: string): Promise<Task[]>;
}

const enc = encodeURIComponent;

export function createReconcileApi(client: ApiClient = api): ReconcileApi {
  return {
    get: (recordId) => data(client.get(`/records/${enc(recordId)}/reconcile`), ReconcileSchema) as Promise<Reconcile>,
    compare: (recordId, lineId, courseId) => data(client.get(`/records/${enc(recordId)}/reconcile/compare?lineId=${enc(lineId)}&courseId=${enc(courseId)}`), ComparisonSchema),
    confirm: (recordId, body) => data(client.post(`/records/${enc(recordId)}/reconcile/confirm`, body), ConfirmResultSchema) as Promise<ConfirmResult>,
    listTasks: (recordId) => data(client.get(`/records/${enc(recordId)}/tasks`), z.array(TaskSchema)),
  };
}

export const reconcileApi = createReconcileApi();
