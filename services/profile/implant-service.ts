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
  source: z.string().nullish(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Implant = z.infer<typeof ImplantSchema>;

export const ImplantListSchema = z.object({
  implants: z.array(ImplantSchema),
  removed: z.array(ImplantSchema),
});
export type ImplantList = z.infer<typeof ImplantListSchema>;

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
  remove(id: string, reason: RemovalReason | null): Promise<void>;
  restore(id: string): Promise<Implant>;
}

const path = (id: string) => `/patient/implants/${encodeURIComponent(id)}`;

export function createImplantApi(client: ApiClient = api): ImplantApi {
  return {
    list: () => replyData(client.get('/patient/implants'), ImplantListSchema),
    add: (input) => replyData(client.post('/patient/implants', input), ImplantSchema),
    update: (id, input) => replyData(client.patch(path(id), input), ImplantSchema),
    async remove(id, reason) {
      await client.request(path(id), { method: 'DELETE', body: reason ? JSON.stringify({ reason }) : undefined });
    },
    restore: (id) => replyData(client.post(`${path(id)}/restore`), ImplantSchema),
  };
}

export type ImplantStore = ResourceStore<ImplantList> & { service: ImplantApi };

export function createImplantStore(service: ImplantApi): ImplantStore {
  return { ...createResourceStore(() => service.list()), service };
}

export const implantStore = createImplantStore(createImplantApi());
