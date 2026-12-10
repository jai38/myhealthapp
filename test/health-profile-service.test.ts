// Plan v2 Phase 3: the health profile client against api.md. No patient id
// is ever sent (rule 3); delete is a plain DELETE (the server keeps history); a reply that
// doesn't match is refused rather than shown.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../services/api/client';
import { createHealthProfileApi, createHealthProfileStore } from '../services/profile/health-profile-service';

const PROFILE = {
  heightCm: 162.56,
  heightUnit: 'in',
  heightValue: 64,
  weightValue: null,
  weightKg: null,
  weightUnit: null,
  bloodGroup: 'UNKNOWN',
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [{ id: 'a1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: null, severity: 'NOT_SURE' }],
  completeness: { done: 6, total: 8, missing: ['weight', 'somethingNew'] },
};

function setup(reply: (url: string, init: RequestInit) => { status?: number; body?: unknown }) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const r = reply(url, init);
      const status = r.status ?? 200;
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => {
          if (r.body === undefined) throw new Error('no body');
          return r.body;
        },
      } as Response;
    }),
  );
  const client = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
  return { api: createHealthProfileApi(client), calls };
}

afterEach(() => vi.unstubAllGlobals());

describe('health profile client', () => {
  it('reads the profile; unknown missing keys are dropped', async () => {
    const { api, calls } = setup(() => ({ body: { data: PROFILE } }));
    const p = await api.get();
    expect(calls[0]!.url).toBe('https://api.test/api/v1/patient/health-profile');
    expect(p.completeness.missing).toEqual(['weight']);
    expect(p.allergies[0]!.allergenAsTyped).toBe('Penic');
  });

  it('PUTs only the patch, with no patient id', async () => {
    const { api, calls } = setup(() => ({ body: { data: PROFILE } }));
    await api.save({ bloodGroup: 'UNKNOWN' });
    expect(calls[0]!.init.method).toBe('PUT');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ bloodGroup: 'UNKNOWN' });
    expect(String(calls[0]!.init.body)).not.toMatch(/patientProfileId/);
  });

  it('PUTs height and weight as typed, in the person\'s unit (the server converts)', async () => {
    const { api, calls } = setup(() => ({ body: { data: PROFILE } }));
    await api.save({ height: { value: 64, unit: 'in' }, weight: null });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ height: { value: 64, unit: 'in' }, weight: null });
  });

  it('reads height back in the unit it was typed in', async () => {
    const { api } = setup(() => ({ body: { data: PROFILE } }));
    expect(await api.get()).toMatchObject({ heightValue: 64, heightUnit: 'in' });
  });

  it('adds, edits and deletes allergies on their routes', async () => {
    const allergy = { id: 'a1', allergenAsTyped: 'Testnut' };
    const { api, calls } = setup((_url, init) => (init.method === 'DELETE' ? { status: 204 } : { body: { data: allergy } }));
    await api.addAllergy({ allergenAsTyped: 'Testnut' });
    await api.updateAllergy('a 1', { allergenAsTyped: 'Testnut', severity: 'MILD' });
    await api.deleteAllergy('a1');
    expect(calls.map((c) => `${c.init.method} ${c.url.replace('https://api.test/api/v1', '')}`)).toEqual([
      'POST /patient/allergies',
      'PATCH /patient/allergies/a%201',
      'DELETE /patient/allergies/a1',
    ]);
  });

  it('refuses a reply that does not match', async () => {
    const { api } = setup(() => ({ body: { data: { heightCm: 'tall' } } }));
    await expect(api.get()).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });

  it('the shared store tells listeners when the profile changes', async () => {
    const { api } = setup(() => ({ body: { data: PROFILE } }));
    const store = createHealthProfileStore(api);
    const seen: unknown[] = [];
    const off = store.subscribe((p) => seen.push(p?.heightCm));
    await store.load();
    store.set(null);
    off();
    store.set(null);
    expect(seen).toEqual([162.56, undefined]);
  });
});
