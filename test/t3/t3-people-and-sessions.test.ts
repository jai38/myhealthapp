// T3 hardening (Dec 2026): what one person's session leaves behind for the next person or the next profile, what a
// refused refresh does, and what happens to a multi-step upload when the current profile changes. Synthetic data only.
// A failing test names a finding in docs/testing/hardening-2026-12/t3/findings.md (the id is in the test name).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
    getAllKeys: vi.fn(async () => []),
    multiRemove: vi.fn(async () => undefined),
  },
}));

import { ApiClient } from '../../services/api/client';
import { authService } from '../../services/auth/auth-service';
import { createSessionCache } from '../../services/auth/session-cache';
import { emergencyContactStore } from '../../services/profile/emergency-contact-service';
import { healthProfileStore } from '../../services/profile/health-profile-service';
import { implantStore } from '../../services/profile/implant-service';
import { setActingProfile, type ActingProfile } from '../../services/profile/acting-profile';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { createHealthRecordsApi } from '../../services/records/health-records-service';
import { runRecordUpload } from '../../features/capture/recordUpload';
import type { CapturedPage } from '../../features/capture/captureModel';
import '../../services/security/default-wipe-steps';

const json = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body), clone() { return this; }, headers: { get: () => null } }) as unknown as Response;
const html = (status: number) =>
  ({
    ok: false,
    status,
    json: async () => {
      throw new SyntaxError('Unexpected token <');
    },
    text: async () => '<html><body>Request blocked</body></html>',
    clone() {
      return this;
    },
    headers: { get: () => null },
  }) as unknown as Response;

async function signIn(userId = 'usr_t3_a', profile = 'pat_t3_a') {
  global.fetch = vi.fn().mockResolvedValue(
    json(200, { data: { user: { id: userId, email: 'a@seed.ayoreni.test' }, session: { accessToken: 'access-0', refreshToken: 'refresh-0', patientProfileId: profile, expiresAt: Date.now() + 900_000 } } }),
  );
  return authService.login('a@seed.ayoreni.test', 'synthetic-password');
}

const own = (userId: string, profileId: string): ActingProfile => ({ userId, ownProfileId: profileId, profileId, kind: 'self', accessLevel: 'OWNER', name: 'Asha Test', grantId: null });
const managed = (userId: string, ownId: string, profileId: string): ActingProfile => ({ userId, ownProfileId: ownId, profileId, kind: 'managed', accessLevel: 'FULL', name: 'Mom Test', grantId: 'grant_1' });

beforeEach(async () => {
  setNotificationsModuleForTesting(null);
  await authService.logout();
  setActingProfile(null);
});

describe('T3-01 one person’s details never stay in memory for the next person on the same phone', () => {
  it('signing out empties the shared health profile, implants and emergency contact copies', async () => {
    await signIn();
    healthProfileStore.set({ bloodGroup: 'O_POS' } as never);
    implantStore.set({ implants: [{ id: 'imp_1', name: 'Test pacemaker' }] } as never);
    emergencyContactStore.set({ contact: { name: 'Contact Test', phone: '+919999900000' } } as never);
    await authService.logout(); // runs the D12 wipe
    // The next person to sign in on this phone opens Profile: these are what the screens show first (useResource).
    expect(healthProfileStore.get()).toBeNull();
    expect(implantStore.get()).toBeNull();
    expect(emergencyContactStore.get()).toBeNull();
  });

  it('switching to another profile empties them too', async () => {
    await signIn();
    setActingProfile(own('usr_t3_a', 'pat_t3_a'));
    healthProfileStore.set({ bloodGroup: 'O_POS' } as never);
    implantStore.set({ implants: [{ id: 'imp_1', name: 'Test pacemaker' }] } as never);
    setActingProfile(managed('usr_t3_a', 'pat_t3_a', 'pat_t3_mom'));
    expect(healthProfileStore.get()).toBeNull();
    expect(implantStore.get()).toBeNull();
  });
});

describe('T3-02 a reply that arrives after a profile switch is not cached for the new profile', () => {
  it('a late answer for Mom is not kept as the person’s own Today', async () => {
    await signIn();
    setActingProfile(managed('usr_t3_a', 'pat_t3_a', 'pat_t3_mom'));
    const cache = createSessionCache<{ who: string }>();
    // A slow GET /today for Mom is in flight...
    let land!: () => void;
    const reply = new Promise<Response>((r) => (land = () => r(json(200, { data: { who: 'mom' } }))));
    global.fetch = vi.fn(() => reply) as never;
    const api = new ApiClient({ baseUrl: 'http://localhost/api', getToken: async () => 'access-0' });
    const slow = api.get<{ data: { who: string } }>('/today').then((r) => cache.set('today', r.data)).catch(() => undefined);
    // ...the person taps "Switch back"...
    setActingProfile(own('usr_t3_a', 'pat_t3_a'));
    // ...and the reply lands (useToday.load still runs on the unmounted screen).
    land();
    await slow;
    expect(cache.get('today')).toBeUndefined();
  });
});

