// Phase 10 D12 / ED-01 §4: a refused refresh deletes Ayoreni's data on the phone, then sign-in opens with a
// plain note. AT-ED-04, AT-ED-05 and AT-ED-11. A network failure is never an expiry. Synthetic data only.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}));

import { authService, type UserSession } from '../services/auth/auth-service';
import { cardSnapshot } from '../services/emergency/card-snapshot';
import { medicationStore } from '../services/medications/medication-store';
import { setNotificationsModuleForTesting } from '../services/reminders/native';
import {
  DOSE_QUEUE_META_KEY,
  clearDoseQueue,
  doseQueueChunkKey,
  doseQueueStorage,
} from '../services/security/default-wipe-steps';
import {
  registerUnsentCounter,
  registerWipeStep,
  registeredWipeSteps,
  unsentUpdateCount,
  wipeLocalData,
} from '../services/security/local-wipe';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body, text: async () => '' }) as unknown as Response;
const status = (code: number) => ({ ok: false, status: code, json: async () => ({}), text: async () => '' }) as unknown as Response;

async function signIn(): Promise<UserSession> {
  global.fetch = vi.fn().mockResolvedValue(
    ok({
      data: {
        user: { id: 'usr_w_1', email: 'asha@seed.ayoreni.test' },
        session: { accessToken: 'access-0', refreshToken: 'refresh-0', patientProfileId: 'pat_w_1', expiresAt: Date.now() + 900_000 },
      },
    }),
  );
  return authService.login('asha@seed.ayoreni.test', 'synthetic-password');
}

describe('the wipe registry', () => {
  it('runs every step in turn, and a step that fails does not stop the rest', async () => {
    const ran: string[] = [];
    registerWipeStep({ name: 't-first', run: async () => void ran.push('first') });
    registerWipeStep({ name: 't-broken', run: async () => Promise.reject(new Error('disk')) });
    registerWipeStep({ name: 't-last', run: async () => void ran.push('last') });
    const result = await wipeLocalData();
    expect(ran).toEqual(['first', 'last']);
    expect(result.failed).toContain('t-broken');
  });

  it('counts unsent updates as a plain number, and reads a broken counter as none', async () => {
    registerUnsentCounter(async () => 2);
    expect(await unsentUpdateCount()).toBe(2);
    registerUnsentCounter(async () => Promise.reject(new Error('x')));
    expect(await unsentUpdateCount()).toBe(0);
    registerUnsentCounter(async () => Number.NaN);
    expect(await unsentUpdateCount()).toBe(0);
    registerUnsentCounter(async () => 0);
  });
});

describe('the default steps', () => {
  it('cover the card copy, the queue, the saved medicines, the reminders and the export files', async () => {
    await import('../services/security/default-wipe-steps');
    expect(registeredWipeSteps()).toEqual(
      expect.arrayContaining(['emergency-card-copy', 'dose-queue', 'medicines-and-doses', 'reminders', 'export-files']),
    );
  });

  it('clearDoseQueue removes the queue record and every chunk', async () => {
    await doseQueueStorage.set(DOSE_QUEUE_META_KEY, '{"v":1}');
    for (let i = 0; i < 3; i += 1) await doseQueueStorage.set(doseQueueChunkKey(i), `chunk-${i}`);
    await clearDoseQueue();
    expect(await doseQueueStorage.get(DOSE_QUEUE_META_KEY)).toBeNull();
    for (let i = 0; i < 3; i += 1) expect(await doseQueueStorage.get(doseQueueChunkKey(i))).toBeNull();
  });
});

