// Health profile API (api.md, "Health profile and allergies"). Identity comes from the token: no
// patient id is ever sent.
// Nothing here logs: measurements, allergens and reactions never reach a log (rule 8).
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import {
  AllergyMatchesSchema,
  AllergyDetailSchema,
  AllergySchema,
  HealthProfileSchema,
  RemovedAllergySchema,
  type Allergy,
  type AllergyDetail,
  type AllergyInput,
  type AllergyMatch,
  type HealthProfile,
  type HealthProfilePatch,
  type ReactionInput,
  type RemovalReason,
  type RemovedAllergy,
} from './health-profile-types';

/** The `data` of a `{ data }` reply, checked against its schema. */
async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

export interface HealthProfileApi {
  get(): Promise<HealthProfile>;
  /** PUT /patient/health-profile. `ifMatch` is the `updatedAt` of the last read (D15). */
  save(patch: HealthProfilePatch, ifMatch?: string | null): Promise<HealthProfile>;
  addAllergy(input: AllergyInput): Promise<Allergy>;
  /** PATCH /patient/allergies/:id. `ifMatch` is the entry's `updatedAt` from the last read (D15). */
  updateAllergy(id: string, input: AllergyInput, ifMatch?: string | null): Promise<Allergy>;
  /** Soft delete on the server: history is kept, the person sees it gone. The reason is optional. */
  deleteAllergy(id: string, reason?: RemovalReason | null): Promise<void>;
  /** GET /patient/allergies/:id (PR-02 Screen B): the entry, its history and the medicines with that name. */
  getAllergy(id: string): Promise<AllergyDetail>;
  /** The server's check of a medicine name against the person's allergy entries. Information only. */
  matchAllergies(name: string): Promise<AllergyMatch[]>;
  /** GET /patient/allergies/removed. */
  listRemoved(): Promise<RemovedAllergy[]>;
  /** POST /patient/allergies/:id/restore. 409 ALLERGY_ALREADY_LISTED when the name was added again. */
  restoreAllergy(id: string): Promise<Allergy>;
  /** The reaction routes each return the whole entry. */
  addReaction(id: string, reaction: ReactionInput): Promise<Allergy>;
  updateReaction(id: string, reactionId: string, reaction: ReactionInput): Promise<Allergy>;
  deleteReaction(id: string, reactionId: string): Promise<Allergy>;
}

const enc = encodeURIComponent;

export function createHealthProfileApi(client: ApiClient = api): HealthProfileApi {
  return {
    get: () => data(client.get('/patient/health-profile'), HealthProfileSchema),
    save: (patch, ifMatch) => data(client.put('/patient/health-profile', patch, undefined, ifMatch), HealthProfileSchema),
    addAllergy: (input) => data(client.post('/patient/allergies', input), AllergySchema),
    updateAllergy: (id, input, ifMatch) => data(client.patch(`/patient/allergies/${encodeURIComponent(id)}`, input, undefined, ifMatch), AllergySchema),
    async deleteAllergy(id, reason) {
      await client.delete(`/patient/allergies/${enc(id)}`, undefined, reason ? { reason } : undefined);
    },
    async matchAllergies(name) {
      const r = await data(client.get(`/patient/allergies/match?name=${encodeURIComponent(name.trim().slice(0, 200))}`), AllergyMatchesSchema);
      return r.matches;
    },
    getAllergy: (id) => data(client.get(`/patient/allergies/${enc(id)}`), AllergyDetailSchema),
    listRemoved: () => data(client.get('/patient/allergies/removed'), z.array(RemovedAllergySchema)),
    restoreAllergy: (id) => data(client.post(`/patient/allergies/${enc(id)}/restore`), AllergySchema),
    addReaction: (id, reaction) => data(client.post(`/patient/allergies/${enc(id)}/reactions`, reaction), AllergySchema),
    updateReaction: (id, reactionId, reaction) => data(client.patch(`/patient/allergies/${enc(id)}/reactions/${enc(reactionId)}`, reaction), AllergySchema),
    deleteReaction: (id, reactionId) => data(client.delete(`/patient/allergies/${enc(id)}/reactions/${enc(reactionId)}`), AllergySchema),
  };
}

// ---- A shared copy, so Today's card and the Profile tab show the same details ----------------

type Listener = (profile: HealthProfile | null) => void;

export function createHealthProfileStore(service: HealthProfileApi) {
  let current: HealthProfile | null = null;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l(current));
  return {
    service,
    get: () => current,
    set(profile: HealthProfile | null) {
      current = profile;
      emit();
    },
    async load(): Promise<HealthProfile> {
      const profile = await service.get();
      current = profile;
      emit();
      return profile;
    },
    subscribe(listener: Listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type HealthProfileStore = ReturnType<typeof createHealthProfileStore>;

export const healthProfileApi = createHealthProfileApi();
export const healthProfileStore = createHealthProfileStore(healthProfileApi);
