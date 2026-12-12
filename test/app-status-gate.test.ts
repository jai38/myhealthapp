// Phase 10 D11 / ED-01 §2, §3: the 426 and 503 gates, the foreground re-check, and the headers every request
// carries. AT-ED-01, 02 and 03 at the level where they are decided. No network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_STATUS_RECHECK_MS,
  appStatusDecision,
  gateDecision,
  shouldRecheck,
  type AppStatus,
} from '../services/app-status/appStatus';
import { gateSignalFor, reportGateSignal, subscribeGateSignal, type GateSignal } from '../services/app-status/gateSignal';
import { appHeaders, buildAppHeaders, setAppHeaderProvider } from '../services/app-status/appHeaders';
import { fetchAppStatus } from '../services/app-status/appStatusClient';
import { ApiClient, ApiError } from '../services/api/client';

const status = (over: Partial<AppStatus> = {}): AppStatus => ({
  minVersion: '1.0.0',
  latestVersion: '1.0.0',
  maintenance: { active: false },
  ...over,
});

const jsonResponse = (code: number, body: unknown) =>
  ({ ok: code >= 200 && code < 300, status: code, json: async () => body, text: async () => '' }) as unknown as Response;

describe('the foreground re-check (AT-ED-01)', () => {
  const T0 = 1_800_000_000_000;

  it('runs at most once every 30 minutes', () => {
    expect(APP_STATUS_RECHECK_MS).toBe(30 * 60 * 1000);
    expect(shouldRecheck(T0, T0 + 29 * 60_000, APP_STATUS_RECHECK_MS)).toBe(false);
    expect(shouldRecheck(T0, T0 + 31 * 60_000, APP_STATUS_RECHECK_MS)).toBe(true);
    expect(shouldRecheck(null, T0, APP_STATUS_RECHECK_MS)).toBe(true);
  });

  it('a minimum above this version shows the Required update screen', () => {
    expect(appStatusDecision(status({ minVersion: '1.2.0', latestVersion: '1.2.0' }), '1.0.0')).toBe('requiredUpdate');
  });
});

describe('gates from API answers (AT-ED-02, AT-ED-03)', () => {
  it('426 is the Required update screen, whatever the body says', () => {
    expect(gateSignalFor(426, 'UPGRADE_REQUIRED')).toEqual({ kind: 'upgradeRequired' });
    expect(gateSignalFor(426, undefined)).toEqual({ kind: 'upgradeRequired' });
  });

  it('503 MAINTENANCE is Back soon, carrying the server message; any other 503 is not a gate', () => {
    expect(gateSignalFor(503, 'MAINTENANCE', ' Back at noon. ')).toEqual({ kind: 'maintenance', message: 'Back at noon.' });
    expect(gateSignalFor(503, 'MAINTENANCE', '')).toEqual({ kind: 'maintenance' });
    expect(gateSignalFor(503, 'SERVICE_UNAVAILABLE')).toBeNull();
    expect(gateSignalFor(500, 'INTERNAL_ERROR')).toBeNull();
    expect(gateSignalFor(404, 'NOT_FOUND')).toBeNull();
  });

  it('a forced gate wins over a quiet /app-status; maintenance never hides a required update', () => {
    expect(gateDecision('ok', { kind: 'upgradeRequired' })).toBe('requiredUpdate');
    expect(gateDecision('ok', { kind: 'maintenance' })).toBe('maintenance');
    expect(gateDecision('optionalUpdate', { kind: 'maintenance' })).toBe('maintenance');
    expect(gateDecision('requiredUpdate', { kind: 'maintenance' })).toBe('requiredUpdate');
    expect(gateDecision('maintenance', null)).toBe('maintenance');
    expect(gateDecision('ok', null)).toBe('ok');
  });

  describe('the API client reports them', () => {
    const seen: GateSignal[] = [];
    let unsubscribe: () => void;
    beforeEach(() => {
      seen.length = 0;
      unsubscribe = subscribeGateSignal((s) => seen.push(s));
    });
    afterEach(() => unsubscribe());

    it('any call that answers 426 raises the Required update gate (and still throws its ApiError)', async () => {
      global.fetch = vi.fn().mockResolvedValue(jsonResponse(426, { error: { code: 'UPGRADE_REQUIRED', message: 'Update.' } }));
      const api = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
      await expect(api.get('/today')).rejects.toBeInstanceOf(ApiError);
      expect(seen).toEqual([{ kind: 'upgradeRequired' }]);
    });

    it('any call that answers 503 MAINTENANCE raises the Back soon gate with the message', async () => {
      global.fetch = vi.fn().mockResolvedValue(jsonResponse(503, { error: { code: 'MAINTENANCE', message: 'Back at noon.' } }));
      const api = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
      await expect(api.get('/today')).rejects.toMatchObject({ statusCode: 503, code: 'MAINTENANCE' });
      expect(seen).toEqual([{ kind: 'maintenance', message: 'Back at noon.' }]);
    });

    it('ordinary errors raise nothing', async () => {
      global.fetch = vi.fn().mockResolvedValue(jsonResponse(500, { error: { code: 'INTERNAL_ERROR', message: 'x' } }));
      const api = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
      await expect(api.get('/today')).rejects.toBeInstanceOf(ApiError);
      expect(seen).toEqual([]);
    });

    it('listeners can be removed', () => {
      unsubscribe();
      reportGateSignal({ kind: 'upgradeRequired' });
      expect(seen).toEqual([]);
    });
  });
});

