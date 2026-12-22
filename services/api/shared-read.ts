// One answer for the same read asked several times at once. A screen is made of parts that each ask for what they
// need (Today alone asked for the account four times and this phone's reminder setting five times), and every
// request counts against the gateway's limit (throttle.ts). Callers that ask for the same thing while a request is
// in flight, or within a moment of its answer, share that one answer.
//
// Nothing is kept past `freshMs`, nothing is written to disk and nothing here logs (rule 8). Any write empties the
// lot, so a read after a save always goes to the server.

/** How long an answer may be handed to another caller. Short: this joins up one screen's parts, it is not a cache. */
export const SHARED_READ_FRESH_MS = 2000;

interface Entry {
  promise: Promise<unknown>;
  /** Epoch ms the answer arrived, or null while in flight. */
  settledAt: number | null;
}

export interface SharedReads {
  /** `send` runs unless the same `key` is in flight or was answered within `freshMs`. A failure is never kept. */
  share<T>(key: string, send: () => Promise<T>, freshMs?: number): Promise<T>;
  /** Forget every answer: called before and after each write, and when the person or the profile changes. */
  clear(): void;
}

export function createSharedReads(now: () => number = Date.now): SharedReads {
  let entries = new Map<string, Entry>();
  return {
    share<T>(key: string, send: () => Promise<T>, freshMs: number = SHARED_READ_FRESH_MS): Promise<T> {
      const t = now();
      for (const [k, e] of entries) if (e.settledAt !== null && t - e.settledAt >= freshMs) entries.delete(k);
      const hit = entries.get(key);
      if (hit) return hit.promise as Promise<T>;
      const mine = entries;
      const entry: Entry = { promise: Promise.resolve(), settledAt: null };
      entry.promise = send().then(
        (value) => {
          entry.settledAt = now();
          return value;
        },
        (err) => {
          if (mine.get(key) === entry) mine.delete(key);
          throw err;
        },
      );
      entries.set(key, entry);
      return entry.promise as Promise<T>;
    },
    clear() {
      // A new map, so an answer still on its way lands in the old one and is never handed out after a write.
      entries = new Map();
    },
  };
}

/** The app's one set: the API client and the account client both use it, so a write through either empties it. */
export const sharedReads = createSharedReads();
