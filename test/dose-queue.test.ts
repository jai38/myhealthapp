// Phase 10 D14 / ED-01 §6: the offline dose queue. AT-ED-06, 07, 08, 11 and the invariants (rules 14, 15).
// Synthetic data only.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { ApiError } from '../services/api/client';
import { createDoseQueue } from '../services/offline/dose-queue';
import { bodyFor, classify, createReplayer, type ReplayApi } from '../services/offline/dose-replay';
import { DOSE_QUEUE_META_KEY, clearDoseQueue, doseQueueChunkKey } from '../services/security/default-wipe-steps';
import type { SnapshotStorage } from '../services/emergency/card-snapshot';
import type { IntakeResult } from '../services/medicines/medicine-types';

function memory(): SnapshotStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => void map.set(k, v),
    remove: async (k) => void map.delete(k),
  };
}

function setup(userId: string | null = 'usr_q_1', chunkSize?: number) {
  const storage = memory();
  const auth = { session: userId ? { userId } : null, getSession() { return this.session; } };
  let n = 0;
  const queue = createDoseQueue({ storage, auth, newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, chunkSize });
  return { storage, auth, queue };
}

const d1 = { courseId: 'crs_1', scheduledDate: '2026-12-15', scheduledTime: '08:00' };
const d2 = { courseId: 'crs_2', scheduledDate: '2026-12-15', scheduledTime: '09:00' };
const at = (s: string) => new Date(`2026-12-15T${s}:00.000Z`);

const result = {} as IntakeResult;

describe('what is queued', () => {
  it('keeps a course id, the dose date and time, the status, the tap time and a client id, and no names', async () => {
    const { queue, storage } = setup();
    const e = await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
    expect(e).toMatchObject({ kind: 'record', courseId: 'crs_1', status: 'taken', tappedAt: at('08:05').toISOString() });
    expect(e?.id).toMatch(/^[0-9a-f-]{36}$/);
    const raw = [...storage.map.values()].join('');
    expect(raw).not.toMatch(/nameAsWritten|Testmed|strength/i);
  });

  it('is chunked in the secure store and reads back whole', async () => {
    const { queue, storage } = setup('usr_q_1', 120);
    for (let i = 0; i < 6; i += 1) await queue.enqueueRecord({ ...d1, scheduledTime: `0${i}:00`, status: 'skipped', skipReason: 'RAN_OUT' }, at('08:05'));
    expect([...storage.map.keys()].filter((k) => k.startsWith('dose_queue_') && k !== DOSE_QUEUE_META_KEY).length).toBeGreaterThan(2);
    expect((await queue.list()).map((i) => i.scheduledTime)).toEqual(['00:00', '01:00', '02:00', '03:00', '04:00', '05:00']);
  });
});

describe('collapsing on the phone (AT-ED-07)', () => {
  it('Taken then Undo while offline sends nothing', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
    expect(await queue.enqueueUndo({ ...d1, entryId: 'queued' }, at('08:06'))).toBe('collapsed');
    expect(await queue.list()).toEqual([]);
    const send = vi.fn(async () => result);
    const del = vi.fn(async () => undefined);
    await createReplayer({ queue, api: () => ({ recordIntake: send, deleteIntake: del }) }).replay();
    expect(send).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('a change to a still-queued dose rewrites it and keeps its place', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
    await queue.enqueueRecord({ ...d2, status: 'taken' }, at('08:06'));
    await queue.enqueueRecord({ ...d1, status: 'skipped', skipReason: 'RAN_OUT' }, at('08:07'));
    const list = await queue.list();
    expect(list.map((i) => [i.courseId, i.status])).toEqual([['crs_1', 'skipped'], ['crs_2', 'taken']]);
    expect(list[0]?.actualAt).toBeUndefined();
  });

  it('an Undo of an entry the server already holds is queued and sent as a delete', async () => {
    const { queue } = setup();
    expect(await queue.enqueueUndo({ ...d1, entryId: 'ent_1' }, at('08:06'))).toBe('queued');
    const del = vi.fn(async () => undefined);
    await createReplayer({ queue, api: () => ({ recordIntake: vi.fn(), deleteIntake: del }) }).replay();
    expect(del).toHaveBeenCalledWith('ent_1');
  });
});

