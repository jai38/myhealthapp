// Plan v2 Phase 3 T4: the implants and emergency-contact clients against api.md. No patient id is
// ever sent (rule 3); delete carries the reason; PUT replaces; a reply that doesn't match is
// refused; a 400 keeps its failed field names.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from '../services/api/client';
import { createEmergencyContactApi, createEmergencyContactStore } from '../services/profile/emergency-contact-service';
import { createImplantApi, createImplantStore } from '../services/profile/implant-service';

const IMPLANT = {
  id: 'imp-1', name: 'Pacemaker', kind: 'PACEMAKER', bodyLocation: 'Left chest', placedYear: 2021, placedMonth: null,
  hospital: null, brandModel: null, serialNumber: 'SN-TEST-481516', notes: null, removalReason: null, removedAt: null, source: 'USER',
  createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z',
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
  return { client, calls };
}

afterEach(() => vi.unstubAllGlobals());

describe('implants client', () => {
  it('lists the active and the removed, and never sends a patient id', async () => {
    const { client, calls } = setup(() => ({ body: { data: { implants: [IMPLANT], removed: [] } } }));
    const list = await createImplantApi(client).list();
    expect(list.implants[0]!.name).toBe('Pacemaker');
    expect(calls[0]!.url).toBe('https://api.test/api/v1/patient/implants');
    expect(String(calls[0]!.init.body ?? '')).not.toMatch(/patientProfileId/i);
  });

  it('adds, updates (null clears) and restores', async () => {
    const { client, calls } = setup(() => ({ status: 200, body: { data: IMPLANT } }));
    const api = createImplantApi(client);
    await api.add({ name: 'Pacemaker', placedYear: 2021 });
    await api.update('imp-1', { name: 'Pacemaker', serialNumber: null });
    await api.restore('imp-1');
    expect(calls.map((c) => `${c.init.method} ${c.url.replace('https://api.test/api/v1', '')}`)).toEqual([
      'POST /patient/implants',
      'PATCH /patient/implants/imp-1',
      'POST /patient/implants/imp-1/restore',
    ]);
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ name: 'Pacemaker', placedYear: 2021 });
    expect(JSON.parse(String(calls[1]!.init.body))).toEqual({ name: 'Pacemaker', serialNumber: null });
  });

  it('removing sends the reason in the DELETE body, or no body without one', async () => {
    const { client, calls } = setup(() => ({ status: 204 }));
    const api = createImplantApi(client);
    await api.remove('imp-1', 'TAKEN_OUT');
    await api.remove('imp-1', null);
    expect(calls[0]!.init.method).toBe('DELETE');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ reason: 'TAKEN_OUT' });
    expect(calls[1]!.init.body).toBeUndefined();
  });

  it('refuses a reply that does not match', async () => {
    const { client } = setup(() => ({ body: { data: { implants: 'nope' } } }));
    await expect(createImplantApi(client).list()).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });

  it('the store keeps what it last loaded when a reload fails', async () => {
    let fail = false;
    const { client } = setup(() => (fail ? { status: 500, body: { error: { code: 'INTERNAL_ERROR', message: 'x' } } } : { body: { data: { implants: [IMPLANT], removed: [] } } }));
    const store = createImplantStore(createImplantApi(client));
    await store.load();
    fail = true;
    await expect(store.load()).rejects.toBeInstanceOf(ApiError);
    expect(store.get()?.implants).toHaveLength(1);
  });
});

describe('emergency contact client', () => {
  it('reads null when none is saved, and holds that apart from "not loaded"', async () => {
    const { client } = setup(() => ({ body: { data: null } }));
    const store = createEmergencyContactStore(createEmergencyContactApi(client));
    expect(store.get()).toBeNull();
    await store.load();
    expect(store.get()).toEqual({ contact: null });
  });

  it('PUT replaces with what was sent; DELETE removes', async () => {
    const { client, calls } = setup((_, init) =>
      init.method === 'DELETE' ? { status: 204 } : { body: { data: { name: 'Ravi Test', relationship: null, phone: '+919876540000', updatedAt: '2026-11-01T00:00:00Z' } } },
    );
    const api = createEmergencyContactApi(client);
    const saved = await api.save({ name: 'Ravi Test', relationship: null, phone: '98765 40000' });
    await api.remove();
    expect(saved.phone).toBe('+919876540000');
    expect(calls[0]!.init.method).toBe('PUT');
    expect(calls[0]!.url).toBe('https://api.test/api/v1/patient/emergency-contact');
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ name: 'Ravi Test', relationship: null, phone: '98765 40000' });
    expect(calls[1]!.init.method).toBe('DELETE');
  });

  it('a 400 keeps the failed field names so the phone can be flagged', async () => {
    const { client } = setup(() => ({ status: 400, body: { error: { code: 'VALIDATION_ERROR', message: 'bad', fields: [{ path: 'phone', message: 'not a mobile number' }] } } }));
    const error = await createEmergencyContactApi(client).save({ phone: '12' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual([{ path: 'phone', message: 'not a mobile number' }]);
  });
});
