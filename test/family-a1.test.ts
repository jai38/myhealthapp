// Phase 12 A1: the app plumbing for profiles managed by another user. The X-Profile-Id header on every request, the
// current profile and its fallbacks, per-(account, profile) isolation of caches, the offline queue and drafts,
// the reminder engine staying on the owner's own medicines, and a notification tap switching profile.
// Synthetic data only ("Asha Test", "Mom Test"). No network, no sign-in.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined), getAllKeys: vi.fn(async () => []), multiRemove: vi.fn(async () => undefined) },
}));

import { ApiClient, ApiError } from '../services/api/client';
import { createSessionCache } from '../services/auth/session-cache';
import { setActingProfile, getActingProfile, actingScopeKey, type ActingProfile } from '../services/profile/acting-profile';
import { createCurrentProfileController, CURRENT_PROFILE_KEY_PREFIX, type KeyValueStore } from '../services/profile/current-profile';
import { createScopedDrafts } from '../services/profile/scoped-drafts';
import { createDoseQueue } from '../services/offline/dose-queue';
import { createReplayer, type ReplayApi } from '../services/offline/dose-replay';
import { createCardSnapshotStore, scopedSnapshotAuth } from '../services/emergency/card-snapshot';
import { buildCard, fakeAuth, freshState, memoryStorage } from '../features/dev-preview/emergencyFixtures';
import { createFakeFamilyApi, FAKE_CHILD, FAKE_MOM } from '../services/family/family-fake';
import { createFamilyApi } from '../services/family/family-client';
import { handleReminderResponse, resetHandledResponsesForTesting, loadActiveCourses } from '../services/reminders/engine';
import { registerProfileWipeStep } from '../services/profile/profile-wipe';
import { setNotificationsModuleForTesting } from '../services/reminders/native';
import { cancelProfileNotifications, noteProfileReminder } from '../services/notifications/profile-notifications';
import { wipeLocalData } from '../services/security/local-wipe';
import '../services/security/default-wipe-steps';
import AsyncStorage from '@react-native-async-storage/async-storage';

const OWN = 'profile-own-0001';
const MOM = FAKE_MOM.profileId;

const acting = (over: Partial<ActingProfile> = {}): ActingProfile => ({
  userId: 'usr_a1',
  ownProfileId: OWN,
  profileId: OWN,
  kind: 'self',
  accessLevel: 'OWNER',
  name: 'Asha Test',
  grantId: null,
  ...over,
});
const onMom = (level: 'FULL' | 'VIEW' = 'FULL') => acting({ profileId: MOM, kind: 'managed', accessLevel: level, name: 'Mom Test', grantId: FAKE_MOM.grantId });

const ok = (body: unknown = { data: {} }, headers: Record<string, string> = {}) =>
  ({ ok: true, status: 200, json: async () => body, headers: { get: (k: string) => headers[k] ?? null } }) as unknown as Response;
const fail = (status: number, code: string) =>
  ({ ok: false, status, json: async () => ({ error: { code, message: 'x' } }), headers: { get: () => null } }) as unknown as Response;

afterEach(() => {
  setActingProfile(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('X-Profile-Id on every request', () => {
  const headerOf = (fetchMock: ReturnType<typeof vi.fn>, i = 0) => (fetchMock.mock.calls[i]?.[1] as { headers: Record<string, string> }).headers['X-Profile-Id'];

  it('is sent on every method, for the person’s own profile too', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    setActingProfile(acting());
    const c = new ApiClient({ baseUrl: 'http://api.test' });
    await c.get('/courses');
    await c.post('/courses', { a: 1 });
    await c.put('/courses/1', { a: 1 });
    await c.patch('/courses/1', { a: 1 });
    await c.delete('/courses/1');
    expect(f).toHaveBeenCalledTimes(5);
    for (let i = 0; i < 5; i += 1) expect(headerOf(f, i)).toBe(OWN);
  });

  it('names the current managed profile, and switching changes it at once', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    const c = new ApiClient({ baseUrl: 'http://api.test' });
    setActingProfile(onMom());
    await c.get('/today');
    setActingProfile(acting());
    await c.get('/today');
    expect([headerOf(f, 0), headerOf(f, 1)]).toEqual([MOM, OWN]);
  });

  it('owner-only routes always carry the person’s own id, whatever profile is current', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    setActingProfile(onMom());
    const c = new ApiClient({ baseUrl: 'http://api.test' });
    await c.get('/auth/me');
    await c.get('/family/managed');
    await c.post('/account/deletion', {});
    await c.get('/notifications');
    expect([0, 1, 2].map((i) => headerOf(f, i))).toEqual([OWN, OWN, OWN]);
    expect(headerOf(f, 3)).toBe(MOM);
  });

  it('sends nothing when nobody is signed in', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    await new ApiClient({ baseUrl: 'http://api.test' }).get('/app/status');
    expect(headerOf(f)).toBeUndefined();
  });

  it('forProfile pins a client to one profile (the offline replay)', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    setActingProfile(acting());
    await new ApiClient({ baseUrl: 'http://api.test' }).forProfile(MOM).post('/courses/c1/intakes', { x: 1 });
    expect(headerOf(f)).toBe(MOM);
  });

  it('a reply that names another profile is never handed on', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ data: {} }, { 'X-Profile-Id': MOM })));
    setActingProfile(acting());
    await expect(new ApiClient({ baseUrl: 'http://api.test' }).get('/today')).rejects.toMatchObject({ code: 'PROFILE_MISMATCH' });
  });
});

