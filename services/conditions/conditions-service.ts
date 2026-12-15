// Conditions API (api.md, "Medical conditions and the records summary"). Identity comes from the
// token: no patient id is ever sent. Nothing here logs: a name, wording, note or date never reaches a
// log (rule 8). Nothing creates a condition but the person's own Save (rule 10).
import { api, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import {
  ConditionListSchema,
  DismissAllReplySchema,
  DismissedReplySchema,
  SuggestionsSchema,
  type Suggestions,
  ConditionSchema,
  FirstMentionedSchema,
  type Condition,
  type ConditionBody,
  type ConditionList,
  type ConditionPatch,
  type ConditionCertainty,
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
  update(id: string, patch: ConditionPatch, ifMatch?: string | null): Promise<Condition>;
  /** POST /conditions/:id/remove. Soft: links and history stay. */
  remove(id: string, reason?: ConditionRemovalReason | null): Promise<Condition>;
  /** POST /conditions/:id/restore. */
  restore(id: string): Promise<Condition>;
  /** DELETE /conditions/:id/records/:recordId. The record is never touched. */
  unlinkRecord(id: string, recordId: string): Promise<Condition>;
  /** POST /conditions/:id/records. The record must be a saved one of the person's; another's is 404. A repeat does nothing. */
  linkRecord(id: string, recordId: string): Promise<Condition>;
  /** POST /conditions/:id/courses. A link never changes a course. */
  linkCourse(id: string, courseId: string): Promise<Condition>;
  /** DELETE /conditions/:id/courses/:courseId. The medicine is never touched. */
  unlinkCourse(id: string, courseId: string): Promise<Condition>;
  /** POST /conditions/:id/merge: `id` is merged INTO `intoId`, which keeps its name. 409 CERTAINTY_CHOICE_REQUIRED unless `keepCertainty` is sent when the two differ. */
  merge(id: string, intoId: string, keepCertainty?: ConditionCertainty): Promise<Condition>;
  /** POST /conditions/:id/merges/:mergeId/undo, `id` the kept condition. 409 MERGE_CANNOT_BE_UNDONE; 404 when unknown or already undone. */
  undoMerge(id: string, mergeId: string): Promise<Condition>;
  /** GET /conditions/suggestions: reading it writes nothing. */
  suggestions(): Promise<Suggestions>;
  /** POST /conditions/suggestions/:itemId/add: the same body as create. The only way a suggestion becomes a condition. */
  addSuggestion(itemId: string, body: ConditionBody): Promise<Condition>;
  /** POST /conditions/suggestions/:itemId/link: adds the wording and the record link to an active condition. */
  linkSuggestion(itemId: string, conditionId: string): Promise<Condition>;
  /** POST .../:itemId/dismiss ("This Isn't a Condition") and .../restore. Repeatable. */
  dismissSuggestion(itemId: string): Promise<{ itemId: string; dismissed: boolean }>;
  restoreSuggestion(itemId: string): Promise<{ itemId: string; dismissed: boolean }>;
  /** POST /conditions/suggestions/dismiss-all: "None of These Are Conditions" for one record's group. */
  dismissAll(recordId: string): Promise<{ recordId: string; dismissed: number }>;
  /** GET /conditions/first-mentioned: the earliest date among the person's records that mention these words. A hint only. */
  firstMentioned(wording: string): Promise<FirstMentioned>;
}

const enc = encodeURIComponent;

export function createConditionsApi(client: ApiClient = api): ConditionsApi {
  return {
    list: () => replyData(client.get('/conditions'), ConditionListSchema),
    get: (id) => replyData(client.get(`/conditions/${enc(id)}`), ConditionSchema),
    create: (body) => replyData(client.post('/conditions', body), ConditionSchema),
    update: (id, patch, ifMatch) => replyData(client.patch(`/conditions/${enc(id)}`, patch, undefined, ifMatch), ConditionSchema),
    remove: (id, reason) => replyData(client.post(`/conditions/${enc(id)}/remove`, reason ? { reason } : {}), ConditionSchema),
    restore: (id) => replyData(client.post(`/conditions/${enc(id)}/restore`), ConditionSchema),
    unlinkRecord: (id, recordId) => replyData(client.delete(`/conditions/${enc(id)}/records/${enc(recordId)}`), ConditionSchema),
    linkRecord: (id, recordId) => replyData(client.post(`/conditions/${enc(id)}/records`, { recordId }), ConditionSchema),
    linkCourse: (id, courseId) => replyData(client.post(`/conditions/${enc(id)}/courses`, { courseId }), ConditionSchema),
    unlinkCourse: (id, courseId) => replyData(client.delete(`/conditions/${enc(id)}/courses/${enc(courseId)}`), ConditionSchema),
    merge: (id, intoId, keepCertainty) =>
      replyData(client.post(`/conditions/${enc(id)}/merge`, keepCertainty ? { intoId, keepCertainty } : { intoId }), ConditionSchema),
    undoMerge: (id, mergeId) => replyData(client.post(`/conditions/${enc(id)}/merges/${enc(mergeId)}/undo`), ConditionSchema),
    suggestions: () => replyData(client.get('/conditions/suggestions'), SuggestionsSchema),
    addSuggestion: (itemId, body) => replyData(client.post(`/conditions/suggestions/${enc(itemId)}/add`, body), ConditionSchema),
    linkSuggestion: (itemId, conditionId) => replyData(client.post(`/conditions/suggestions/${enc(itemId)}/link`, { conditionId }), ConditionSchema),
    dismissSuggestion: (itemId) => replyData(client.post(`/conditions/suggestions/${enc(itemId)}/dismiss`), DismissedReplySchema),
    restoreSuggestion: (itemId) => replyData(client.post(`/conditions/suggestions/${enc(itemId)}/restore`), DismissedReplySchema),
    dismissAll: (recordId) => replyData(client.post('/conditions/suggestions/dismiss-all', { recordId }), DismissAllReplySchema),
    firstMentioned: (wording) => replyData(client.get(`/conditions/first-mentioned?wording=${enc(wording.trim().slice(0, 200))}`), FirstMentionedSchema),
  };
}

export const conditionsApi = createConditionsApi();

// Re-exported so a screen needs one import.
export type { Condition, ConditionList, ConditionBody, ConditionPatch, Suggestions };