describe('T3-03 a multi-step upload does not change person half way', () => {
  it('pages asked for under Mom’s profile are confirmed and filed under Mom’s profile, or the run stops', async () => {
    await signIn();
    setActingProfile(managed('usr_t3_a', 'pat_t3_a', 'pat_t3_mom'));
    const seen: { path: string; profile: string | undefined }[] = [];
    global.fetch = vi.fn(async (url: unknown, init: { headers: Record<string, string> }) => {
      const path = String(url).replace('http://localhost/api', '');
      seen.push({ path, profile: init.headers['X-Profile-Id'] });
      if (path === '/documents/upload-intent') return json(200, { data: { storageKey: 'documents/pat_t3_mom/11111111-1111-4111-8111-111111111111', uploadSignedUrl: 'https://storage.invalid/put', expiresInSeconds: 600 } });
      if (path === '/documents/confirm-upload') return json(200, { data: { id: `doc_${seen.length}` } });
      return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
    }) as never;
    const api = createHealthRecordsApi(new ApiClient({ baseUrl: 'http://localhost/api', getToken: async () => 'access-0' }));
    const pages: CapturedPage[] = [
      { key: 'p1', uri: 'file:///p1.jpg', source: 'camera', mimeType: 'image/jpeg', sizeBytes: 10 } as CapturedPage,
      { key: 'p2', uri: 'file:///p2.jpg', source: 'camera', mimeType: 'image/jpeg', sizeBytes: 10 } as CapturedPage,
    ];
    let puts = 0;
    await runRecordUpload({
      pages,
      api,
      confirmed: new Map(),
      onProgress: () => undefined,
      deps: {
        readBytes: async () => new Uint8Array([1, 2, 3]),
        sha256: async () => 'a'.repeat(64),
        put: async () => {
          puts += 1;
          // While page 1 is uploading the person taps "Switch back" on the Viewing bar (the screen is replaced; the run goes on).
          if (puts === 1) setActingProfile(own('usr_t3_a', 'pat_t3_a'));
        },
      },
    }).catch(() => undefined);
    const profiles = new Set(seen.map((s) => s.profile));
    // Every request of one upload names one profile.
    expect([...profiles]).toEqual(['pat_t3_mom']);
  });
});

describe('T3-04 only a real refusal of the refresh token ends the session and wipes the phone', () => {
  it('a 403 page from a firewall or gateway (no API error body) keeps the session', async () => {
    await signIn();
    global.fetch = vi.fn().mockResolvedValue(html(403));
    expect(await authService.refreshSession(null)).toBe('unreachable');
    expect(authService.getSession()).not.toBeNull();
  });

  it('a 400 with no API error body keeps the session', async () => {
    await signIn();
    global.fetch = vi.fn().mockResolvedValue(html(400));
    expect(await authService.refreshSession(null)).toBe('unreachable');
    expect(authService.getSession()).not.toBeNull();
  });

  it('regression: a 401 from the API still ends it', async () => {
    await signIn();
    global.fetch = vi.fn().mockResolvedValue(json(401, { error: { code: 'UNAUTHORIZED', message: 'x' } }));
    expect(await authService.refreshSession(null)).toBe('rejected');
    expect(authService.getSession()).toBeNull();
  });
});

describe('T3-14 "Record deleted · Undo" then a profile switch inside the 5 seconds', () => {
  it('the delete is sent for the profile the record was deleted on', async () => {
    const { PendingDeleteStore } = await import('../../features/recordsLibrary/pendingDelete');
    await signIn();
    setActingProfile(managed('usr_t3_a', 'pat_t3_a', 'pat_t3_mom'));
    const seen: (string | undefined)[] = [];
    global.fetch = vi.fn(async (_url: unknown, init: { headers: Record<string, string> }) => {
      seen.push(init.headers['X-Profile-Id']);
      // Mom's record does not exist on the person's own profile: the server answers 404, which the store reads as "already gone".
      return init.headers['X-Profile-Id'] === 'pat_t3_mom' ? json(200, { data: null }) : json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
    }) as never;
    const api = createHealthRecordsApi(new ApiClient({ baseUrl: 'http://localhost/api', getToken: async () => 'access-0' }));
    const store = new PendingDeleteStore(api, 5000);
    store.start('rec_mom_1'); // the toast says "Record deleted"
    setActingProfile(own('usr_t3_a', 'pat_t3_a')); // "Switch back" on the Viewing bar
    store.flush(); // the window ends
    await new Promise((r) => setTimeout(r, 20));
    expect(seen).toEqual(['pat_t3_mom']);
    expect(store.getState().failed).toBe(false);
  });
});

describe('T3-23 a request that never answers', () => {
  it('fails after the time limit as a network error', async () => {
    const { fetchWithTimeout } = await import('../../services/api/fetchWithTimeout');
    global.fetch = vi.fn((_url: unknown, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))) as never;
    await expect(fetchWithTimeout('http://localhost/x', {}, 10)).rejects.toThrow('aborted');
  });
});