describe('error codes', () => {
  it('VIEW_ONLY from the server gives a clear message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(403, 'VIEW_ONLY')));
    setActingProfile(onMom('FULL')); // the server decides; the app was out of date
    const err = (await new ApiClient({ baseUrl: 'http://api.test' }).post('/courses', {}).catch((e: unknown) => e as ApiError)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('VIEW_ONLY');
    expect(err.message).toMatch(/view only/i);
  });

  it('PROFILE_REQUIRED logs the code only', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(400, 'PROFILE_REQUIRED')));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setActingProfile(acting());
    await new ApiClient({ baseUrl: 'http://api.test' }).get('/today').catch(() => {});
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toBe('[api] PROFILE_REQUIRED');
    expect(warn.mock.calls[0]).toHaveLength(1);
  });
});

describe('View only', () => {
  it('the client sends no write for a View only profile, but still allows the three notification marks', async () => {
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', f);
    setActingProfile(onMom('VIEW'));
    const c = new ApiClient({ baseUrl: 'http://api.test' });
    for (const call of [() => c.post('/courses/c1/intakes', {}), () => c.patch('/courses/c1', {}), () => c.put('/courses/c1/schedule', {}), () => c.delete('/intakes/i1')]) {
      await expect(call()).rejects.toMatchObject({ statusCode: 403, code: 'VIEW_ONLY' });
    }
    expect(f).not.toHaveBeenCalled();
    await c.get('/today');
    await c.post('/notifications/n1/read');
    await c.post('/notifications/read-all');
    await c.post('/notifications/n1/dismiss');
    expect(f).toHaveBeenCalledTimes(4);
  });
});

// ---- The current profile --------------------------------------------------------------------------------------

function harness(opts: { profiles?: typeof FAKE_MOM[]; enabled?: boolean; storage?: KeyValueStore; now?: () => number } = {}) {
  type S = { userId: string; patientProfileId: string; fullName?: string } | null;
  let session: S = { userId: 'usr_a1', patientProfileId: OWN, fullName: 'Asha Test' };
  const listeners = new Set<(s: S) => void>();
  const auth = {
    getSession: () => session,
    subscribe(l: (s: S) => void) {
      listeners.add(l);
      l(session);
      return () => listeners.delete(l);
    },
  };
  const map = new Map<string, string>();
  const storage: KeyValueStore = opts.storage ?? {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => void map.set(k, v),
    remove: async (k) => void map.delete(k),
  };
  const family = createFakeFamilyApi({ profiles: opts.profiles ?? [FAKE_MOM], enabled: opts.enabled });
  const resumes = new Set<() => void>();
  const controller = createCurrentProfileController({
    auth,
    family,
    storage,
    now: opts.now,
    onResume: (l) => {
      resumes.add(l);
      return () => resumes.delete(l);
    },
  });
  const stop = controller.start();
  return {
    controller,
    family,
    map,
    storage,
    stop,
    resume: () => resumes.forEach((l) => l()),
    signOut() {
      session = null;
      listeners.forEach((l) => l(null));
    },
    signIn(s: NonNullable<S>) {
      session = s;
      listeners.forEach((l) => l(s));
    },
  };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('turning 18 ends a guardian’s access (22 Dec 2026)', () => {
  const RIYA = { ...FAKE_CHILD };
  const ENDED = { profileId: RIYA.profileId, name: 'Riya Test', claimStatus: 'NOT_CLAIMED' as const };
  const after18 = (h: ReturnType<typeof harness>) =>
    vi.spyOn(h.family, 'listManaged').mockResolvedValue({ profiles: [], sentRequests: [], limits: { maxProfiles: 5, used: 0, canAdd: true }, endedAtEighteen: [ENDED] });

  it('switches a guardian who is viewing the profile back to their own, with the turned-18 notice', async () => {
    const h = harness({ profiles: [RIYA] });
    await h.controller.switchTo(RIYA.profileId);
    after18(h);
    await h.controller.refreshManaged();
    expect(getActingProfile()).toMatchObject({ profileId: OWN, kind: 'self' });
    expect(h.controller.consumeNotice()).toEqual({ kind: 'turned_18', name: 'Riya Test' });
    expect(h.map.has(`${CURRENT_PROFILE_KEY_PREFIX}usr_a1`)).toBe(false);
    expect(await h.controller.switchTo(RIYA.profileId)).toBe(false);
    h.stop();
  });

  it('never opens a profile the list reports as turned 18, even if it is also still listed', async () => {
    const h = harness({ profiles: [RIYA] });
    vi.spyOn(h.family, 'listManaged').mockResolvedValue({ profiles: [RIYA], sentRequests: [], limits: { maxProfiles: 5, used: 1, canAdd: true }, endedAtEighteen: [ENDED] });
    expect(await h.controller.switchTo(RIYA.profileId)).toBe(false);
    expect(getActingProfile()?.profileId).toBe(OWN);
    h.stop();
  });

  it('says why after a restart when the saved profile has since turned 18', async () => {
    const h = harness({ profiles: [RIYA] });
    await h.controller.switchTo(RIYA.profileId);
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage, profiles: [RIYA] });
    after18(again);
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(OWN);
    expect(again.controller.consumeNotice()).toEqual({ kind: 'turned_18', name: 'Riya Test' });
    again.stop();
  });
});