describe('a refused refresh (AT-ED-04, AT-ED-11)', () => {
  beforeEach(async () => {
    setNotificationsModuleForTesting(null);
    registerUnsentCounter(async () => 0);
    await authService.logout();
  });

  it('deletes the card copy and the queue key before sign-in opens, and says nothing about why', async () => {
    await signIn();
    await doseQueueStorage.set(DOSE_QUEUE_META_KEY, '{"v":1}');
    await doseQueueStorage.set(doseQueueChunkKey(0), 'x');
    const clearCard = vi.spyOn(cardSnapshot, 'clear');
    const cancelled = vi.fn(async () => {});
    setNotificationsModuleForTesting({ cancelAllScheduledNotificationsAsync: cancelled } as never);

    // While the data is being deleted the app shows its loading screen, never the signed-out screen.
    const states: Array<{ wiping: boolean; reason: string | null }> = [];
    const unsubscribe = authService.subscribe(() => states.push({ wiping: authService.isWiping(), reason: authService.getEndReason() }));
    states.length = 0;

    global.fetch = vi.fn().mockResolvedValue(status(401));
    expect(await authService.refreshSession(null)).toBe('rejected');
    unsubscribe();

    expect(states[0]).toEqual({ wiping: true, reason: 'expired' });
    expect(states[states.length - 1]).toEqual({ wiping: false, reason: 'expired' });
    expect(clearCard).toHaveBeenCalled();
    expect(await doseQueueStorage.get(DOSE_QUEUE_META_KEY)).toBeNull();
    expect(await doseQueueStorage.get(doseQueueChunkKey(0))).toBeNull();
    expect(cancelled).toHaveBeenCalled();
    expect(authService.getSession()).toBeNull();
    expect(authService.getEndReason()).toBe('expired');
    clearCard.mockRestore();
  });

  it('keeps the count of unsent dose updates, a number and nothing else', async () => {
    await signIn();
    registerUnsentCounter(async () => 2);
    global.fetch = vi.fn().mockResolvedValue(status(403));
    await authService.refreshSession(null);
    expect(authService.getUnsentLost()).toBe(2);
    // A new sign-in starts clean.
    registerUnsentCounter(async () => 0);
    await signIn();
    expect(authService.getUnsentLost()).toBe(0);
  });

  it('a deliberate sign-out wipes the same data but shows no note and no count', async () => {
    await signIn();
    registerUnsentCounter(async () => 3);
    await doseQueueStorage.set(DOSE_QUEUE_META_KEY, '{"v":1}');
    await authService.logout();
    expect(await doseQueueStorage.get(DOSE_QUEUE_META_KEY)).toBeNull();
    expect(authService.getEndReason()).toBe('signedOut');
    expect(authService.getUnsentLost()).toBe(0);
  });

  it('the saved medicines for the person go too', async () => {
    await signIn();
    const clear = vi.spyOn(medicationStore, 'clearUserStorage');
    global.fetch = vi.fn().mockResolvedValue(status(401));
    await authService.refreshSession(null);
    expect(clear).toHaveBeenCalled();
    clear.mockRestore();
  });
});

describe('a refresh that fails for any other reason does not sign the person out (AT-ED-05)', () => {
  beforeEach(async () => {
    setNotificationsModuleForTesting(null);
    await authService.logout();
  });

  it('no network: still signed in, nothing wiped', async () => {
    await signIn();
    const clearCard = vi.spyOn(cardSnapshot, 'clear');
    await doseQueueStorage.set(DOSE_QUEUE_META_KEY, '{"v":1}');
    global.fetch = vi.fn(async () => {
      throw new TypeError('Network request failed');
    }) as never;
    expect(await authService.refreshSession(null)).toBe('unreachable');
    expect(authService.getSession()).not.toBeNull();
    expect(authService.getEndReason()).toBeNull();
    expect(authService.isWiping()).toBe(false);
    expect(clearCard).not.toHaveBeenCalled();
    expect(await doseQueueStorage.get(DOSE_QUEUE_META_KEY)).toBe('{"v":1}');
    await clearDoseQueue();
    clearCard.mockRestore();
  });

  it.each([500, 502, 503, 426])('a %s answer: still signed in, nothing wiped', async (code) => {
    await signIn();
    global.fetch = vi.fn().mockResolvedValue(status(code));
    expect(await authService.refreshSession(null)).toBe('unreachable');
    expect(authService.getSession()).not.toBeNull();
    expect(authService.getEndReason()).toBeNull();
  });
});
