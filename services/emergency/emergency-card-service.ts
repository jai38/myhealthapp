// Emergency card API (api.md, "The emergency card", Phase 9 T4). Identity comes from the token: no patient
// id is ever sent. GET writes nothing. PUT sends only the keys that changed.
import { api, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import { EmergencyCardSchema, type CardSettingsPatch, type EmergencyCard } from './emergency-card-types';

export interface EmergencyCardApi {
  /** GET /patient/emergency-card: the card from confirmed data, with the person's choices applied. */
  get(): Promise<EmergencyCard>;
  /** PUT /patient/emergency-card/settings: only the changed keys. 404 for an id that is not the person's. */
  saveSettings(patch: CardSettingsPatch, ifMatch?: string | null): Promise<EmergencyCard>;
  /** POST /patient/emergency-card/reviewed ("It's Correct"): no body. */
  markReviewed(): Promise<EmergencyCard>;
}

export function createEmergencyCardApi(client: ApiClient = api): EmergencyCardApi {
  return {
    get: () => replyData(client.get('/patient/emergency-card'), EmergencyCardSchema),
    saveSettings: (patch, ifMatch) => replyData(client.put('/patient/emergency-card/settings', patch, undefined, ifMatch), EmergencyCardSchema),
    markReviewed: () => replyData(client.post('/patient/emergency-card/reviewed', {}), EmergencyCardSchema),
  };
}

export const emergencyCardApi = createEmergencyCardApi();