describe('the 18th birthday closes a dependent’s profile without the server (R3-06)', () => {
  const RIYA = { ...FAKE_CHILD, dependent: { ...FAKE_CHILD.dependent!, turnsEighteenOn: '2026-12-23' } };
  // 23:59 and 00:00 India time: the date changes at 18:30 UTC, whatever zone the phone is in.
  const BEFORE = Date.parse('2026-12-22T18:29:00Z');
  const AFTER = Date.parse('2026-12-22T18:30:00Z');
  const settle = async () => {
    for (let i = 0; i < 20; i += 1) await flush();
  };
  const offline = (h: ReturnType<typeof harness>) => vi.spyOn(h.family, 'listManaged').mockRejectedValue(new Error('offline'));
  const watch = () => {
    const wiped: string[] = [];
    return { wiped, off: registerProfileWipeStep((_u, p) => void wiped.push(p)) };
  };

  it('on resume: leaves the profile, wipes it once and will not open it again, with no server', async () => {
    const { wiped, off } = watch();
    let now = BEFORE;
    const h = harness({ profiles: [FAKE_MOM, RIYA], now: () => now });
    expect(await h.controller.switchTo(RIYA.profileId)).toBe(true);
    const spy = offline(h);
    h.resume();
    await settle();
    expect(getActingProfile()?.profileId).toBe(RIYA.profileId);
    expect(wiped).toEqual([]);
    now = AFTER;
    h.resume();
    h.resume();
    await settle();
    expect(getActingProfile()?.profileId).toBe(OWN);
    expect(wiped).toEqual([RIYA.profileId]);
    expect(h.controller.consumeNotice()).toEqual({ kind: 'turned_18', name: 'Riya Test' });
    expect(h.controller.getState().managed.map((m) => m.profileId)).toEqual([MOM]);
    expect(await h.controller.switchTo(RIYA.profileId)).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
    off();
    h.stop();
  });

  it('at start offline: wipes from the stored date and says why, keeping other profiles', async () => {
    const { wiped, off } = watch();
    const h = harness({ profiles: [FAKE_MOM, RIYA], now: () => BEFORE });
    await h.controller.switchTo(RIYA.profileId);
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage, now: () => AFTER });
    const spy = offline(again);
    await settle();
    // The wipe needed no answer; the list is still asked for (every session does, T06-01) and fails offline.
    expect(wiped).toEqual([RIYA.profileId]);
    expect(spy).toHaveBeenCalled();
    expect(getActingProfile()?.profileId).toBe(OWN);
    expect(h.map.has(`${CURRENT_PROFILE_KEY_PREFIX}usr_a1`)).toBe(false);
    expect(again.controller.consumeNotice()).toEqual({ kind: 'turned_18', name: null });
    off();
    again.stop();
  });

  it('does not open a profile the server still lists once the phone’s India date is the birthday', async () => {
    const { wiped, off } = watch();
    const h = harness({ profiles: [RIYA], now: () => AFTER });
    expect(await h.controller.switchTo(RIYA.profileId)).toBe(false);
    expect(wiped).toEqual([RIYA.profileId]);
    expect(h.controller.getState().managed).toEqual([]);
    off();
    h.stop();
  });
});

