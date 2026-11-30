// Health profile API (draft shapes, backend issue #14). Reached only behind the dev switch in
// services/config/healthProfile.ts. Identity comes from the token: no patient id is ever sent.
// Nothing here logs: measurements, allergens and reactions never reach a log (rule 8).
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import {
  AllergySchema,
  HealthProfileSchema,
  SuggestionSchema,
  type Allergy,
  type AllergyInput,
  type AllergenSuggestion,
  type HealthProfile,
  type HealthProfilePatch,
} from './health-profile-types';

/** The `data` of a `{ data }` reply, checked against its schema. */
async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

export interface HealthProfileApi {
  get(): Promise<HealthProfile>;
  save(patch: HealthProfilePatch): Promise<HealthProfile>;
  suggestions(query: string): Promise<AllergenSuggestion[]>;
  addAllergy(input: AllergyInput): Promise<Allergy>;
  updateAllergy(id: string, input: AllergyInput): Promise<Allergy>;
  /** Soft delete on the server: history is kept, the person sees it gone. */
  deleteAllergy(id: string): Promise<void>;
}

export function createHealthProfileApi(client: ApiClient = api): HealthProfileApi {
  return {
    get: () => data(client.get('/patient/health-profile'), HealthProfileSchema),
    save: (patch) => data(client.put('/patient/health-profile', patch), HealthProfileSchema),
    async suggestions(query) {
      const q = query.trim();
      if (q.length < 2) return [];
      const r = await data(
        client.get(`/patient/allergies/suggestions?q=${encodeURIComponent(q)}`),
        z.object({ suggestions: z.array(SuggestionSchema) }),
      );
      return r.suggestions;
    },
    addAllergy: (input) => data(client.post('/patient/allergies', input), AllergySchema),
    updateAllergy: (id, input) => data(client.patch(`/patient/allergies/${encodeURIComponent(id)}`, input), AllergySchema),
    async deleteAllergy(id) {
      await client.delete(`/patient/allergies/${encodeURIComponent(id)}`);
    },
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

export const healthProfileStore = createHealthProfileStore(createHealthProfileApi());
