// The phone's copy of the emergency card (Phase 9 D18). The last card the server sent, as the person's choices
// left it, is kept in the system keychain / keystore (expo-secure-store: encrypted by the phone, this device
// only, never backed up or restored elsewhere), so the card still opens with no signal. Secure store has a
// small per-value limit, so the JSON is cut into chunks of CHUNK_SIZE characters under numbered keys, with
// one small meta record that says whose it is and when it was saved.
//
// It belongs to one signed-in person. It is cleared when the session ends and when the signed-in user
// changes, from `startCardSnapshotCleanup()` (started with the app, the way session-cache.ts follows the auth
// service, not left to a screen). A read also checks the owner, so a copy can never be shown to another
// person. On the web preview there is no secure store, so the copy lives in memory only and is never written
// to browser storage. Nothing from the card goes to a log or a notification (rule 8, D15): errors are
// swallowed without their text.
import * as SecureStore from 'expo-secure-store';
import { usesSecureHardwareStore } from '../auth/secure-storage';
import { authService } from '../auth/auth-service';
import { currentScopeKey, subscribeScope } from '../profile/scope';
import { EmergencyCardSchema, type EmergencyCard } from './emergency-card-types';

/** Under the keychain's comfortable size (iOS warns above 2048 bytes). */
export const CHUNK_SIZE = 1500;
/** The most chunks ever read or cleared. A card is a few KB: this is only a guard. */
const MAX_CHUNKS = 40;
const VERSION = 1;
const META_KEY = 'ecard_snap_meta';
const chunkKey = (i: number) => `ecard_snap_${i}`;

export interface SnapshotStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface CardSnapshot {
  card: EmergencyCard;
  /** ISO 8601: when this phone saved the card the server sent. */
  savedAt: string;
}

interface Meta {
  v: number;
  userId: string;
  savedAt: string;
  chunks: number;
  length: number;
}

export interface SnapshotAuth {
  getSession(): { userId: string } | null;
  subscribe(listener: () => void): () => void;
  /** Resolves once the stored session has been restored. Before that, "no session" only means "not loaded yet". */
  waitForInitialization?(): Promise<void>;
}

