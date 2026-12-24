// GET /account/pauses for the profile on screen (T07-04). Through the patient-data client, which sends
// X-Profile-Id and refuses a reply about anyone else. The spans are for display only (rules 14 and 15).
import { z } from 'zod';
import { api, type ApiClient } from '../api/client';
import type { AccountPause } from '../auth/phone-auth-client';

const PausesSchema = z.object({ data: z.array(z.object({ startedAt: z.string(), endedAt: z.string() })) });

export async function profilePauses(client: Pick<ApiClient, 'get'> = api): Promise<AccountPause[]> {
  return (await client.get('/account/pauses', PausesSchema)).data;
}
