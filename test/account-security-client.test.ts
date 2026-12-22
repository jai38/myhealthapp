// T7 account security client against the shapes in docs/contracts/ui-needs.md (7 Dec 2026), with a
// fake fetch. Everything the screens call for recovery, devices, change number and recover.
import { describe, it, expect } from 'vitest';
import { createAccountSecurityClient, recoveryCodeOf } from '../services/auth/account-security-client';
import { PhoneAuthError } from '../services/auth/phone-auth-client';
import { cleanModel } from '../services/auth/device-info';

interface Seen { url: string; init: RequestInit }
function fakeFetch(replies: { status: number; body: unknown }[], seen: Seen[] = []) {
  let i = 0;
  return (async (url: string, init?: RequestInit) => {
    seen.push({ url, init: init ?? {} });
    const r = replies[Math.min(i++, replies.length - 1)]!;
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
}
const mk = (replies: { status: number; body: unknown }[], seen: Seen[] = [], refresh: 'retry' | 'rejected' = 'retry') => {
  let token = 'tok1';
  return createAccountSecurityClient({
    token: async () => token,
    refresh: async () => { token = 'tok2'; return refresh; },
    fetch: fakeFetch(replies, seen),
  });
};
const auth = (s: Seen) => (s.init.headers as Record<string, string>).Authorization;
const body = (s: Seen) => JSON.parse(String(s.init.body));

describe('recovery code state', () => {
  it('uses the server field, else hasRecoveryCode', () => {
    expect(recoveryCodeOf({ hasRecoveryCode: true })).toEqual({ state: 'set' });
    expect(recoveryCodeOf({ hasRecoveryCode: false })).toEqual({ state: 'none' });
    expect(recoveryCodeOf({ hasRecoveryCode: true, recoveryCode: { state: 'unconfirmed', madeAt: 'x' } })).toEqual({ state: 'unconfirmed', madeAt: 'x' });
    expect(recoveryCodeOf({ hasRecoveryCode: true, recoveryCode: { state: 'used', usedAt: 'y' } }).state).toBe('used');
  });
  it('confirm is a POST with the token and no body; a missing route (404) is not an error yet', async () => {
    const seen: Seen[] = [];
    await mk([{ status: 200, body: { data: { confirmed: true } } }], seen).confirmRecoveryCode();
    expect(seen[0]!.url).toMatch(/\/auth\/recovery-code\/confirm$/);
    expect(seen[0]!.init.method).toBe('POST');
    expect(auth(seen[0]!)).toBe('Bearer tok1');
    await expect(mk([{ status: 404, body: { error: { code: 'NOT_FOUND' } } }]).confirmRecoveryCode()).rejects.toBeInstanceOf(PhoneAuthError);
    await expect(mk([{ status: 500, body: { error: { code: 'X' } } }]).confirmRecoveryCode()).rejects.toBeInstanceOf(PhoneAuthError);
  });
});

describe('H1 recovery code replacement', () => {
  it('sends changeToken in the body when given, and no body for a first code', async () => {
    const seen: Seen[] = [];
    const reply = { status: 201, body: { data: { recoveryCode: 'K7QF-29XD-M4PN-8RWC' } } };
    await mk([reply], seen).makeRecoveryCode('ct-1');
    expect(seen[0]!.url).toMatch(/\/auth\/recovery-code$/);
    expect(body(seen[0]!)).toEqual({ changeToken: 'ct-1' });
    const first: Seen[] = [];
    await mk([reply], first).makeRecoveryCode();
    expect(first[0]!.init.body).toBeUndefined();
  });
  it('403 FRESH_PROOF_REQUIRED and 409 RECOVERY_CODE_TOO_NEW come through as their own codes', async () => {
    await expect(mk([{ status: 403, body: { error: { code: 'FRESH_PROOF_REQUIRED' } } }]).makeRecoveryCode()).rejects.toMatchObject({ code: 'FRESH_PROOF_REQUIRED', status: 403 });
    await expect(mk([{ status: 409, body: { error: { code: 'RECOVERY_CODE_TOO_NEW' } } }]).verifyCurrent({ recoveryCode: 'K7QF29XDM4PN8RWC' })).rejects.toMatchObject({ code: 'RECOVERY_CODE_TOO_NEW' });
  });
  it('withdrawing health-data consent returns purgeAfter', async () => {
    const r = await mk([{ status: 200, body: { data: { accountState: 'DEACTIVATED', purgeAfter: '2027-01-19T10:00:00.000Z' } } }]).withdrawHealthDataConsent();
    expect(r.purgeAfter).toBe('2027-01-19T10:00:00.000Z');
  });
});

describe('devices', () => {
  it('shows the model, else the name it signed in with, and null for a missing last use', async () => {
    const rows = await mk([
      { status: 200, body: { data: [
        { id: 'a', name: 'iPhone', model: 'iPhone 15', platform: 'ios', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-02T09:00:00Z', current: true },
        { id: 'b', name: 'Android phone', platform: 'android', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: null, current: false },
        { id: 'c', name: 'Web browser', model: '  ', platform: 'weird', createdAt: '2026-11-16T09:00:00Z', current: false },
      ] } },
    ]).devices();
    expect(rows.map((r) => r.label)).toEqual(['iPhone 15', 'Android phone', 'Web browser']);
    expect(rows[1]!.lastSeenAt).toBeNull();
    expect(rows[2]!.platform).toBe('other');
  });
  it('signs out one phone with DELETE and all the others with POST revoke-others', async () => {
    const seen: Seen[] = [];
    const c = mk([{ status: 200, body: { data: { revoked: true } } }, { status: 200, body: { data: { revoked: 2 } } }], seen);
    await c.signOutDevice('a b');
    expect(seen[0]!.url).toMatch(/\/auth\/devices\/a%20b$/);
    expect(seen[0]!.init.method).toBe('DELETE');
    expect(await c.signOutOtherDevices()).toBe(2);
    expect(seen[1]!.url).toMatch(/\/auth\/devices\/revoke-others$/);
    expect(seen[1]!.init.method).toBe('POST');
  });
  it('a 401 renews the session once and retries with the new token; a rejected renewal throws', async () => {
    const seen: Seen[] = [];
    const ok = await mk([{ status: 401, body: { error: { code: 'UNAUTHORIZED' } } }, { status: 200, body: { data: [] } }], seen).devices();
    expect(ok).toEqual([]);
    expect(seen.map(auth)).toEqual(['Bearer tok1', 'Bearer tok2']);
    await expect(mk([{ status: 401, body: { error: { code: 'UNAUTHORIZED' } } }], [], 'rejected').devices()).rejects.toMatchObject({ status: 401 });
  });
});

describe('change number', () => {
  it('sends the current-number steps, then the new number with the change token, and never a patientProfileId', async () => {
    const seen: Seen[] = [];
    const reply = { requestId: 'r1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP', smsAvailable: false };
    const c = mk([
      { status: 200, body: { data: reply } },
      { status: 200, body: { data: { changeToken: 'ct', expiresInSeconds: 600 } } },
      { status: 200, body: { data: { changeToken: 'ct2', expiresInSeconds: 600 } } },
      { status: 200, body: { data: reply } },
      { status: 200, body: { data: { phone: '+919812345678', otherDevicesSignedOut: 2, recoveryCodeUsed: true, recoveryCode: 'W3MK-77QD-R8TB-4HNV' } } },
    ], seen);
    await c.startChange({ installId: 'i', channel: 'WHATSAPP' });
    await c.verifyCurrent({ requestId: 'r1', code: '123456' });
    await c.verifyCurrent({ recoveryCode: 'K7QF-29XD-M4PN-8RWC' });
    await c.requestNewNumber({ newPhone: '+919812345678', installId: 'i', channel: 'WHATSAPP', changeToken: 'ct' });
    const done = await c.confirmChange({ requestId: 'r2', code: '123456', changeToken: 'ct' });
    expect(seen.map((s) => s.url.replace(/^.*\/auth/, ''))).toEqual([
      '/phone-change/current/request', '/phone-change/current/verify', '/phone-change/current/verify', '/phone-change/request', '/phone-change/confirm',
    ]);
    expect(body(seen[1]!)).toEqual({ requestId: 'r1', code: '123456' });
    expect(body(seen[2]!)).toEqual({ recoveryCode: 'K7QF-29XD-M4PN-8RWC' });
    expect(body(seen[3]!)).toEqual({ newPhone: '+919812345678', installId: 'i', channel: 'WHATSAPP', changeToken: 'ct' });
    expect(done).toEqual({ phone: '+919812345678', otherDevicesSignedOut: 2, recoveryCodeUsed: true, recoveryCode: 'W3MK-77QD-R8TB-4HNV' });
    for (const s of seen) expect(String(s.init.body)).not.toMatch(/patientProfileId/);
  });
  it('maps the errors the screens react to', async () => {
    for (const code of ['SAME_NUMBER', 'PHONE_IN_USE', 'WRONG_RECOVERY_CODE', 'WRONG_CODE', 'CODE_EXPIRED', 'LOCKED']) {
      const err = await mk([{ status: 400, body: { error: { code, details: { attemptsLeft: 2 } } } }]).requestNewNumber({ newPhone: '+1', installId: 'i', channel: 'WHATSAPP', changeToken: 't' }).catch((e) => e);
      expect(err).toMatchObject({ code, details: { attemptsLeft: 2 } });
    }
  });
});

describe('recover (signed out)', () => {
  it('sends no Authorization on any of the three steps', async () => {
    const seen: Seen[] = [];
    const reply = { requestId: 'r1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'SMS' };
    const c = mk([
      { status: 200, body: { data: { recoveryToken: 'rt', expiresInSeconds: 600 } } },
      { status: 200, body: { data: reply } },
      { status: 200, body: { data: { status: 'SIGNED_IN', isNewUser: false, profileComplete: true, accessToken: 'a', refreshToken: 'r', expiresAt: 1, deviceId: 'd', recoveryCodeUsed: true, phone: '+919812345678', otherDevicesSignedOut: 1, recoveryCode: 'W3MK-77QD-R8TB-4HNV' } } },
    ], seen);
    expect((await c.recoverStart({ phone: '+919876543210', recoveryCode: 'K7QF-29XD-M4PN-8RWC', installId: 'i' })).recoveryToken).toBe('rt');
    expect((await c.recoverRequest({ recoveryToken: 'rt', newPhone: '+919812345678', installId: 'i', channel: 'SMS' })).channel).toBe('SMS');
    const r = await c.recoverConfirm({ recoveryToken: 'rt', requestId: 'r1', code: '123456', device: { installId: 'i', name: 'iPhone', platform: 'ios', model: 'iPhone 15' } });
    expect(r.recoveryCodeUsed).toBe(true);
    expect(r.recoveryCode).toBe('W3MK-77QD-R8TB-4HNV');
    for (const s of seen) expect(auth(s)).toBeUndefined();
    expect(seen.map((s) => s.url.replace(/^.*\/auth/, ''))).toEqual(['/recover/start', '/recover/request', '/recover/confirm']);
    expect(body(seen[2]!).device.model).toBe('iPhone 15');
  });
  it('a no-match is the same error for any number', async () => {
    const err = await mk([{ status: 400, body: { error: { code: 'RECOVERY_NO_MATCH' } } }]).recoverStart({ phone: '+919876543210', recoveryCode: 'X', installId: 'i' }).catch((e) => e);
    expect(err).toMatchObject({ code: 'RECOVERY_NO_MATCH', status: 400 });
  });
});

describe('device model', () => {
  it('is capped at 64 characters with control characters removed', () => {
    expect(cleanModel('Pixel\u0000 7\n')).toBe('Pixel 7');
    expect(cleanModel('x'.repeat(100))).toHaveLength(64);
    expect(cleanModel('  ')).toBeNull();
    expect(cleanModel(null)).toBeNull();
  });
});