describe('an Undo while that entry is being sent (rule 14)', () => {
  it('waits for the send: the Undo then finds nothing queued, so the screen is not told it was undone', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
    let release!: () => void;
    const recordIntake = vi.fn(() => new Promise<IntakeResult>((r) => { release = () => r(result); }));
    const replayer = createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) });
    const run = replayer.replay();
    await vi.waitFor(() => expect(recordIntake).toHaveBeenCalledTimes(1));
    const undo = replayer.whilePaused(() => queue.cancel(d1));
    release();
    await run;
    expect(await undo).toBe(false);
    expect(recordIntake).toHaveBeenCalledTimes(1);
  });

  it('no send starts while paused; what waits goes after', async () => {
    const { queue } = setup();
    const recordIntake = vi.fn(async () => result);
    const replayer = createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) });
    await replayer.whilePaused(async () => {
      await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
      expect((await replayer.replay()).sent).toBe(0);
      expect(await queue.cancel(d1)).toBe(true);
      await queue.enqueueRecord({ ...d2, status: 'skipped', skipReason: 'RAN_OUT' }, at('09:05'));
    });
    await vi.waitFor(() => expect(recordIntake).toHaveBeenCalledTimes(1));
    expect(recordIntake).toHaveBeenCalledWith('crs_2', expect.objectContaining({ status: 'skipped' }));
  });
});

describe('replay (AT-ED-06)', () => {
  it('goes in tap order, one at a time, each entry once, with the tap time and the client id', async () => {
    const { queue } = setup();
    const a = await queue.enqueueRecord({ ...d1, status: 'taken', actualAt: at('08:05').toISOString() }, at('08:05'));
    const b = await queue.enqueueRecord({ ...d2, status: 'skipped' }, at('08:06'));
    const order: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const api: ReplayApi = {
      recordIntake: async (courseId, body) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 5));
        order.push(`${courseId}:${body.clientEntryId}:${body.actualAt ?? ''}`);
        inFlight -= 1;
        return result;
      },
      deleteIntake: vi.fn(),
    };
    const replayer = createReplayer({ queue, api: () => api });
    const [r1, r2] = await Promise.all([replayer.replay(), replayer.replay()]);
    expect(r1).toBe(r2);
    await replayer.replay();
    expect(order).toEqual([`crs_1:${a?.id}:${at('08:05').toISOString()}`, `crs_2:${b?.id}:`]);
    expect(maxInFlight).toBe(1);
    expect(await queue.list()).toEqual([]);
    expect(await queue.count()).toBe(0);
  });

  it('stops on a network failure and keeps everything for the next run', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    await queue.enqueueRecord({ ...d2, status: 'taken' }, at('08:06'));
    const recordIntake = vi.fn().mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'x')).mockResolvedValue(result);
    const replayer = createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) });
    expect(await replayer.replay()).toMatchObject({ sent: 0, waiting: true });
    expect(await queue.count()).toBe(2);
    expect(await replayer.replay()).toMatchObject({ sent: 2, waiting: false });
    expect(await queue.count()).toBe(0);
  });

  it('a server error or 401 keeps the entry; it is never dropped by age', async () => {
    const { queue } = setup();
    const old = await queue.enqueueRecord({ ...d1, status: 'taken' }, new Date('2026-11-01T08:00:00Z'));
    for (const s of [500, 503, 401, 429]) {
      const recordIntake = vi.fn().mockRejectedValue(new ApiError(s, 'X', 'x'));
      await createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) }).replay();
    }
    expect((await queue.list()).map((i) => i.id)).toEqual([old?.id]);
  });

  it('classifies what the server said', () => {
    expect(classify(new ApiError(409, 'INTAKE_EXISTS', 'x'))).toBe('exists');
    expect(classify(new ApiError(404, 'NOT_FOUND', 'x'))).toBe('gone');
    expect(classify(new ApiError(400, 'VALIDATION_ERROR', 'x'))).toBe('rejected');
    expect(classify(new ApiError(409, 'IDEMPOTENCY_KEY_REUSED', 'x'))).toBe('rejected');
    expect(classify(new ApiError(0, 'NETWORK_ERROR', 'x'))).toBe('later');
    expect(classify(new Error('boom'))).toBe('later');
  });

  it('bodyFor sends the tap time and the client id, and only what the person chose', () => {
    expect(
      bodyFor({ id: 'id-1', kind: 'record', ...d1, status: 'skipped', skipReason: 'RAN_OUT', tappedAt: at('08:05').toISOString() }),
    ).toEqual({ status: 'skipped', scheduledDate: '2026-12-15', scheduledTime: '08:00', skipReason: 'RAN_OUT', clientEntryId: 'id-1' });
  });
});