describe('access to a managed profile ends: its data leaves the phone', () => {
  const list = (profiles: (typeof FAKE_MOM)[]) => ({ profiles, sentRequests: [], limits: { maxProfiles: 5, used: profiles.length, canAdd: true } });

  it('wipes only the lost profile, once, after the 404 refresh', async () => {
    const wiped: string[] = [];
    const off = registerProfileWipeStep((_u, p) => void wiped.push(p));
    const h = harness({ profiles: [FAKE_MOM, FAKE_CHILD] });
    await h.controller.switchTo(MOM);
    const spy = vi.spyOn(h.family, 'listManaged').mockResolvedValue(list([FAKE_CHILD]));
    await h.controller.refreshManaged();
    await h.controller.refreshManaged();
    expect(wiped).toEqual([MOM]);
    expect(getActingProfile()?.profileId).toBe(OWN);
    spy.mockRestore();
    off();
    h.stop();
  });

  it('wipes a profile that was removed while the app was closed, and keeps a paused one', async () => {
    const wiped: string[] = [];
    const off = registerProfileWipeStep((_u, p) => void wiped.push(p));
    const h = harness({ profiles: [FAKE_MOM, FAKE_CHILD] });
    await h.controller.refreshManaged();
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage, profiles: [{ ...FAKE_MOM, available: false }] });
    await again.controller.refreshManaged();
    expect(wiped).toEqual([FAKE_CHILD.profileId]);
    off();
    again.stop();
  });

  it('drops the lost profile’s queued doses and keeps the rest', async () => {
    const data = new Map<string, string>();
    let profileId = MOM;
    let n = 0;
    const queue = createDoseQueue({
      storage: { get: async (k) => data.get(k) ?? null, set: async (k, v) => void data.set(k, v), remove: async (k) => void data.delete(k) },
      auth: { getSession: () => ({ userId: 'usr_a1' }) },
      newId: () => `id-${(n += 1)}`,
      scope: () => ({ profileId, ownProfileId: OWN }),
    });
    const dose = { scheduledDate: '2026-12-22', scheduledTime: '08:00', status: 'taken' as const };
    await queue.enqueueRecord({ ...dose, courseId: 'c-mom' }, new Date());
    profileId = OWN;
    await queue.enqueueRecord({ ...dose, courseId: 'c-own' }, new Date());
    await queue.dropProfile(MOM);
    expect((await queue.listAll()).map((i) => i.courseId)).toEqual(['c-own']);
  });

  it('cancels the profile’s record-check reminders and pushes, and no others', async () => {
    setActingProfile({ userId: 'usr_a1', ownProfileId: OWN, profileId: MOM, kind: 'managed', accessLevel: 'FULL', name: 'Mom Test', grantId: 'g' });
    const store = new Map<string, string>();
    vi.mocked(AsyncStorage.getItem).mockImplementation(async (k) => store.get(k) ?? null);
    vi.mocked(AsyncStorage.setItem).mockImplementation(async (k, v) => void store.set(k, v));
    await noteProfileReminder('ayo-chk-noted');
    const named = (identifier: string, patientProfileId?: string) => ({ identifier, content: { data: { ...(patientProfileId ? { patientProfileId } : {}) } } });
    const cancelled: string[] = [];
    const dismissed: string[] = [];
    setNotificationsModuleForTesting({
      getAllScheduledNotificationsAsync: async () => [named('ayo-chk-mom', MOM), named('ayo-own')],
      getPresentedNotificationsAsync: async () => [{ request: named('push-mom', MOM) }, { request: named('push-own', OWN) }],
      cancelScheduledNotificationAsync: async (id: string) => void cancelled.push(id),
      dismissNotificationAsync: async (id: string) => void dismissed.push(id),
    });
    await cancelProfileNotifications(MOM);
    expect(cancelled).toEqual(['ayo-chk-noted', 'ayo-chk-mom']);
    expect(dismissed).toEqual(['push-mom']);
    setNotificationsModuleForTesting(null);
  });
});

