// The offline dose queue (Phase 10 D14, ED-01 §6). Only a person's own explicit dose action made while the phone
// cannot reach the server is kept here: Mark as Taken, Skip, Missed (S07) and Undo (rule 14). Nothing creates an
// entry by itself: not a reminder, a delivered or snoozed notification, a reload or a replay (rules 14, 15).
//
// Storage is the secure store (chunked, this device only), keyed to the signed-in user, and each entry to the
// PROFILE it was tapped on (Phase 12): `list()` and `refused()` show only the current profile's, so nothing tapped
// on Mom's profile appears on yours. Switching profile never drops an entry; the replay sends each one to its own
// profile. An entry without a profile (saved before Phase 12) is the person's own. An entry holds a course id,
// the dose's date and time, the status, the tap time and a `clientEntryId`: no names, no reasons beyond the code
// the server already knows (rule 8). It is cleared by the D12 wipe and never dropped by age.
//
// Collapsing on the phone: Taken then Undo while offline sends nothing, and a change to a dose that is still
// queued rewrites that entry (it keeps its place in tap order).
import { markDoseRecorded, unmarkDoseRecorded } from '../reminders/recorded';
import { authService } from '../auth/auth-service';
import {
  DOSE_QUEUE_MAX_CHUNKS,
  DOSE_QUEUE_META_KEY,
  doseQueueChunkKey,
  doseQueueStorage,
} from '../security/default-wipe-steps';
import { registerUnsentCounter, registerWipeStep } from '../security/local-wipe';
import type { SnapshotStorage } from '../emergency/card-snapshot';
import { getActingProfile } from '../profile/acting-profile';

export const CHUNK = 1500;
const VERSION = 1;

export type QueuedStatus = 'taken' | 'skipped' | 'missed';

export interface QueuedDose {
  /** The UUID sent as `clientEntryId`; one per action, so a repeat after a lost reply is one entry. */
  id: string;
  kind: 'record' | 'undo';
  courseId: string;
  scheduledDate: string;
  scheduledTime: string;
  /** Record only: the dose's instant (T5-04). Missing on entries saved by an older app. */
  scheduledAt?: string;
  /** Record only. */
  status?: QueuedStatus;
  /** Record only: the time the person said they took it (Mark as Taken: the tap time). */
  actualAt?: string;
  skipReason?: string;
  /** Undo only: the server's entry to remove (an entry that was already sent). */
  entryId?: string;
  /** When the person tapped (ISO). Tap order is the order of the list. */
  tappedAt: string;
  /** The profile the tap was about. Missing: the person's own (saved before Phase 12). */
  profileId?: string;
}

export type RefusedReason = 'exists' | 'gone' | 'notStarted' | 'rejected';

/** An update the server refused on replay (ED-01 §6). The server's entry wins; the person is told. */
export interface RefusedDose {
  id: string;
  courseId: string;
  scheduledDate: string;
  scheduledTime: string;
  reason: RefusedReason;
  at: string;
  profileId?: string;
}

interface Payload {
  v: number;
  userId: string;
  items: QueuedDose[];
  refused: RefusedDose[];
}

interface Meta {
  v: number;
  userId: string;
  chunks: number;
  length: number;
  /** Which half of the chunk keys holds this copy; absent (an older app) is the first. */
  gen?: number;
}

export interface QueueAuth {
  getSession(): { userId: string } | null;
}

export interface DoseKeyParts {
  courseId: string;
  scheduledDate: string;
  scheduledTime: string;
}

export const sameDose = (a: DoseKeyParts, b: DoseKeyParts) =>
  a.courseId === b.courseId && a.scheduledDate === b.scheduledDate && a.scheduledTime === b.scheduledTime;

export type RecordInput = DoseKeyParts & {
  status: QueuedStatus;
  scheduledAt?: string;
  actualAt?: string;
  skipReason?: string;
  /** The id this tap was already sent with, when the connection dropped mid-request: a repeat is then one entry. */
  clientEntryId?: string;
};

