// Implants and devices (Plan v2 Phase 3, PR-03 v1.2). Shapes follow ayoreni-docs
// docs/contracts/api.md, "Implants and devices". Always for the token's patient: no patient id is
// ever sent. Stored and shown only: nothing here warns, blocks or reminds (D3).
import { z } from 'zod';
import { api, type ApiClient } from '../api/client';
import { createResourceStore, replyData, type ResourceStore } from './resource-store';

export const IMPLANT_KINDS = ['PACEMAKER', 'STENT', 'JOINT_REPLACEMENT', 'EYE_LENS', 'OTHER'] as const;
export type ImplantKind = (typeof IMPLANT_KINDS)[number];

export const REMOVAL_REASONS = ['ADDED_BY_MISTAKE', 'TAKEN_OUT', 'OTHER'] as const;
export type RemovalReason = (typeof REMOVAL_REASONS)[number];

export const ImplantSchema = z.object({
  id: z.string(),
  /** As typed or picked; always kept. */
  name: z.string(),
  kind: z.enum(IMPLANT_KINDS).nullish(),
  bodyLocation: z.string().nullish(),
  /** "Not sure" is null: a date is never guessed (rule 13). */
  placedYear: z.number().int().nullish(),
  placedMonth: z.number().int().nullish(),
  hospital: z.string().nullish(),
  brandModel: z.string().nullish(),
  /** Returned in full to its owner; lists mask it. */
  serialNumber: z.string().nullish(),
  notes: z.string().nullish(),
  removalReason: z.enum(REMOVAL_REASONS).nullish(),
  removedAt: z.string().nullish(),
  /** Phase 9 D16: when it was taken out. Only with TAKEN_OUT, and optional; never guessed. */
  removedYear: z.number().int().nullish(),
  removedMonth: z.number().int().nullish(),
  /** 'USER', or 'DOCUMENT' when the person tapped Add on a suggestion from a checked hospital record. */
  source: z.string().nullish(),
  sourceRecordId: z.string().nullish(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Implant = z.infer<typeof ImplantSchema>;

export const ImplantListSchema = z.object({
  implants: z.array(ImplantSchema),
  removed: z.array(ImplantSchema),
});
export type ImplantList = z.infer<typeof ImplantListSchema>;

/** One suggestion from a checked `implant` note on a saved hospital record (Phase 9 D16). Shown as written. */
export const ImplantSuggestionSchema = z.object({
  itemId: z.string(),
  /** As written on the record. */
  wording: z.string(),
  record: z.object({
    id: z.string(),
    title: z.string().default(''),
    documentDate: z.string().nullish(),
    hospital: z.string().nullish(),
  }),
  /** The record's checked procedures with a date, as written: a hint only, never chosen or prefilled. */
  procedures: z.array(z.object({ name: z.string().nullish(), date: z.string() })).default([]),
  dismissedAt: z.string().nullish(),
});
export type ImplantSuggestion = z.infer<typeof ImplantSuggestionSchema>;

export const ImplantSuggestionsSchema = z.object({
  count: z.number().int().nonnegative(),
  suggestions: z.array(ImplantSuggestionSchema),
  dismissedCount: z.number().int().nonnegative().default(0),
  dismissed: z.array(ImplantSuggestionSchema).default([]),
});
export type ImplantSuggestions = z.infer<typeof ImplantSuggestionsSchema>;

export const SuggestionDismissedSchema = z.object({ itemId: z.string(), dismissed: z.boolean() });

/** When it was taken out: a year, and a month only with a year. Both optional. */
export interface RemovedWhen {
  year: number | null;
  month: number | null;
}

/** POST and PATCH body. On PATCH, null clears a field. */
export interface ImplantInput {
  name: string;
  kind?: ImplantKind | null;
  bodyLocation?: string | null;
  hospital?: string | null;
  brandModel?: string | null;
  serialNumber?: string | null;
  notes?: string | null;
  placedYear?: number | null;
  placedMonth?: number | null;
}

export interface ImplantApi {
  list(): Promise<ImplantList>;
  add(input: ImplantInput): Promise<Implant>;
  update(id: string, input: Partial<ImplantInput>): Promise<Implant>;
  /** DELETE with an optional reason. `removed` goes only with TAKEN_OUT (400 otherwise). */
  remove(id: string, reason: RemovalReason | null, removed?: RemovedWhen | null): Promise<void>;
  restore(id: string): Promise<Implant>;
  /** GET /patient/implants/suggestions: reading it writes nothing (rule 10). */
  suggestions(): Promise<ImplantSuggestions>;
  /** POST .../suggestions/:itemId/add: the same body as `add`. The only way a suggestion becomes an implant. */
  addSuggestion(itemId: string, input: ImplantInput): Promise<Implant>;
  /** "This Isn't an Implant", and its undo. Repeatable. */
  dismissSuggestion(itemId: string): Promise<{ itemId: string; dismissed: boolean }>;
  restoreSuggestion(itemId: string): Promise<{ itemId: string; dismissed: boolean }>;
}

const path = (id: string) => `/patient/implants/${encodeURIComponent(id)}`;

export function createImplantApi(client: ApiClient = api): ImplantApi {
  return {
    list: () => replyData(client.get('/patient/implants'), ImplantListSchema),
    add: (input) => replyData(client.post('/patient/implants', input), ImplantSchema),
    update: (id, input) => replyData(client.patch(path(id), input), ImplantSchema),
    async remove(id, reason, removed) {
      const body: Record<string, unknown> = {};
      if (reason) body.reason = reason;
      // A date is only sent with TAKEN_OUT, and a month only with a year.
      if (reason === 'TAKEN_OUT' && removed?.year != null) {
        body.removedYear = removed.year;
        if (removed.month != null) body.removedMonth = removed.month;
      }
      await client.request(path(id), { method: 'DELETE', body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined });
    },
    restore: (id) => replyData(client.post(`${path(id)}/restore`), ImplantSchema),
    suggestions: () => replyData(client.get('/patient/implants/suggestions'), ImplantSuggestionsSchema),
    addSuggestion: (itemId, input) => replyData(client.post(`/patient/implants/suggestions/${encodeURIComponent(itemId)}/add`, input), ImplantSchema),
    dismissSuggestion: (itemId) => replyData(client.post(`/patient/implants/suggestions/${encodeURIComponent(itemId)}/dismiss`), SuggestionDismissedSchema),
    restoreSuggestion: (itemId) => replyData(client.post(`/patient/implants/suggestions/${encodeURIComponent(itemId)}/restore`), SuggestionDismissedSchema),
  };
}

export type ImplantStore = ResourceStore<ImplantList> & { service: ImplantApi };

export function createImplantStore(service: ImplantApi): ImplantStore {
  return { ...createResourceStore(() => service.list()), service };
}

export const implantStore = createImplantStore(createImplantApi());
