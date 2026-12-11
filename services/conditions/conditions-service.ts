// Conditions API (api.md, "Medical conditions and the records summary"). Identity comes from the
// token: no patient id is ever sent. Nothing here logs: a name, wording, note or date never reaches a
// log (rule 8). Nothing creates a condition but the person's own Save (rule 10).
import { api, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import {
  ConditionListSchema,
  ConditionSchema,
  FirstMentionedSchema,
  type Condition,
  type ConditionBody,
  type ConditionList,
  type ConditionPatch,
  type ConditionRemovalReason,
  type FirstMentioned,
} from './conditions-types';

export interface ConditionsApi {
  /** GET /conditions: current, past and removed, and how many things wait to be reviewed. */
  list(): Promise<ConditionList>;
  /** GET /conditions/:id. A removed condition can be read; another person's is 404. */
  get(id: string): Promise<Condition>;
  /** POST /conditions. 409 CONDITION_ALREADY_LISTED (details.conditionId) unless `addAnyway`. */
  create(body: ConditionBody): Promise<Condition>;
  /** PATCH /conditions/:id with the fields that changed. */
  update(id: string, patch: ConditionPatch): Promise<Condition>;
  /** POST /conditions/:id/remove. Soft: links and history stay. */
  remove(id: string, reason?: ConditionRemovalReason | null): Promise<Condition>;
  /** POST /conditions/:id/restore. */
  restore(id: string): Promise<Condition>;
  /** DELETE /conditions/:id/records/:recordId. The record is never touched. */
  unlinkRecord(id: string, recordId: string): Promise<Condition>;
  /** GET /conditions/first-mentioned: the earliest date among the person's records that mention these words. A hint only. */
  firstMentioned(wording: string): Promise<FirstMentioned>;
}

const enc = encodeURIComponent;

export function createConditionsApi(client: ApiClient = api): ConditionsApi {
  return {
    list: () => replyData(client.get('/conditions'), ConditionListSchema),
    get: (id) => replyData(client.get(`/conditions/${enc(id)}`), ConditionSchema),
    create: (body) => replyData(client.post('/conditions', body), ConditionSchema),
    update: (id, patch) => replyData(client.patch(`/conditions/${enc(id)}`, patch), ConditionSchema),
    remove: (id, reason) => replyData(client.post(`/conditions/${enc(id)}/remove`, reason ? { reason } : {}), ConditionSchema),
    restore: (id) => replyData(client.post(`/conditions/${enc(id)}/restore`), ConditionSchema),
    unlinkRecord: (id, recordId) => replyData(client.delete(`/conditions/${enc(id)}/records/${enc(recordId)}`), ConditionSchema),
    firstMentioned: (wording) => replyData(client.get(`/conditions/first-mentioned?wording=${enc(wording.trim().slice(0, 200))}`), FirstMentionedSchema),
  };
}

export const conditionsApi = createConditionsApi();

// Re-exported so a screen needs one import.
export type { Condition, ConditionList, ConditionBody, ConditionPatch };
