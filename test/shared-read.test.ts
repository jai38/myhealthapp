// Screen-load performance (owner's report, 22 December 2026): parts of one screen that ask for the same thing share
// one request, and nothing answered before a write is handed out after it. Synthetic data only.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { z } from 'zod';
import { ApiClient } from '../services/api/client';
import { createSharedReads, SHARED_READ_FRESH_MS } from '../services/api/shared-read';

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('shared reads', () => {
  it('sends once for callers that ask while the request is in flight', async () => {
    const reads = createSharedReads();
    let finish: (v: string) => void = () => undefined;
    const send = vi.fn(() => new Promise<string>((r) => (finish = r)));
    const a = reads.share('k', send);
    const b = reads.share('k', send);
    finish('one');
    expect(await a).toBe('one');
    expect(await b).toBe('one');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('hands an answer on only for a moment, then asks again', async () => {
    let t = 1000;
    const reads = createSharedReads(() => t);
    const send = vi.fn(async () => 'v');
    await reads.share('k', send);
    t += SHARED_READ_FRESH_MS - 1;
    await reads.share('k', send);
    expect(send).toHaveBeenCalledTimes(1);
    t += 1;
    await reads.share('k', send);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('never keeps a failure: the next caller asks again', async () => {
    const reads = createSharedReads();
    const send = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue('ok');
    await expect(reads.share('k', send)).rejects.toThrow('down');
    expect(await reads.share('k', send)).toBe('ok');
  });

  it('keeps different keys apart', async () => {
    const reads = createSharedReads();
    expect(await reads.share('a', async () => 1)).toBe(1);
    expect(await reads.share('b', async () => 2)).toBe(2);
  });

  it('after clear(), an answer still on its way is not handed to a later caller', async () => {
    const reads = createSharedReads();
    let finish: (v: string) => void = () => undefined;
    const first = reads.share('k', () => new Promise<string>((r) => (finish = r)));
    reads.clear();
    const second = reads.share('k', async () => 'after the write');
    finish('before the write');
    expect(await first).toBe('before the write');
    expect(await second).toBe('after the write');
    expect(await reads.share('k', async () => 'never asked')).toBe('after the write');
  });
});

describe('the API client with shared reads', () => {
  const client = () => new ApiClient({ baseUrl: 'http://localhost/api', sharedReads: createSharedReads() });

  it('sends one request for the same GET asked five times at once (Today asked five times)', async () => {
    global.fetch = vi.fn(async () => reply({ data: { remindersEnabled: true } })) as never;
    const c = client();
    const all = await Promise.all([1, 2, 3, 4, 5].map(() => c.get('/auth/devices/current/reminders')));
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(all).toHaveLength(5);
  });

  it('a different path is its own request', async () => {
    global.fetch = vi.fn(async () => reply({ data: {} })) as never;
    const c = client();
    await Promise.all([c.get('/courses?tab=scheduled&kind=all'), c.get('/courses?tab=history&kind=all')]);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('checks the shared answer against each caller’s own schema', async () => {
    global.fetch = vi.fn(async () => reply({ data: { a: 1 } })) as never;
    const c = client();
    const ok = c.get('/x', z.object({ data: z.object({ a: z.number() }) }));
    const bad = c.get('/x', z.object({ data: z.object({ b: z.string() }) })).catch((e) => e.code);
    expect((await ok).data.a).toBe(1);
    expect(await bad).toBe('SCHEMA_VALIDATION_ERROR');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('a read after a write always goes to the server', async () => {
    let n = 0;
    global.fetch = vi.fn(async () => reply({ data: { n: ++n } })) as never;
    const c = client();
    expect(await c.get<{ data: { n: number } }>('/patient/health-profile')).toEqual({ data: { n: 1 } });
    await c.put('/patient/health-profile', { bloodGroup: 'O_POS' });
    expect(await c.get<{ data: { n: number } }>('/patient/health-profile')).toEqual({ data: { n: 3 } });
  });

  it('a read that started before a write is not handed to a caller after it', async () => {
    const answers: ((r: Response) => void)[] = [];
    global.fetch = vi.fn(() => new Promise<Response>((r) => answers.push(r))) as never;
    const c = client();
    const before = c.get('/conditions');
    await Promise.resolve();
    const write = c.post('/conditions', { name: 'Testcondition A' });
    await Promise.resolve();
    const after = c.get('/conditions');
    await vi.waitFor(() => expect(answers).toHaveLength(3));
    answers[0](reply({ data: ['old'] }));
    answers[1](reply({ data: {} }));
    answers[2](reply({ data: ['new'] }));
    await write;
    expect(await before).toEqual({ data: ['old'] });
    expect(await after).toEqual({ data: ['new'] });
  });

  it('a client without shared reads sends every request, as before', async () => {
    global.fetch = vi.fn(async () => reply({ data: {} })) as never;
    const c = new ApiClient({ baseUrl: 'http://localhost/api' });
    await Promise.all([c.get('/a'), c.get('/a')]);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
