// Plan v2 Phase 9 T13, the parts that are not screens: the phone's copy of the card (D18: chunked in secure
// store, cleared on sign-out and on a change of user, never another person's), the API calls (only the changed
// keys, never a patient id), the card's wording model, and the app-icon shortcut (opens only after app lock).
// Synthetic data only ("Asha Test", "Testmed"); no network.
import { describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../services/api/client';
import { createEmergencyCardApi } from '../services/emergency/emergency-card-service';
import { CHUNK_SIZE, createCardSnapshotStore, startCardSnapshotCleanup } from '../services/emergency/card-snapshot';
import { createEmergencyCardStore } from '../services/emergency/emergency-card-store';
import { EmergencyCardSchema } from '../services/emergency/emergency-card-types';
import {
  allergyLine,
  bornLine,
  conditionLine,
  genderWord,
  hiddenPatch,
  implantDetail,
  longDateOf,
  medicineLine,
  phoneNote,
  showsReviewLine,
  telUrl,
  updatedWhen,
  withHidden,
} from '../features/emergency/cardModel';
import { shortcutStep } from '../features/emergency/shortcutModel';
import { ASHA, CARD_NOW, IBUPROFEN, NEW_PERSON, buildCard, fakeAuth, fakeCardApi, freshState, memoryStorage } from '../features/dev-preview/emergencyFixtures';

const ZONE = 'Asia/Kolkata';
const card = () => buildCard(freshState());

describe('the phone’s copy of the card (D18)', () => {
  const make = (over: { chunkSize?: number } = {}) => {
    const auth = fakeAuth('user-a');
    const storage = memoryStorage();
    const store = createCardSnapshotStore({ storage, auth, now: () => CARD_NOW, ...over });
    return { auth, storage, store };
  };

  it('saves the card and reads it back whole, with when it was saved', async () => {
    const { store } = make();
    await store.write(card());
    const copy = await store.read();
    expect(copy?.card).toEqual(card());
    expect(copy?.savedAt).toBe(CARD_NOW.toISOString());
  });

  it('cuts a large card into chunks under the secure store limit and joins them again', async () => {
    const { store, storage } = make({ chunkSize: 200 });
    await store.write(card());
    const chunks = [...storage.entries].filter(([k]) => /^ecard_snap_\d+$/.test(k));
    expect(chunks.length).toBeGreaterThan(3);
    for (const [, v] of chunks) expect(v.length).toBeLessThanOrEqual(200);
    expect((await store.read())?.card).toEqual(card());
    // The real chunk is under the platform's 2048-byte comfort level.
    expect(CHUNK_SIZE).toBeLessThan(2048);
  });

  it('a smaller card after a larger one leaves no stale chunks behind', async () => {
    const { store, storage } = make({ chunkSize: 200 });
    await store.write(card());
    const many = storage.entries.size;
    await store.write(buildCard(freshState({ ...ASHA, allergies: [], conditions: [], implants: [], courses: [], contact: null })));
    expect(storage.entries.size).toBeLessThan(many);
    expect((await store.read())?.card.allergies.items).toEqual([]);
  });

  it('a copy that is missing a piece or was changed is not shown (never half a card)', async () => {
    const { store, storage } = make({ chunkSize: 200 });
    await store.write(card());
    storage.entries.delete('ecard_snap_1');
    expect(await store.read()).toBeNull();
    await store.write(card());
    storage.entries.set('ecard_snap_0', 'x'.repeat(200));
    expect(await store.read()).toBeNull();
  });

  it('is never read back for someone else: another person’s copy is removed, not shown', async () => {
    const { auth, store, storage } = make();
    await store.write(card());
    auth.signIn('user-b');
    expect(await store.read()).toBeNull();
    expect(storage.entries.size).toBe(0);
  });

  it('saves nothing when nobody is signed in', async () => {
    const { auth, store, storage } = make();
    auth.signIn(null);
    await store.write(card());
    expect(storage.entries.size).toBe(0);
  });

  it('a save still waiting when the person signs out does not leave a copy behind', async () => {
    const { auth, store, storage } = make();
    const saving = store.write(card());
    auth.signIn(null);
    await saving;
    await store.syncWithSession();
    expect(storage.entries.size).toBe(0);
  });

  it('is cleared on sign-out', async () => {
    const { auth, store, storage } = make();
    const stop = startCardSnapshotCleanup(auth, store);
    await store.write(card());
    expect(storage.entries.size).toBeGreaterThan(0);
    auth.signIn(null); // sign-out
    await store.clear(); // lets the queued clear finish
    await vi.waitFor(() => expect(storage.entries.size).toBe(0));
    stop();
  });

  it('is cleared when a different person signs in on the same phone', async () => {
    const { auth, store, storage } = make();
    const stop = startCardSnapshotCleanup(auth, store);
    await store.write(card());
    auth.signIn('user-b');
    await vi.waitFor(() => expect(storage.entries.size).toBe(0));
    stop();
  });

  it('is kept on a refresh for the same person, and is not wiped before the saved session has been restored', async () => {
    const auth = fakeAuth('user-a');
    const storage = memoryStorage();
    const store = createCardSnapshotStore({ storage, auth, now: () => CARD_NOW });
    await store.write(card());
    // The session is not restored yet: "no session" must not look like a sign-out.
    let restored!: () => void;
    const pending = new Promise<void>((r) => (restored = r));
    const stop = startCardSnapshotCleanup({ ...auth, getSession: () => null, waitForInitialization: () => pending }, store);
    auth.signIn('user-a');
    await Promise.resolve();
    expect(storage.entries.size).toBeGreaterThan(0);
    restored();
    stop();
    auth.signIn('user-a');
    await store.syncWithSession();
    expect((await store.read())?.card.person.name).toBe('Asha Test');
  });
});

describe('the card store', () => {
  const make = (opts: { fail?: boolean } = {}) => {
    const auth = fakeAuth('user-a');
    const snapshot = createCardSnapshotStore({ storage: memoryStorage(), auth, now: () => CARD_NOW });
    const api = fakeCardApi({ state: freshState(), fail: opts.fail });
    const store = createEmergencyCardStore({ api, snapshot, auth, now: () => CARD_NOW });
    return { auth, snapshot, api, store };
  };

  it('keeps every card the server sends as the phone’s copy', async () => {
    const { store, snapshot } = make();
    await store.load();
    expect(store.get().fromPhone).toBe(false);
    expect((await snapshot.read())?.card.person.name).toBe('Asha Test');
  });

  it('offline it opens from the copy with when it was updated; with no copy it fails plainly', async () => {
    const online = make();
    await online.store.load();
    const offline = createEmergencyCardStore({ api: fakeCardApi({ fail: true }), snapshot: online.snapshot, auth: online.auth, now: () => CARD_NOW });
    await offline.load({ offline: true });
    expect(offline.get()).toMatchObject({ load: 'ready', fromPhone: true, receivedAt: CARD_NOW.toISOString() });
    const none = make({ fail: true });
    await none.store.load();
    expect(none.store.get()).toMatchObject({ load: 'failed', card: null });
  });

  it('forgets the card at once when the person signs out or changes', async () => {
    const { store, auth } = make();
    await store.load();
    expect(store.get().card).not.toBeNull();
    auth.signIn('user-b');
    expect(store.get()).toMatchObject({ load: 'idle', card: null });
  });

  it('drops an answer that arrives after the person has changed', async () => {
    const { store, auth, api } = make();
    const slow = store.load();
    auth.signIn('user-b');
    await slow;
    expect(store.get().card).toBeNull();
    expect(api.calls.get).toBe(1);
  });
});

describe('the API calls (api.md, "The emergency card")', () => {
  const calls: { method: string; endpoint: string; body: unknown }[] = [];
  const client = {
    get: async (endpoint: string) => (calls.push({ method: 'GET', endpoint, body: undefined }), { data: card() }),
    put: async (endpoint: string, body: unknown) => (calls.push({ method: 'PUT', endpoint, body }), { data: card() }),
    post: async (endpoint: string, body: unknown) => (calls.push({ method: 'POST', endpoint, body }), { data: card() }),
  } as unknown as ApiClient;

  it('GET reads the card; PUT sends only the keys given; POST reviewed sends nothing about the person', async () => {
    const api = createEmergencyCardApi(client);
    await api.get();
    await api.saveSettings({ showGender: false });
    await api.saveSettings({ hiddenCourseIds: ['c-h'] });
    await api.markReviewed();
    expect(calls).toEqual([
      { method: 'GET', endpoint: '/patient/emergency-card', body: undefined },
      { method: 'PUT', endpoint: '/patient/emergency-card/settings', body: { showGender: false } },
      { method: 'PUT', endpoint: '/patient/emergency-card/settings', body: { hiddenCourseIds: ['c-h'] } },
      { method: 'POST', endpoint: '/patient/emergency-card/reviewed', body: {} },
    ]);
    // Identity is the token's: a patient id is never sent (rule 3).
    expect(JSON.stringify(calls)).not.toMatch(/patientProfileId/i);
  });

  it('refuses a reply that is not a card', async () => {
    const bad = { get: async () => ({ data: { nope: true } }) } as unknown as ApiClient;
    await expect(createEmergencyCardApi(bad).get()).rejects.toMatchObject({ statusCode: 422 });
  });

  it('reads the card the server documents, with its nulls', () => {
    const parsed = EmergencyCardSchema.parse({ ...card(), bloodGroup: null, emergencyContact: null });
    expect(parsed.bloodGroup).toBeNull();
  });
});

describe('the card’s words', () => {
  it('formats dates on the phone’s calendar and clock', () => {
    expect(longDateOf('2026-12-05T04:00:00.000Z', ZONE)).toBe('5 Dec 2026');
    expect(updatedWhen('2026-12-11T05:50:00.000Z', ZONE)).toBe('11 Dec, 11:20 AM');
    expect(phoneNote('2026-12-11T05:50:00.000Z', ZONE)).toBe('Updated on this phone 11 Dec, 11:20 AM');
  });

  it('born line: date of birth always; the age and gender only when the card has them', () => {
    const c = card();
    expect(bornLine(c)).toBe('Born 12 Mar 1992 (34) · Female');
    expect(bornLine({ ...c, person: { ...c.person, gender: null } })).toBe('Born 12 Mar 1992 (34)');
    expect(bornLine({ ...c, person: { ...c.person, age: null } })).toBe('Born 12 Mar 1992 · Female');
    expect(bornLine({ ...c, person: { ...c.person, dateOfBirth: null, age: null, gender: null } })).toBeNull();
    expect(genderWord('FEMALE')).toBe('Female');
    expect(genderWord('Non-binary')).toBe('Non-binary');
  });

  it('allergy, medicine, condition and implant lines match the spec', () => {
    const c = card();
    expect(allergyLine(c.allergies.items[0]!)).toBe('Penicillin · Allergy · Doctor confirmed · rash, swelling · Severe');
    expect(allergyLine({ ...IBUPROFEN, reactions: [] })).toBe('Ibuprofen · Side effect · Not confirmed');
    expect(medicineLine(c.medicines.items[2]!)).toBe('Testmed H · 10 mg · Every day · 9:00 AM');
    expect(conditionLine(c.conditions.items[2]!)).toBe('Migraine · Not confirmed');
    expect(implantDetail(c.implants.items[0]!)).toBe('Left chest · 2022 · Medtronic Azure');
  });

  it('a Not sure condition says so; nothing is added to a plain one', () => {
    expect(conditionLine({ id: 'k', name: 'Testflutter', status: 'NOT_SURE', certainty: 'CONFIRMED', notConfirmed: false })).toBe('Testflutter · Not sure');
    expect(conditionLine({ id: 'k', name: 'Asthma', status: 'CURRENT', certainty: 'CONFIRMED', notConfirmed: false })).toBe('Asthma');
  });

  it('dials only the plus and the digits', () => {
    expect(telUrl('+91 98765-01234')).toBe('tel:+919876501234');
  });

  it('hidden lists: the whole list is sent, with one id added or taken out', () => {
    expect(withHidden(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(withHidden(['a', 'b'], 'a', false)).toEqual(['b']);
    expect(withHidden(['a'], 'a', true)).toEqual(['a']);
    expect(hiddenPatch(card(), 'hiddenImplantIds', 'i-knee', true)).toEqual({ hiddenImplantIds: ['i-knee'] });
  });

  it('the review line waits for the checklist while the card has never been reviewed', () => {
    const first = buildCard(freshState(NEW_PERSON, { review: { reviewedAt: null, needsReview: true, reason: 'NEVER_REVIEWED' }, reviewedAt: null }));
    expect(first.checklist.needed).toBe(true);
    expect(showsReviewLine(first)).toBe(false);
    expect(showsReviewLine({ ...first, review: { reviewedAt: null, needsReview: true, reason: 'CHANGED' } })).toBe(true);
    expect(showsReviewLine(card())).toBe(false);
  });
});

describe('the app-icon shortcut opens the card only after app lock (D15)', () => {
  it('with no lock it opens; with the lock screen up it waits for the unlock; with the lock on and no lock screen (a cold start) it asks first', () => {
    expect(shortcutStep({ lockOn: false, gateLocked: false })).toBe('open');
    expect(shortcutStep({ lockOn: false, gateLocked: true })).toBe('open');
    expect(shortcutStep({ lockOn: true, gateLocked: true })).toBe('wait');
    expect(shortcutStep({ lockOn: true, gateLocked: false })).toBe('prompt');
  });
});
