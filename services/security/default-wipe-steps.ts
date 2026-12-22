// The steps of the local wipe (D12, ED-01 §4). Imported once by the app root, so they are in place before
// any session can end. Each step removes what the phone holds for the signed-in person:
//   - the emergency card's saved copy in the secure store (P9 D18);
//   - the unsent dose-updates queue key in the secure store (D14);
//   - the person's saved medicines and doses (AsyncStorage);
//   - scheduled and delivered reminders (P8 D8);
//   - any downloaded export file still in the cache (D18).
// The in-memory session caches empty themselves when the session ends (session-cache.ts).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cardSnapshot } from '../emergency/card-snapshot';
import { medicationStore } from '../medications/medication-store';
import { cancelEverything } from '../reminders/native';
import { cancelProfileNotifications } from '../notifications/profile-notifications';
import { doseQueue } from '../offline/dose-queue';
import { registerProfileWipeStep } from '../profile/profile-wipe';
import { scopeKeyFor } from '../profile/acting-profile';
import { secureSnapshotStorage, type SnapshotStorage } from '../emergency/card-snapshot';
import { destroyCacheKey } from './at-rest';
import { registerWipeStep } from './local-wipe';

/** The dose queue's secure-store keys (D14): one small record and numbered chunks, like the card copy. */
export const DOSE_QUEUE_META_KEY = 'dose_queue_meta';
export const doseQueueChunkKey = (i: number) => `dose_queue_${i}`;
/** More than any queue can hold: only a guard on the clearing loop. */
export const DOSE_QUEUE_MAX_CHUNKS = 200;

/** Where the queue lives (the secure store; memory on the web preview). The offline queue (T11) uses this too. */
export const doseQueueStorage: SnapshotStorage = secureSnapshotStorage();

/** Removes the queue's record and every chunk. Never throws. */
export async function clearDoseQueue(storage: SnapshotStorage = doseQueueStorage): Promise<void> {
  await storage.remove(DOSE_QUEUE_META_KEY).catch(() => {});
  for (let i = 0; i < DOSE_QUEUE_MAX_CHUNKS; i += 1) await storage.remove(doseQueueChunkKey(i)).catch(() => {});
}

/** Export files that were saved to the cache for the person to keep or share (T12 registers where). */
export const EXPORT_CACHE_PREFIX = 'ayoreni-export';

async function clearExportCache(): Promise<void> {
  try {
    const { Paths, Directory } = await import('expo-file-system');
    const dir = new Directory(Paths.cache);
    for (const entry of dir.list()) {
      if (entry.name.startsWith(EXPORT_CACHE_PREFIX)) entry.delete();
    }
  } catch {
    // Nothing to clear here (web, tests): no export file was ever written.
  }
}

export function registerDefaultWipeSteps(): void {
  registerWipeStep({ name: 'emergency-card-copy', run: () => cardSnapshot.clear() });
  registerWipeStep({ name: 'dose-queue', run: () => clearDoseQueue() });
  registerWipeStep({ name: 'medicines-and-doses', run: () => medicationStore.clearUserStorage() });
  registerWipeStep({ name: 'reminders', reminders: true, run: () => cancelEverything() });
  registerWipeStep({ name: 'export-files', run: clearExportCache });
  registerWipeStep({
    name: 'preference-leftovers',
    // The caches AsyncStorage still holds that belong to the person, not to the phone's settings.
    run: async () => {
      const keys = (await AsyncStorage.getAllKeys?.()) ?? [];
      const mine = keys.filter((k) => k.startsWith('@myhealthapp/persisted_'));
      if (mine.length > 0) await AsyncStorage.multiRemove(mine);
      await destroyCacheKey();
    },
  });
}

/** When access to one managed profile ends. In-memory caches already empty themselves on the switch back. */
export function registerDefaultProfileWipeSteps(): void {
  registerProfileWipeStep((_userId, profileId) => cancelProfileNotifications(profileId));
  registerProfileWipeStep((_userId, profileId) => doseQueue.dropProfile(profileId));
  registerProfileWipeStep((userId, profileId) => medicationStore.clearScope(scopeKeyFor(userId, profileId)));
  registerProfileWipeStep(() => cardSnapshot.syncWithSession());
  // An export file is not marked with whose it is; it can always be downloaded again.
  registerProfileWipeStep(clearExportCache);
}

registerDefaultWipeSteps();
registerDefaultProfileWipeSteps();