describe('the current profile', () => {
  it('defaults to the person’s own profile', () => {
    const h = harness();
    expect(getActingProfile()).toMatchObject({ profileId: OWN, kind: 'self', accessLevel: 'OWNER', name: 'Asha Test' });
    expect(actingScopeKey()).toBe(`usr_a1:${OWN}`);
    h.stop();
  });

  it('switches to a managed profile only when the list says it is ACTIVE and available', async () => {
    const h = harness({ profiles: [FAKE_MOM, { ...FAKE_MOM, profileId: 'p-pending', status: 'PENDING' }, { ...FAKE_MOM, profileId: 'p-away', available: false }] });
    expect(await h.controller.switchTo('p-pending')).toBe(false);
    expect(await h.controller.switchTo('p-away')).toBe(false);
    expect(await h.controller.switchTo('p-unknown')).toBe(false);
    expect(getActingProfile()?.profileId).toBe(OWN);
    expect(await h.controller.switchTo(MOM)).toBe(true);
    expect(getActingProfile()).toMatchObject({ profileId: MOM, kind: 'managed', accessLevel: 'FULL', name: 'Mom Test' });
    h.controller.switchToSelf();
    expect(getActingProfile()?.profileId).toBe(OWN);
    h.stop();
  });

  it('remembers the last choice per account and brings it back after a restart', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    expect(h.map.get(`${CURRENT_PROFILE_KEY_PREFIX}usr_a1`)).toBe(MOM);
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage });
    expect(getActingProfile()?.profileId).toBe(OWN); // own profile first, until the list confirms
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(MOM);
    again.stop();
  });

  it('does not bring a saved choice back if the access is gone', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage, profiles: [] });
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(OWN);
    again.stop();
  });

  it('resets to self on sign-out, and a new sign-in starts on its own profile', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    h.signOut();
    expect(getActingProfile()).toBeNull();
    expect(h.map.has(`${CURRENT_PROFILE_KEY_PREFIX}usr_a1`)).toBe(false);
    h.signIn({ userId: 'usr_a1', patientProfileId: OWN, fullName: 'Asha Test' });
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(OWN);
    h.stop();
  });

  it('a different account never inherits the last account’s choice', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    h.signOut();
    h.signIn({ userId: 'usr_b2', patientProfileId: 'profile-own-0002', fullName: 'Ravi Test' });
    await flush();
    expect(getActingProfile()).toMatchObject({ userId: 'usr_b2', profileId: 'profile-own-0002', kind: 'self' });
    h.stop();
  });

  it('with the family switch off the /family routes 404 and the person stays on their own', async () => {
    const h = harness({ enabled: false });
    expect(await h.controller.switchTo(MOM)).toBe(false);
    expect(h.controller.getState().familyEnabled).toBe(false);
    expect(getActingProfile()?.kind).toBe('self');
    h.stop();
  });

  it('follows a change of level (Full to View only) at once', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    h.family.setProfiles([{ ...FAKE_MOM, accessLevel: 'VIEW' }]);
    await h.controller.refreshManaged();
    expect(getActingProfile()?.accessLevel).toBe('VIEW');
    h.stop();
  });
});

describe('access removed while acting for someone else', () => {
  async function actingForMom(profiles = [FAKE_MOM]) {
    const h = harness({ profiles });
    await h.controller.switchTo(MOM);
    const f = vi.fn().mockResolvedValue(fail(404, 'NOT_FOUND'));
    vi.stubGlobal('fetch', f);
    const client = new ApiClient({ baseUrl: 'http://api.test' });
    return { h, f, client };
  }

  it('a 404 for the managed profile refreshes the list and, if access is gone, goes back to self with a notice', async () => {
    const { h, f, client } = await actingForMom();
    h.family.setProfiles([]); // Mom removed access
    await expect(client.get('/today')).rejects.toMatchObject({ statusCode: 404 });
    expect((f.mock.calls[0]?.[1] as { headers: Record<string, string> }).headers['X-Profile-Id']).toBe(MOM);
    await flush();
    await flush();
    expect(getActingProfile()).toMatchObject({ profileId: OWN, kind: 'self' });
    expect(h.controller.getState().notice).toEqual({ kind: 'access_removed', name: 'Mom Test' });
    expect(h.controller.getState().managed).toEqual([]);
    expect(h.map.has(`${CURRENT_PROFILE_KEY_PREFIX}usr_a1`)).toBe(false);
    expect(h.controller.consumeNotice()).toEqual({ kind: 'access_removed', name: 'Mom Test' });
    expect(h.controller.consumeNotice()).toBeNull();
    h.stop();
  });

  it('a 404 for a record that is simply gone does not move anyone while access is still ACTIVE', async () => {
    const { h, client } = await actingForMom();
    await expect(client.get('/records/missing')).rejects.toMatchObject({ statusCode: 404 });
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(MOM);
    expect(h.controller.getState().notice).toBeNull();
    h.stop();
  });

  it('a 404 on the person’s own profile never triggers the fallback', async () => {
    const h = harness();
    const refresh = vi.spyOn(h.family, 'listManaged');
    await flush();
    refresh.mockClear(); // the read every session makes at start
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fail(404, 'NOT_FOUND')));
    await new ApiClient({ baseUrl: 'http://api.test' }).get('/records/missing').catch(() => {});
    await flush();
    expect(refresh).not.toHaveBeenCalled();
    h.stop();
  });

  it('access removed by the owner while the app is closed: the saved choice is not restored', async () => {
    const h = harness();
    await h.controller.switchTo(MOM);
    h.stop();
    setActingProfile(null);
    const again = harness({ storage: h.storage, profiles: [{ ...FAKE_MOM, status: 'REVOKED' }] });
    await flush();
    await flush();
    expect(getActingProfile()?.profileId).toBe(OWN);
    again.stop();
  });
});

