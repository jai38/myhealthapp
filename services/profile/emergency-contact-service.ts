// Emergency contact (Plan v2 Phase 3, D4): a name, a relationship and a phone number. Only the
// patient sees it in this phase. Shapes follow ayoreni-docs docs/contracts/api.md, "Emergency
// contact". PUT replaces the whole contact; DELETE removes it. No patient id is ever sent.
import { z } from 'zod';
import { api, type ApiClient } from '../api/client';
import { createResourceStore, replyData, type ResourceStore } from './resource-store';

export const EmergencyContactSchema = z.object({
  name: z.string().nullish(),
  relationship: z.string().nullish(),
  /** E.164, as the server returns it. */
  phone: z.string().nullish(),
  updatedAt: z.string().optional(),
});
export type EmergencyContact = z.infer<typeof EmergencyContactSchema>;

/** What the person typed. A blank part is stored as missing. */
export interface EmergencyContactInput {
  name?: string | null;
  relationship?: string | null;
  phone?: string | null;
}

export interface EmergencyContactApi {
  /** null when none is saved. */
  get(): Promise<EmergencyContact | null>;
  /** PUT. `ifMatch` is the `updatedAt` of the last read (D15); a contact removed elsewhere is 409 CHANGED_ELSEWHERE. */
  save(input: EmergencyContactInput, ifMatch?: string | null): Promise<EmergencyContact>;
  remove(): Promise<void>;
}

export function createEmergencyContactApi(client: ApiClient = api): EmergencyContactApi {
  return {
    get: () => replyData(client.get('/patient/emergency-contact'), EmergencyContactSchema.nullable()),
    save: (input, ifMatch) => replyData(client.put('/patient/emergency-contact', input, undefined, ifMatch), EmergencyContactSchema),
    async remove() {
      await client.delete('/patient/emergency-contact');
    },
  };
}

/** `contact: null` is loaded and none saved; a store that holds null itself has not loaded yet. */
export interface EmergencyContactState {
  contact: EmergencyContact | null;
}

export type EmergencyContactStore = ResourceStore<EmergencyContactState> & { service: EmergencyContactApi };

export function createEmergencyContactStore(service: EmergencyContactApi): EmergencyContactStore {
  return { ...createResourceStore<EmergencyContactState>(async () => ({ contact: await service.get() })), service };
}

export const emergencyContactStore = createEmergencyContactStore(createEmergencyContactApi());
