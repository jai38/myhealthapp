// TEST ONLY. A dose queue held in memory for a synthetic signed-in person, so a Today render needs no secure store.
import { createDoseQueue, type DoseQueue } from '../../../services/offline/dose-queue';
import type { SnapshotStorage } from '../../../services/emergency/card-snapshot';

export function memoryQueue(userId: string | null = 'usr_t_1'): DoseQueue & { session: { userId: string } | null; map: Map<string, string> } {
  const map = new Map<string, string>();
  const storage: SnapshotStorage = {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => void map.set(k, v),
    remove: async (k) => void map.delete(k),
  };
  const auth = { session: userId ? { userId } : null, getSession() { return auth.session; } };
  let n = 0;
  const queue = createDoseQueue({ storage, auth, newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` });
  return Object.assign(queue, { map, get session() { return auth.session; }, set session(v) { auth.session = v; } });
}