// ---- Data isolation -------------------------------------------------------------------------------------------

describe('nothing from one profile appears in another', () => {
  it('the in-memory caches are keyed by (account, profile) and empty on a switch', () => {
    const cache = createSessionCache<string>();
    setActingProfile(acting());
    cache.set('today', 'Asha Test: Testmed A 500 mg');
    setActingProfile(onMom());
    expect(cache.get('today')).toBeUndefined();
    cache.set('today', 'Mom Test: Testmed C 10 mg');
    setActingProfile(acting());
    expect(cache.get('today')).toBeUndefined();
    setActingProfile(acting({ userId: 'usr_b2' }));
    expect(cache.get('today')).toBeUndefined();
  });

  it('the saved emergency card is one (account, profile): Mom’s is never read as yours', async () => {
    const auth = fakeAuth(`usr_a1:${OWN}`);
    const storage = memoryStorage();
    const store = createCardSnapshotStore({ storage, auth });
    await store.write(buildCard(freshState()));
    expect(await store.read()).not.toBeNull();
    auth.signIn(`usr_a1:${MOM}`);
    expect(await store.read()).toBeNull();
    setActingProfile(onMom());
    expect(scopedSnapshotAuth.getSession()).toEqual({ userId: `usr_a1:${MOM}` });
  });

  it('drafts are kept per profile, not shared, and all go on sign-out', () => {
    const drafts = createScopedDrafts<string>(actingScopeKey);
    setActingProfile(acting());
    drafts.set('note', 'my note');
    setActingProfile(onMom());
    expect(drafts.get('note')).toBeUndefined();
    drafts.set('note', 'mom note');
    setActingProfile(acting());
    expect(drafts.get('note')).toBe('my note');
    setActingProfile(onMom());
    expect(drafts.get('note')).toBe('mom note');
    setActingProfile(null);
    drafts.clear();
    setActingProfile(onMom());
    expect(drafts.get('note')).toBeUndefined();
  });

  function queueHarness() {
    const map = new Map<string, string>();
    const storage = { get: async (k: string) => map.get(k) ?? null, set: async (k: string, v: string) => void map.set(k, v), remove: async (k: string) => void map.delete(k) };
    let current = OWN;
    let n = 0;
    const queue = createDoseQueue({
      storage,
      auth: { getSession: () => ({ userId: 'usr_a1' }) },
      newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
      scope: () => ({ profileId: current, ownProfileId: OWN }),
    });
    return { queue, map, as: (p: string) => void (current = p) };
  }
  const dose = { courseId: 'crs_1', scheduledDate: '2026-12-19', scheduledTime: '08:00' };

  it('the offline dose queue shows only the current profile’s updates, and never drops the other’s on a switch', async () => {
    const { queue, as } = queueHarness();
    await queue.enqueueRecord({ ...dose, status: 'taken' }, new Date('2026-12-19T02:35:00Z'));
    as(MOM);
    expect(await queue.list()).toEqual([]);
    await queue.enqueueRecord({ ...dose, courseId: 'crs_mom', status: 'skipped' }, new Date('2026-12-19T02:40:00Z'));
    expect((await queue.list()).map((i) => i.courseId)).toEqual(['crs_mom']);
    as(OWN);
    expect((await queue.list()).map((i) => i.courseId)).toEqual(['crs_1']);
    expect((await queue.listAll()).map((i) => i.courseId)).toEqual(['crs_1', 'crs_mom']);
    expect(await queue.count()).toBe(2);
    await queue.syncWithSession();
    expect(await queue.count()).toBe(2);
  });

  it('an update tapped before Phase 12 (no profile) is the person’s own, never Mom’s', async () => {
    const { queue, map, as } = queueHarness();
    // What an older build wrote: an entry with no profile.
    const json = JSON.stringify({
      v: 1,
      userId: 'usr_a1',
      items: [{ id: '00000000-0000-4000-8000-000000000099', kind: 'record', ...dose, status: 'taken', tappedAt: '2026-12-19T02:35:00.000Z' }],
      refused: [],
    });
    map.set('dose_queue_0', json);
    map.set('dose_queue_meta', JSON.stringify({ v: 1, userId: 'usr_a1', chunks: 1, length: json.length }));
    expect((await queue.list()).length).toBe(1);
    as(MOM);
    expect(await queue.list()).toEqual([]);
  });

  it('the replay sends each update to the profile it was tapped on', async () => {
    const { queue, as } = queueHarness();
    await queue.enqueueRecord({ ...dose, status: 'taken' }, new Date('2026-12-19T02:35:00Z'));
    as(MOM);
    await queue.enqueueRecord({ ...dose, courseId: 'crs_mom', status: 'skipped' }, new Date('2026-12-19T02:40:00Z'));
    as(OWN); // the person is back on their own profile when the phone reconnects
    const sent: { profile: string | null; courseId: string }[] = [];
    const replayer = createReplayer({
      queue,
      api: (profile) =>
        ({
          recordIntake: async (courseId: string) => {
            sent.push({ profile, courseId });
            return {} as never;
          },
          deleteIntake: async () => ({}) as never,
        }) as ReplayApi,
    });
    const r = await replayer.replay();
    expect(r.sent).toBe(2);
    expect(sent).toEqual([
      { profile: OWN, courseId: 'crs_1' },
      { profile: MOM, courseId: 'crs_mom' },
    ]);
    expect(await queue.count()).toBe(0);
  });

  it('sign-out wipes every profile’s local data, including the saved choice', async () => {
    const removed: string[] = [];
    vi.mocked(AsyncStorage.getAllKeys).mockResolvedValue([
      '@myhealthapp/persisted_meds_user_usr_a1:profile-own-0001',
      `@myhealthapp/persisted_meds_user_usr_a1:${MOM}`,
      `@myhealthapp/persisted_doses_user_usr_a1:${MOM}`,
      `${CURRENT_PROFILE_KEY_PREFIX}usr_a1`,
      '@myhealthapp/preferences',
    ] as never);
    vi.mocked(AsyncStorage.multiRemove).mockImplementation(async (keys) => void removed.push(...(keys as string[])));
    await wipeLocalData({ cancelReminders: false });
    expect(removed.sort()).toEqual(
      [
        '@myhealthapp/persisted_meds_user_usr_a1:profile-own-0001',
        `@myhealthapp/persisted_meds_user_usr_a1:${MOM}`,
        `@myhealthapp/persisted_doses_user_usr_a1:${MOM}`,
        `${CURRENT_PROFILE_KEY_PREFIX}usr_a1`,
      ].sort(),
    );
  });
});