describe('X-App-Version and X-App-Platform (D11)', () => {
  afterEach(() => setAppHeaderProvider(() => ({})));

  it('builds both headers, padding the version to x.y.z', () => {
    expect(buildAppHeaders('1.0.0', 'android')).toEqual({ 'X-App-Version': '1.0.0', 'X-App-Platform': 'android' });
    expect(buildAppHeaders('1.2', 'ios')).toEqual({ 'X-App-Version': '1.2.0', 'X-App-Platform': 'ios' });
    expect(buildAppHeaders('2', 'web')).toEqual({ 'X-App-Version': '2.0.0', 'X-App-Platform': 'web' });
  });

  it('leaves out a version or platform that is missing or not usable; never sends anything else', () => {
    expect(buildAppHeaders(undefined, 'ios')).toEqual({ 'X-App-Platform': 'ios' });
    expect(buildAppHeaders('next', 'windows')).toEqual({});
    expect(Object.keys(buildAppHeaders('1.0.0', 'ios')).sort()).toEqual(['X-App-Platform', 'X-App-Version']);
  });

  it('every API request carries them, and never a patient id', async () => {
    setAppHeaderProvider(() => buildAppHeaders('1.4.2', 'android'));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: [] }));
    global.fetch = fetchMock;
    const api = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
    await api.get('/today');
    const init = fetchMock.mock.calls[0]![1] as { headers: Record<string, string> };
    expect(init.headers['X-App-Version']).toBe('1.4.2');
    expect(init.headers['X-App-Platform']).toBe('android');
    expect(Object.keys(init.headers).some((h) => /patient/i.test(h))).toBe(false);
  });

  it('GET /app-status carries them too', async () => {
    setAppHeaderProvider(() => buildAppHeaders('1.4.2', 'ios'));
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(200, { data: { minVersion: '1.0.0', latestVersion: '1.4.2', maintenance: { active: false } } }),
    );
    await fetchAppStatus('https://api.test/api/v1', { fetchImpl: fetchImpl as unknown as typeof fetch });
    const init = fetchImpl.mock.calls[0]![1] as { headers: Record<string, string> };
    expect(init.headers['X-App-Version']).toBe('1.4.2');
    expect(init.headers['X-App-Platform']).toBe('ios');
  });

  it('a provider that throws sends no extra headers instead of breaking the request', () => {
    setAppHeaderProvider(() => {
      throw new Error('boom');
    });
    expect(appHeaders()).toEqual({});
  });
});