describe('refused on replay (AT-ED-08)', () => {
  it('INTAKE_EXISTS and 404 become refused items; the rest keeps going; nothing is dropped silently', async () => {
    const { queue } = setup();
    const a = await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    const b = await queue.enqueueRecord({ ...d2, status: 'taken' }, at('08:06'));
    const c = await queue.enqueueRecord({ ...d2, scheduledTime: '10:00', status: 'taken' }, at('08:07'));
    const recordIntake = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(409, 'INTAKE_EXISTS', 'x'))
      .mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'x'))
      .mockResolvedValue(result);
    const out = await createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }), now: () => at('09:00') }).replay();
    expect(out).toMatchObject({ sent: 1, refused: 2 });
    expect(await queue.list()).toEqual([]);
    const refused = await queue.refused();
    expect(refused.map((r) => [r.id, r.reason])).toEqual([[a?.id, 'exists'], [b?.id, 'gone']]);
    expect(c).not.toBeNull();
    // They stay until the person says OK, and they hold no names.
    expect(JSON.stringify(refused)).not.toMatch(/Testmed/);
    await queue.dismissRefused(a?.id as string);
    expect((await queue.refused()).map((r) => r.id)).toEqual([b?.id]);
    // Each was sent exactly once.
    expect(recordIntake).toHaveBeenCalledTimes(3);
  });
});

describe('keyed to the user, cleared on sign-out (rules 14, 15; D12; AT-ED-11)', () => {
  it('another person never sees the queue, and it is deleted', async () => {
    const { queue, auth, storage } = setup('usr_q_1');
    await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    auth.session = { userId: 'usr_q_2' };
    expect(await queue.list()).toEqual([]);
    expect(storage.map.size).toBe(0);
  });

  it('syncWithSession clears another person\'s queue but leaves it for the wipe on sign-out', async () => {
    const { queue, auth, storage } = setup('usr_q_1');
    await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    auth.session = null;
    await queue.syncWithSession();
    expect(await queue.count()).toBe(1);
    auth.session = { userId: 'usr_q_2' };
    await queue.syncWithSession();
    expect(storage.map.size).toBe(0);
  });

  it('survives a restart for the same account and stays per account (N01)', async () => {
    const { queue, storage } = setup('usr_q_1');
    await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    await queue.enqueueRecord({ ...d2, status: 'skipped' }, at('09:05'));
    // A restart: a new queue object over the same secure store, the same person signed in again.
    const auth = { getSession: () => ({ userId: 'usr_q_1' }) };
    const restarted = createDoseQueue({ storage, auth, newId: () => 'x' });
    expect(await restarted.count()).toBe(2);
    expect((await restarted.list()).map((i) => i.courseId)).toEqual(['crs_1', 'crs_2']);
    // Another account on the same phone never sees it, and it is deleted rather than carried over.
    const other = createDoseQueue({ storage, auth: { getSession: () => ({ userId: 'usr_q_2' }) }, newId: () => 'y' });
    expect(await other.list()).toEqual([]);
    expect(storage.map.size).toBe(0);
  });

  it('nothing is queued with no one signed in', async () => {
    const { queue } = setup(null);
    expect(await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'))).toBeNull();
  });

  it('the wipe removes the meta record and every chunk, and the count reads it before', async () => {
    const { queue, storage } = setup('usr_q_1', 100);
    for (let i = 0; i < 4; i += 1) await queue.enqueueRecord({ ...d1, scheduledTime: `0${i}:00`, status: 'taken' }, at('08:05'));
    expect(await queue.count()).toBe(4);
    expect(storage.map.has(DOSE_QUEUE_META_KEY)).toBe(true);
    // The copy may be in either half of the chunk keys (T3-06).
    expect([...storage.map.keys()].some((k) => k.startsWith('dose_queue_') && k !== DOSE_QUEUE_META_KEY)).toBe(true);
    await clearDoseQueue(storage);
    expect(storage.map.size).toBe(0);
    await queue.clear();
    expect(await queue.count()).toBe(0);
  });
});

describe('invariants: only an explicit tap is queued (rules 14, 15)', () => {
  it('the queue has no way to make an entry except the two explicit calls, and replay only sends what is queued', async () => {
    const { queue } = setup();
    const recordIntake = vi.fn(async () => result);
    const replayer = createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) });
    // A replay of an empty queue (a reconnect, a foreground, a delivered or snoozed reminder) writes nothing.
    await replayer.replay();
    await replayer.replay();
    expect(recordIntake).not.toHaveBeenCalled();
    expect(Object.keys(queue).sort()).toEqual(
      ['cancel', 'clear', 'count', 'dismissRefused', 'dropProfile', 'enqueueRecord', 'enqueueUndo', 'list', 'listAll', 'refused', 'settle', 'subscribe', 'syncWithSession'],
    );
  });

  it('a refused item is not a Taken dose and is not sent again', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...d1, status: 'taken' }, at('08:05'));
    const recordIntake = vi.fn().mockRejectedValue(new ApiError(409, 'INTAKE_EXISTS', 'x'));
    const replayer = createReplayer({ queue, api: () => ({ recordIntake, deleteIntake: vi.fn() }) });
    await replayer.replay();
    await replayer.replay();
    expect(recordIntake).toHaveBeenCalledTimes(1);
  });
});