// ---- Reminders ------------------------------------------------------------------------------------------------

describe('reminders', () => {
  it('the engine reads only the person’s own courses, even while acting for Mom', async () => {
    const f = vi.fn().mockResolvedValue(ok({ data: { courses: [], counts: { all: 0 } } }));
    vi.stubGlobal('fetch', f);
    setActingProfile(onMom());
    await loadActiveCourses().catch(() => {});
    expect(f).toHaveBeenCalled();
    for (const call of f.mock.calls) expect((call[1] as { headers: Record<string, string> }).headers['X-Profile-Id']).toBe(OWN);
  });

  const dosePush = (data: Record<string, unknown>, id = 'n1') => ({ actionIdentifier: 'expo.modules.notifications.actions.DEFAULT', notification: { date: Math.random(), request: { identifier: id, content: { data } } } });

  beforeEach(() => resetHandledResponsesForTesting());

  it('a tap on a push about Mom switches to her first, then opens the centre', async () => {
    setActingProfile(acting());
    const order: string[] = [];
    await handleReminderResponse(
      dosePush({ type: 'family_not_confirmed', patientProfileId: MOM }),
      () => order.push('today'),
      undefined,
      { switchProfile: async (id) => (order.push(`switch:${id}`), true), centre: () => order.push('centre') },
    );
    expect(order).toEqual([`switch:${MOM}`, 'centre']);
  });

  it('opens nothing when the access has gone (the switch is refused)', async () => {
    setActingProfile(acting());
    const centre = vi.fn();
    await handleReminderResponse(dosePush({ type: 'family_not_confirmed', patientProfileId: MOM }, 'n2'), vi.fn(), undefined, { switchProfile: async () => false, centre });
    expect(centre).not.toHaveBeenCalled();
  });

  it('a tap on the person’s own reminder while viewing Mom goes back to their own profile first', async () => {
    setActingProfile(onMom());
    const order: string[] = [];
    await handleReminderResponse(
      dosePush({ type: 'medicine_reminder', courseIds: ['crs_1'] }, 'n3'),
      () => order.push('today'),
      undefined,
      { switchProfile: async (id) => (order.push(`switch:${id}`), true) },
    );
    expect(order).toEqual([`switch:${OWN}`, 'today']);
  });

  it('no switch when the tap is already about the current profile, and Snooze never switches', async () => {
    setActingProfile(onMom());
    const sw = vi.fn(async () => true);
    const centre = vi.fn();
    await handleReminderResponse(dosePush({ type: 'family_not_confirmed', patientProfileId: MOM }, 'n4'), vi.fn(), undefined, { switchProfile: sw, centre });
    expect(sw).not.toHaveBeenCalled();
    expect(centre).toHaveBeenCalledTimes(1);
    await handleReminderResponse({ ...dosePush({ type: 'medicine_reminder', courseIds: [] }, 'n5'), actionIdentifier: 'SNOOZE' }, vi.fn(), undefined, { switchProfile: sw });
    expect(sw).not.toHaveBeenCalled();
  });
});

