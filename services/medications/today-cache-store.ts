// The last Today the server sent, kept on the phone so a restart with no connection still shows the saved doses and
// one can be recorded (T08-06, SYNC-001). Sealed like the other medicine caches (M6), one copy per (account,
// profile), and under `persisted_` so the sign-out wipe removes it. A copy that cannot be read is no copy. It is only
// ever shown: nothing here records or implies a dose (rules 14, 15).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { TodaySchema, type Today } from '../medicines/medicine-types';
import { openFromStorage, sealForStorage } from '../security/at-rest';
import { currentScopeKey } from '../profile/scope';
import { scopeKeyFor } from '../profile/acting-profile';
import { registerProfileWipeStep } from '../profile/profile-wipe';

export const TODAY_KEY_PREFIX = '@myhealthapp/persisted_today_';

const SavedSchema = z.object({ today: TodaySchema, at: z.number(), hasCourses: z.boolean().nullable() });
export interface SavedToday {
  today: Today;
  at: number;
  hasCourses: boolean | null;
}

export async function saveToday(value: SavedToday): Promise<void> {
  const scope = currentScopeKey();
  if (!scope) return;
  try {
    const sealed = await sealForStorage(JSON.stringify(value));
    // The person or profile changed while sealing: nothing is written under the wrong name.
    if (currentScopeKey() !== scope) return;
    await AsyncStorage.setItem(TODAY_KEY_PREFIX + scope, sealed);
  } catch {
    // Not kept: the next successful load tries again. Never stored unsealed.
  }
}

export async function loadToday(): Promise<SavedToday | null> {
  const scope = currentScopeKey();
  if (!scope) return null;
  try {
    const stored = await AsyncStorage.getItem(TODAY_KEY_PREFIX + scope);
    if (!stored) return null;
    const opened = await openFromStorage(stored);
    if (opened.kind === 'unreadable' || currentScopeKey() !== scope) return null;
    const parsed = SavedSchema.safeParse(JSON.parse(opened.text));
    return parsed.success ? (parsed.data as SavedToday) : null;
  } catch {
    return null;
  }
}

registerProfileWipeStep((userId, profileId) => AsyncStorage.removeItem(TODAY_KEY_PREFIX + scopeKeyFor(userId, profileId)));
