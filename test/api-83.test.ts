// Backend #83 (api.md, 22 December 2026): the app's side. Synthetic data only.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { ApiClient } from '../services/api/client';
import { retryThrottled, THROTTLE_DELAYS_MS, THROTTLE_JITTER } from '../services/api/throttle';
import { authService } from '../services/auth/auth-service';
import { classify } from '../services/offline/dose-replay';
import { ApiError } from '../services/api/client';
import { setNotificationsModuleForTesting } from '../services/reminders/native';

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const gateway = () => reply(429, { message: 'Too Many Requests' });
const session = (n: number) => ({
  userId: 'usr_t', patientProfileId: 'pat_t', accessToken: `access-${n}`, refreshToken: `refresh-${n}`, expiresAt: Date.now() + 900_000,
});

async function signIn(): Promise<void> {
  global.fetch = vi.fn(async () => reply(200, { data: { user: { id: 'usr_t', email: 't@seed.ayoreni.test' }, session: session(0) } })) as never;
  await authService.login('t@seed.ayoreni.test', 'synthetic-password');
}

describe('gateway throttle', () => {
  afterEach(() => vi.useRealTimers());

  it('waits longer each time and sends again', async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockResolvedValueOnce(gateway()).mockResolvedValueOnce(gateway()).mockResolvedValue(reply(200, {}));
    const done = retryThrottled(send, undefined, () => 0);
    await vi.advanceTimersByTimeAsync(249);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(599);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect((await done).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(3);
  });

  // Owner's report (22 December 2026): throttled screens stayed empty for 3 to 15 seconds behind 1 + 2 + 4 s waits.
  it('never keeps a screen waiting more than a few seconds in all, however the waits are stretched', () => {
    const worst = THROTTLE_DELAYS_MS.reduce((sum, ms) => sum + ms * (1 + THROTTLE_JITTER), 0);
    expect(worst).toBeLessThanOrEqual(3500);
    expect(THROTTLE_DELAYS_MS[0]).toBeLessThanOrEqual(300);
  });

  it('stretches each wait by a random part, so one screen’s requests do not all come back at once', async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockResolvedValueOnce(gateway()).mockResolvedValue(reply(200, {}));
    const done = retryThrottled(send, [1000], () => 1);
    await vi.advanceTimersByTimeAsync(1499);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await done).status).toBe(200);
  });

  it('leaves the API’s own 429, which has a code, to the caller', async () => {
    const send = vi.fn(async () => reply(429, { error: { code: 'RATE_LIMITED' } }));
    expect((await retryThrottled(send)).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('gives up after three waits with a plain message', async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn(async () => gateway()) as never;
    const done = new ApiClient({ baseUrl: 'http://localhost/api' }).get('/a').catch((e) => e);
    await vi.advanceTimersByTimeAsync(7000);
    const e = (await done) as ApiError;
    expect(e.code).toBe('THROTTLED');
    expect(e.message).toContain('busy');
    expect(global.fetch).toHaveBeenCalledTimes(4);
    expect(classify(e)).toBe('later');
  });
});

describe('lost refresh reply', () => {
  beforeEach(async () => {
    setNotificationsModuleForTesting(null);
    await authService.logout();
    await signIn();
  });

  const sentTokens = (f: ReturnType<typeof vi.fn>) => f.mock.calls.map((c) => JSON.parse(c[1].body).refreshToken);

  it.each([
    ['no answer', () => Promise.reject(new Error('lost'))],
    ['a gateway failure', () => Promise.resolve(reply(504, { message: 'Gateway Timeout' }))],
    ['a cut-off body', () => Promise.resolve(new Response('{"data":', { status: 200 }))],
  ])('asks once more with the same token after %s', async (_name, first) => {
    const f = vi.fn().mockImplementationOnce(first).mockResolvedValue(reply(200, { data: { session: session(1) } }));
    global.fetch = f as never;
    expect(await authService.refreshSession(null)).toBe('retry');
    expect(sentTokens(f)).toEqual(['refresh-0', 'refresh-0']);
    expect(authService.getSession()?.refreshToken).toBe('refresh-1');
  });

  it('retries only once, and keeps the session', async () => {
    const f = vi.fn(async () => Promise.reject(new Error('offline')));
    global.fetch = f as never;
    expect(await authService.refreshSession(null)).toBe('unreachable');
    expect(f).toHaveBeenCalledTimes(2);
    expect(authService.getSession()?.refreshToken).toBe('refresh-0');
  });

  it('does not ask again after a refusal', async () => {
    const f = vi.fn(async () => reply(401, { error: { code: 'UNAUTHORIZED' } }));
    global.fetch = f as never;
    expect(await authService.refreshSession(null)).toBe('rejected');
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('COURSE_NOT_STARTED on a queued dose', () => {
  it('is not reported as changed on another phone', () => {
    expect(classify(new ApiError(409, 'COURSE_NOT_STARTED', 'x'))).toBe('notStarted');
  });
});