describe('the service layer', () => {
  it('has a typed call for every /family route and POST /auth/claim, with the contract’s paths and bodies', async () => {
    const calls: string[] = [];
    const client = {
      get: async (p: string) => (calls.push(`GET ${p}`), { data: null }),
      post: async (p: string, b?: unknown) => (calls.push(`POST ${p} ${JSON.stringify(b ?? null)}`), { data: null }),
      put: async (p: string, b?: unknown) => (calls.push(`PUT ${p} ${JSON.stringify(b)}`), { data: null }),
      patch: async (p: string, b?: unknown) => (calls.push(`PATCH ${p} ${JSON.stringify(b)}`), { data: null }),
      delete: async (p: string) => (calls.push(`DELETE ${p}`), { data: null }),
    };
    const api = createFamilyApi(client as never);
    const swallow = (p: Promise<unknown>) => p.catch(() => {});
    await Promise.all([
      swallow(api.listManaged()),
      swallow(api.requestAdult('+910000000000', 'VIEW')),
      swallow(api.incomingRequests()),
      swallow(api.consentCode('g1', 'inst', 'SMS')),
      swallow(api.consent('g1', { requestId: 'r', code: '123456', noticeVersion: 'v1' })),
      swallow(api.decline('g1')),
      swallow(api.cancelRequest('r1')),
      swallow(api.changeAccess('g1', { accessLevel: 'FULL', requestId: 'r', code: '1' })),
      swallow(api.removeAccess('g1')),
      swallow(api.stopManaging('g1')),
      swallow(api.listAccess(OWN)),
      swallow(api.accessActivity(20)),
      swallow(api.childConsentCode('inst')),
      swallow(api.createChild({ fullName: 'Riya Test', dateOfBirth: '2015-05-05', gender: 'female', guardianDeclaration: true, noticeVersion: 'v1', requestId: 'r', code: '1' })),
      swallow(api.inviteGuardian('c1', '+910000000001')),
      swallow(api.setChildAiReading('c1', true)),
      swallow(api.startHandover('c1', '+910000000002')),
      swallow(api.decideFormerGuardian('g1', 'KEEP', 'VIEW')),
      swallow(api.deletionWarning()),
      swallow(api.setAlertLevel('g1', 'CRITICAL_ONLY')),
      swallow(api.setLockScreenNames(true)),
      swallow(api.claim('2007-01-01', 'K7M3QX9R')),
    ]);
    expect(calls.map((c) => c.split(' ').slice(0, 2).join(' ')).sort()).toEqual(
      [
        'GET /family/managed',
        'POST /family/requests',
        'GET /family/requests/incoming',
        'POST /family/requests/g1/consent/code',
        'POST /family/requests/g1/consent',
        'POST /family/requests/g1/decline',
        'DELETE /family/requests/r1',
        'PATCH /family/access/g1',
        'DELETE /family/access/g1',
        'DELETE /family/grants/g1',
        'GET /family/access?profileId=profile-own-0001',
        'GET /family/access/activity?limit=20',
        'POST /family/children/consent/code',
        'POST /family/children',
        'POST /family/children/c1/guardians',
        'PUT /family/children/c1/ai-reading',
        'POST /family/children/c1/handover',
        'POST /family/access/g1/decision',
        'GET /family/deletion-warning',
        'PATCH /family/grants/g1',
        'PUT /auth/devices/current/lock-screen-names',
        'POST /auth/claim',
      ].sort(),
    );
    expect(calls).toContain('PATCH /family/grants/g1 {"alertLevel":"CRITICAL_ONLY"}');
    expect(calls).toContain('POST /auth/claim {"dateOfBirth":"2007-01-01","handoverCode":"K7M3QX9R"}');
  });

  it('the fake answers the same for any number (no lookup)', async () => {
    const f = createFakeFamilyApi();
    expect(await f.requestAdult('+910000000001', 'FULL')).toEqual(await f.requestAdult('+910000000002', 'VIEW'));
  });
});