export function secureSnapshotStorage(): SnapshotStorage {
  const memory = new Map<string, string>();
  return {
    async get(key) {
      if (!usesSecureHardwareStore()) return memory.get(key) ?? null;
      try {
        return await SecureStore.getItemAsync(key);
      } catch {
        return null;
      }
    },
    async set(key, value) {
      if (!usesSecureHardwareStore()) {
        memory.set(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    },
    async remove(key) {
      if (!usesSecureHardwareStore()) {
        memory.delete(key);
        return;
      }
      try {
        await SecureStore.deleteItemAsync(key);
      } catch {
        // Nothing stored.
      }
    },
  };
}

export interface CardSnapshotStore {
  /** The saved card, or null when there is none, it is another person's, or it cannot be read whole. */
  read(): Promise<CardSnapshot | null>;
  /** Saves the card for the signed-in person. Does nothing when nobody is signed in. Never throws. */
  write(card: EmergencyCard): Promise<void>;
  /** Removes the saved card, whoever it belongs to. Never throws. */
  clear(): Promise<void>;
  /** Clears the copy unless it belongs to the person signed in now. */
  syncWithSession(): Promise<void>;
}

export function createCardSnapshotStore(deps: {
  storage: SnapshotStorage;
  auth: SnapshotAuth;
  now?: () => Date;
  chunkSize?: number;
}): CardSnapshotStore {
  const { storage, auth } = deps;
  const now = deps.now ?? (() => new Date());
  const chunkSize = deps.chunkSize ?? CHUNK_SIZE;
  // One thing at a time, in the order asked, so a clear on sign-out is never overtaken by an earlier save.
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job, job);
    queue = next.catch(() => undefined);
    return next;
  };

  const readMeta = async (): Promise<Meta | null> => {
    try {
      const raw = await storage.get(META_KEY);
      if (!raw) return null;
      const meta = JSON.parse(raw) as Partial<Meta>;
      if (meta.v !== VERSION || typeof meta.userId !== 'string' || typeof meta.savedAt !== 'string') return null;
      if (!Number.isInteger(meta.chunks) || (meta.chunks as number) < 1 || (meta.chunks as number) > MAX_CHUNKS) return null;
      if (!Number.isInteger(meta.length) || (meta.length as number) < 1) return null;
      return meta as Meta;
    } catch {
      return null;
    }
  };

  const removeAll = async (): Promise<void> => {
    await storage.remove(META_KEY);
    for (let i = 0; i < MAX_CHUNKS; i += 1) await storage.remove(chunkKey(i));
  };

  const clearNow = async (): Promise<void> => {
    try {
      await removeAll();
    } catch {
      // Nothing more can be done here; the owner check on read still keeps the copy from another person.
    }
  };

  return {
    read: () =>
      enqueue(async () => {
        const session = auth.getSession();
        if (!session) return null;
        const meta = await readMeta();
        if (!meta) return null;
        if (meta.userId !== session.userId) {
          await clearNow();
          return null;
        }
        try {
          let json = '';
          for (let i = 0; i < meta.chunks; i += 1) {
            const part = await storage.get(chunkKey(i));
            if (part === null) return null;
            json += part;
          }
          if (json.length !== meta.length) return null;
          const parsed = EmergencyCardSchema.safeParse(JSON.parse(json));
          return parsed.success ? { card: parsed.data, savedAt: meta.savedAt } : null;
        } catch {
          return null;
        }
      }),

    write: (card) => {
      // Who it is for is decided now, not when the job runs.
      const userId = auth.getSession()?.userId ?? null;
      return enqueue(async () => {
        if (!userId || auth.getSession()?.userId !== userId) return;
        try {
          const json = JSON.stringify(card);
          const parts: string[] = [];
          for (let i = 0; i < json.length; i += chunkSize) parts.push(json.slice(i, i + chunkSize));
          if (parts.length === 0 || parts.length > MAX_CHUNKS) return;
          for (let i = 0; i < parts.length; i += 1) await storage.set(chunkKey(i), parts[i] as string);
          const meta: Meta = { v: VERSION, userId, savedAt: now().toISOString(), chunks: parts.length, length: json.length };
          await storage.set(META_KEY, JSON.stringify(meta));
          for (let i = parts.length; i < MAX_CHUNKS; i += 1) await storage.remove(chunkKey(i));
        } catch {
          // A copy that cannot be saved is not an error the person can act on.
          await clearNow();
        }
      });
    },

    clear: () => enqueue(clearNow),

    syncWithSession: () =>
      enqueue(async () => {
        const session = auth.getSession();
        if (!session) {
          await clearNow();
          return;
        }
        const meta = await readMeta();
        if (meta && meta.userId !== session.userId) await clearNow();
      }),
  };
}

/**
 * The saved card belongs to one (account, profile) (Phase 12): Mom's card is never shown as yours, nor the other
 * way round. The "user id" the store compares is the scope key `userId:profileId`.
 */
export const scopedSnapshotAuth: SnapshotAuth = {
  getSession: () => {
    const scope = currentScopeKey();
    return scope ? { userId: scope } : null;
  },
  subscribe: (listener) => subscribeScope(listener),
  waitForInitialization: () => authService.waitForInitialization(),
};

export const cardSnapshot: CardSnapshotStore = createCardSnapshotStore({ storage: secureSnapshotStorage(), auth: scopedSnapshotAuth });

/**
 * Follows the auth service for as long as the app runs: when the session ends (sign-out, expiry, deactivation,
 * account delete) or the signed-in user changes, the phone's copy is removed, whether or not any screen is
 * open. Also checks once now, for a copy left by an earlier run. Returns the unsubscribe.
 */
export function startCardSnapshotCleanup(auth: SnapshotAuth = scopedSnapshotAuth, store: CardSnapshotStore = cardSnapshot): () => void {
  // Until the saved session is restored, "no session" would wrongly look like a sign-out and wipe the copy.
  let restored = auth.waitForInitialization === undefined;
  let stopped = false;
  if (auth.waitForInitialization) {
    void auth.waitForInitialization().then(() => {
      restored = true;
      if (!stopped) void store.syncWithSession();
    });
  } else {
    void store.syncWithSession();
  }
  const unsubscribe = auth.subscribe(() => {
    if (restored) void store.syncWithSession();
  });
  return () => {
    stopped = true;
    unsubscribe();
  };
}
