// T3 hardening (Dec 2026): edge cases of the offline dose queue and its replay. Synthetic data only.
// Each test states the behaviour a person needs; a test that fails names a finding in
// docs/testing/hardening-2026-12/t3/findings.md (the id is in the test name).
import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { ApiError } from '../../services/api/client';
import { createDoseQueue } from '../../services/offline/dose-queue';
import { classify, createReplayer, type ReplayApi } from '../../services/offline/dose-replay';
import { DOSE_QUEUE_MAX_CHUNKS } from '../../services/security/default-wipe-steps';
import type { SnapshotStorage } from '../../services/emergency/card-snapshot';
import type { IntakeResult } from '../../services/medicines/medicine-types';

function memory() {
  const map = new Map<string, string>();
  const calls = { set: 0, remove: 0 };
  let failSetAfter = Infinity;
  const storage: SnapshotStorage = {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => {
      calls.set += 1;
      // The process dies: this write and every later one never happen.
      if (calls.set > failSetAfter) throw new Error('killed');
      map.set(k, v);
    },
    remove: async (k) => {
      calls.remove += 1;
      map.delete(k);
    },
  };
  return { map, calls, storage, killAfterSets: (n: number) => (failSetAfter = calls.set + n) };
}

function setup(chunkSize?: number) {
  const mem = memory();
  const auth = { getSession: () => ({ userId: 'usr_t3_1' }) };
  let n = 0;
  const make = () => createDoseQueue({ storage: mem.storage, auth, newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, chunkSize, scope: () => null });
  return { mem, make, queue: make() };
}

const dose = (i: number) => ({ courseId: `crs_${i}`, scheduledDate: '2026-12-22', scheduledTime: '08:00' });
const at = new Date('2026-12-22T03:00:00.000Z');
const result = {} as IntakeResult;

describe('T3-05 replay: an answer that is not about the dose must not throw the dose away', () => {
  it('426 (update the app) keeps the update for later', () => {
    expect(classify(new ApiError(426, 'UPGRADE_REQUIRED', 'update'))).toBe('later');
  });

  it('a 403 with no API error code (a firewall or gateway page) keeps the update for later', () => {
    expect(classify(new ApiError(403, 'HTTP_ERROR', 'Request failed'))).toBe('later');
  });

  it('403 PROFILE_INCOMPLETE and 403 CONSENT_REQUIRED keep the update for later', () => {
    expect(classify(new ApiError(403, 'PROFILE_INCOMPLETE', 'x'))).toBe('later');
    expect(classify(new ApiError(403, 'CONSENT_REQUIRED', 'x'))).toBe('later');
  });

  it('with the app below the minimum version, a reconnect does not empty the queue', async () => {
    const { queue } = setup();
    for (let i = 0; i < 5; i += 1) await queue.enqueueRecord({ ...dose(i), status: 'taken', actualAt: at.toISOString() }, at);
    const api: ReplayApi = {
      recordIntake: vi.fn(async () => {
        throw new ApiError(426, 'UPGRADE_REQUIRED', 'update');
      }),
      deleteIntake: vi.fn(async () => undefined),
    };
    const r = await createReplayer({ queue, api: () => api }).replay();
    expect(r.refused).toBe(0);
    expect(await queue.count()).toBe(5);
  });
});

describe('T3-06 the queue survives the app being killed while it is written', () => {
  it('a kill between the chunk write and the meta write keeps what was queued before', async () => {
    // Small chunks so the second entry rewrites chunk 0 and adds chunk 1.
    const { mem, make, queue } = setup(120);
    await queue.enqueueRecord({ ...dose(1), status: 'taken', actualAt: at.toISOString() }, at);
    expect(await queue.count()).toBe(1);
    // The next write dies after it rewrote the old chunks (the last one now holds new text) and before it wrote the
    // new last chunk and the meta record, which still describes the old payload.
    const oldChunks = [...mem.map.keys()].filter((k) => /^dose_queue_\d+$/.test(k)).length;
    mem.killAfterSets(oldChunks);
    await queue.enqueueRecord({ ...dose(2), status: 'skipped' }, at).catch(() => undefined);
    // The app starts again.
    const afterRestart = make();
    expect(await afterRestart.count()).toBeGreaterThanOrEqual(1);
  });

  it('one offline tap does not cost hundreds of secure-store operations', async () => {
    const { mem, queue } = setup();
    await queue.enqueueRecord({ ...dose(1), status: 'taken', actualAt: at.toISOString() }, at);
    // Today: every write removes all DOSE_QUEUE_MAX_CHUNKS (200) unused chunk keys, one Keystore call each.
    expect(mem.calls.remove).toBeLessThan(DOSE_QUEUE_MAX_CHUNKS / 4);
  });
});

describe('T3-07 a double Undo while offline', () => {
  it('queues one undo, so the replay does not report a refusal for the second', async () => {
    const { queue } = setup();
    const d = { ...dose(1), entryId: 'ent_1' };
    await queue.enqueueUndo(d, at);
    await queue.enqueueUndo(d, at);
    expect((await queue.listAll()).filter((i) => i.kind === 'undo')).toHaveLength(1);
  });
});

describe('passing checks kept as regressions (rules 14 and 15)', () => {
  it('a replay sends only what was tapped, once, in tap order, and a second run sends nothing', async () => {
    const { queue } = setup();
    await queue.enqueueRecord({ ...dose(1), status: 'taken', actualAt: at.toISOString() }, at);
    await queue.enqueueRecord({ ...dose(2), status: 'skipped' }, at);
    const sent: string[] = [];
    const api: ReplayApi = {
      recordIntake: vi.fn(async (courseId: string, body: { status: string }) => {
        sent.push(`${courseId}:${body.status}`);
        return result;
      }) as never,
      deleteIntake: vi.fn(async () => undefined),
    };
    const replayer = createReplayer({ queue, api: () => api });
    await Promise.all([replayer.replay(), replayer.replay(), replayer.replay()]);
    await replayer.replay();
    expect(sent).toEqual(['crs_1:taken', 'crs_2:skipped']);
  });

  it('500 queued taps are kept and listed in order', async () => {
    const { queue } = setup();
    for (let i = 0; i < 500; i += 1) await queue.enqueueRecord({ ...dose(i), status: 'taken', actualAt: at.toISOString() }, at);
    const all = await queue.listAll();
    expect(all).toHaveLength(500);
    expect(all[0]!.courseId).toBe('crs_0');
    expect(all[499]!.courseId).toBe('crs_499');
  });
});