export interface DoseQueue {
  /** What waits to be sent, in tap order, for the signed-in person and the CURRENT profile only. */
  list(): Promise<QueuedDose[]>;
  /** Everything that waits for the signed-in person, every profile. The replay sends from this. */
  listAll(): Promise<QueuedDose[]>;
  /** Updates the server refused that the person has not yet seen. */
  refused(): Promise<RefusedDose[]>;
  /** How many wait: a number only (rule 8). Readable after the session has ended, until the wipe clears it. */
  count(): Promise<number>;
  /** Saves a record action, rewriting a queued one for the same dose. Returns the entry, or null with no session. */
  enqueueRecord(input: RecordInput, tappedAt: Date): Promise<QueuedDose | null>;
  /** Undo of an entry the server already holds. A queued record of that dose is dropped instead (nothing is sent). */
  enqueueUndo(input: DoseKeyParts & { entryId: string }, tappedAt: Date): Promise<'collapsed' | 'queued' | 'none'>;
  /** Undo of a dose that is only queued here: removes it, so nothing is sent. True when something was removed. */
  cancel(dose: DoseKeyParts): Promise<boolean>;
  /** The head, removed after it was sent or refused. */
  settle(id: string, outcome: 'sent' | { refused: RefusedReason }, at: Date): Promise<void>;
  dismissRefused(id: string): Promise<void>;
  /** Deletes what is held for one profile (access to it ended), sent or refused. */
  dropProfile(profileId: string): Promise<void>;
  /** Deletes everything held, for anyone. Never throws. */
  clear(): Promise<void>;
  /** Clears what belongs to another person than the one signed in now. */
  syncWithSession(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

/** Which profile is current, and the person's own. null: no profile in play (signed out, or a test without one). */
export interface QueueScope {
  profileId: string;
  ownProfileId: string;
}
const actingScope = (): QueueScope | null => {
  const a = getActingProfile();
  return a ? { profileId: a.profileId, ownProfileId: a.ownProfileId } : null;
};

/** Each of the two copies of the queue (T3-06) has half of the chunk keys the wipe clears. */
const HALF = DOSE_QUEUE_MAX_CHUNKS / 2;
const baseOf = (meta: { gen?: number }): number => (meta.gen === 1 ? HALF : 0);

export function createDoseQueue(deps: {
  storage: SnapshotStorage;
  auth: QueueAuth;
  newId: () => string;
  chunkSize?: number;
  scope?: () => QueueScope | null;
}): DoseQueue {
  const { storage, auth } = deps;
  const scope = deps.scope ?? actingScope;
  /** The profile an entry belongs to; an entry from before Phase 12 is the person's own. */
  const profileOf = (i: { profileId?: string }): string | null => i.profileId ?? scope()?.ownProfileId ?? null;
  const inScope = (i: { profileId?: string }): boolean => {
    const sc = scope();
    return sc === null || profileOf(i) === sc.profileId;
  };
  const stamp = (): { profileId?: string } => {
    const sc = scope();
    return sc ? { profileId: sc.profileId } : {};
  };
  const chunkSize = deps.chunkSize ?? CHUNK;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  // One thing at a time, in the order asked.
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T>(job: () => Promise<T>): Promise<T> => {
    const next = chain.then(job, job);
    chain = next.catch(() => undefined);
    return next;
  };

  const readMeta = async (): Promise<Meta | null> => {
    try {
      const raw = await storage.get(DOSE_QUEUE_META_KEY);
      if (!raw) return null;
      const m = JSON.parse(raw) as Partial<Meta>;
      if (m.v !== VERSION || typeof m.userId !== 'string') return null;
      if (!Number.isInteger(m.chunks) || (m.chunks as number) < 1 || (m.chunks as number) > DOSE_QUEUE_MAX_CHUNKS) return null;
      if (!Number.isInteger(m.length)) return null;
      return m as Meta;
    } catch {
      return null;
    }
  };

  const readPayload = async (): Promise<Payload | null> => {
    const meta = await readMeta();
    if (!meta) return null;
    try {
      let json = '';
      for (let i = 0; i < meta.chunks; i += 1) {
        const part = await storage.get(doseQueueChunkKey(baseOf(meta) + i));
        if (part === null) return null;
        json += part;
      }
      if (json.length !== meta.length) return null;
      const p = JSON.parse(json) as Payload;
      if (p.v !== VERSION || p.userId !== meta.userId || !Array.isArray(p.items) || !Array.isArray(p.refused)) return null;
      return p;
    } catch {
      return null;
    }
  };

  const removeAll = async () => {
    await storage.remove(DOSE_QUEUE_META_KEY).catch(() => {});
    for (let i = 0; i < DOSE_QUEUE_MAX_CHUNKS; i += 1) await storage.remove(doseQueueChunkKey(i)).catch(() => {});
  };

  const writePayload = async (p: Payload): Promise<void> => {
    const old = await readMeta();
    const dropOld = async () => {
      if (!old) return;
      for (let i = 0; i < old.chunks; i += 1) await storage.remove(doseQueueChunkKey(baseOf(old) + i)).catch(() => {});
    };
    if (p.items.length === 0 && p.refused.length === 0) {
      await storage.remove(DOSE_QUEUE_META_KEY).catch(() => {});
      await dropOld();
      return;
    }
    const json = JSON.stringify(p);
    const parts: string[] = [];
    for (let i = 0; i < json.length; i += chunkSize) parts.push(json.slice(i, i + chunkSize));
    if (parts.length > HALF) throw new Error('queue-too-large');
    // Written beside the copy the meta record still points to, then swapped in by one write of the meta (T3-06): a kill
    // at any point leaves a whole copy, the old one or the new one.
    const gen = old && (old.gen ?? 0) === 0 ? 1 : 0;
    for (let i = 0; i < parts.length; i += 1) await storage.set(doseQueueChunkKey(gen * HALF + i), parts[i] as string);
    const meta: Meta = { v: VERSION, userId: p.userId, chunks: parts.length, length: json.length, gen };
    await storage.set(DOSE_QUEUE_META_KEY, JSON.stringify(meta));
    await dropOld();
  };

  /** The signed-in person's payload; another person's is deleted at once and never shown. */
  const mine = async (): Promise<Payload | null> => {
    const session = auth.getSession();
    if (!session) return null;
    const p = await readPayload();
    if (!p) return null;
    if (p.userId !== session.userId) {
      await removeAll();
      return null;
    }
    return p;
  };

  const empty = (userId: string): Payload => ({ v: VERSION, userId, items: [], refused: [] });

  return {
    list: () => serial(async () => ((await mine())?.items ?? []).filter(inScope)),
    listAll: () => serial(async () => (await mine())?.items ?? []),
    refused: () => serial(async () => ((await mine())?.refused ?? []).filter(inScope)),
    count: () =>
      serial(async () => {
        const p = await readPayload();
        return p ? p.items.length : 0;
      }),

    enqueueRecord: (input, tappedAt) =>
      serial(async () => {
        const session = auth.getSession();
        if (!session) return null;
        const p = (await mine()) ?? empty(session.userId);
        const entry: QueuedDose = {
          id: input.clientEntryId ?? deps.newId(),
          kind: 'record',
          courseId: input.courseId,
          scheduledDate: input.scheduledDate,
          scheduledTime: input.scheduledTime,
          status: input.status,
          ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
          ...(input.actualAt ? { actualAt: input.actualAt } : {}),
          ...(input.skipReason ? { skipReason: input.skipReason } : {}),
          tappedAt: tappedAt.toISOString(),
          ...stamp(),
        };
        // A change to a dose that is still queued rewrites it in place. A new id: the old body may not match.
        const at = p.items.findIndex((i) => i.kind === 'record' && sameDose(i, input) && inScope(i));
        if (at >= 0) p.items[at] = entry;
        else p.items.push(entry);
        await writePayload(p);
        emit();
        void markDoseRecorded({ courseId: input.courseId, date: input.scheduledDate, time: input.scheduledTime });
        return entry;
      }),

    enqueueUndo: (input, tappedAt) =>
      serial(async () => {
        const session = auth.getSession();
        if (!session) return 'none';
        void unmarkDoseRecorded({ courseId: input.courseId, date: input.scheduledDate, time: input.scheduledTime });
        const p = (await mine()) ?? empty(session.userId);
        const at = p.items.findIndex((i) => i.kind === 'record' && sameDose(i, input) && inScope(i));
        if (at >= 0) {
          p.items.splice(at, 1);
          await writePayload(p);
          emit();
          return 'collapsed';
        }
        // A second Undo of the same entry is the same Undo (T3-07).
        if (p.items.some((i) => i.kind === 'undo' && i.entryId === input.entryId)) return 'queued';
        p.items.push({
          id: deps.newId(),
          kind: 'undo',
          courseId: input.courseId,
          scheduledDate: input.scheduledDate,
          scheduledTime: input.scheduledTime,
          entryId: input.entryId,
          tappedAt: tappedAt.toISOString(),
          ...stamp(),
        });
        await writePayload(p);
        emit();
        return 'queued';
      }),

    cancel: (dose) =>
      serial(async () => {
        const p = await mine();
        if (!p) return false;
        const at = p.items.findIndex((i) => i.kind === 'record' && sameDose(i, dose) && inScope(i));
        if (at < 0) return false;
        p.items.splice(at, 1);
        await writePayload(p);
        void unmarkDoseRecorded({ courseId: dose.courseId, date: dose.scheduledDate, time: dose.scheduledTime });
        emit();
        return true;
      }),

    settle: (id, outcome, at) =>
      serial(async () => {
        const p = await mine();
        if (!p) return;
        const idx = p.items.findIndex((i) => i.id === id);
        if (idx < 0) return;
        const [item] = p.items.splice(idx, 1) as [QueuedDose];
        if (outcome !== 'sent') {
          p.refused.push({
            id: item.id,
            courseId: item.courseId,
            scheduledDate: item.scheduledDate,
            scheduledTime: item.scheduledTime,
            reason: outcome.refused,
            at: at.toISOString(),
            ...(item.profileId ? { profileId: item.profileId } : {}),
          });
        }
        await writePayload(p);
        emit();
      }),

    dismissRefused: (id) =>
      serial(async () => {
        const p = await mine();
        if (!p) return;
        p.refused = p.refused.filter((r) => r.id !== id);
        await writePayload(p);
        emit();
      }),

    dropProfile: (profileId) =>
      serial(async () => {
        const p = await mine();
        if (!p) return;
        const items = p.items.filter((i) => i.profileId !== profileId);
        const refused = p.refused.filter((r) => r.profileId !== profileId);
        if (items.length === p.items.length && refused.length === p.refused.length) return;
        await writePayload({ ...p, items, refused });
        emit();
      }),

    clear: () =>
      serial(async () => {
        await removeAll();
        emit();
      }),

    syncWithSession: () =>
      serial(async () => {
        const session = auth.getSession();
        // No session: the wipe on sign-out clears it (after counting it for the note). Only another person's goes here.
        if (!session) return;
        const meta = await readMeta();
        if (meta && meta.userId !== session.userId) {
          await removeAll();
          emit();
        }
      }),

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function newClientEntryId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
}

export const doseQueue: DoseQueue = createDoseQueue({ storage: doseQueueStorage, auth: authService, newId: newClientEntryId });

// The wipe clears it (D12) and the sign-in note counts it first (AT-ED-11).
registerWipeStep({ name: 'dose-queue', run: () => doseQueue.clear() });
registerUnsentCounter(() => doseQueue.count());

/** Follows the auth service: another person signing in never sees the last person's queue. */
export function startDoseQueueCleanup(auth: { subscribe(l: () => void): () => void } = authService, queue: DoseQueue = doseQueue): () => void {
  void queue.syncWithSession();
  return auth.subscribe(() => void queue.syncWithSession());
}
