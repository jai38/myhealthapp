// Phase 10 T9: Personal details, consent and Help rules, and the account calls (PATCH with If-Match, consent,
// AI reading). Synthetic data only (Asha Test).
import { describe, it, expect } from 'vitest';
import { createAccountSecurityClient } from '../services/auth/account-security-client';
import { PhoneAuthError } from '../services/auth/phone-auth-client';
import { ReadingSchema } from '../services/records/reading-types';
import { formFromAccount, hasChanges, isUnder18Dob, nameChanged, profilePatch, validatePersonal } from '../features/personal/personalModel';
import { compareConsentVersions, consentDate, isOlderThanCurrent } from '../features/consent/consentModel';
import { contactSupportMail, reportProblemMail, supportMailto } from '../features/help/supportMail';
import { en } from '../design/strings';

interface Seen { url: string; init: RequestInit }
function mk(replies: { status: number; body: unknown }[], seen: Seen[] = []) {
  let i = 0;
  const f = (async (url: string, init?: RequestInit) => {
    seen.push({ url, init: init ?? {} });
    const r = replies[Math.min(i++, replies.length - 1)]!;
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
  return createAccountSecurityClient({ token: async () => 'tok', refresh: async () => 'rejected', fetch: f });
}
const hdr = (s: Seen) => s.init.headers as Record<string, string>;
const TODAY = { year: 2026, month: 12, day: 14 };
const SAVED = formFromAccount({ fullName: 'Asha Test', dateOfBirth: '1992-03-14', gender: 'FEMALE', email: 'asha@seed.ayoreni.test' });

describe('account calls', () => {
  it('PATCH /auth/account/profile sends If-Match with the last updatedAt and never a patientProfileId', async () => {
    const seen: Seen[] = [];
    const res = await mk([{ status: 200, body: { data: { fullName: 'Asha T Test', dateOfBirth: '1992-03-14', gender: 'FEMALE', updatedAt: '2026-12-14T10:00:00.000Z' } } }], seen).patchProfile({ fullName: 'Asha T Test' }, '2026-12-01T08:00:00.000Z');
    expect(seen[0]!.url).toMatch(/\/auth\/account\/profile$/);
    expect(seen[0]!.init.method).toBe('PATCH');
    expect(hdr(seen[0]!)['If-Match']).toBe('"2026-12-01T08:00:00.000Z"');
    expect(JSON.parse(String(seen[0]!.init.body))).toEqual({ fullName: 'Asha T Test' });
    expect(String(seen[0]!.init.body)).not.toContain('patientProfileId');
    expect(res.updatedAt).toBe('2026-12-14T10:00:00.000Z');
  });
  it('a stale If-Match is CHANGED_ELSEWHERE; under 18 is UNDER_18', async () => {
    const stale = await mk([{ status: 409, body: { error: { code: 'CHANGED_ELSEWHERE', details: { updatedAt: '2026-12-10T00:00:00.000Z' } } } }]).patchProfile({ fullName: 'X' }, 'old').catch((e) => e);
    expect(stale).toBeInstanceOf(PhoneAuthError);
    expect(stale.code).toBe('CHANGED_ELSEWHERE');
    expect(stale.details.updatedAt).toBe('2026-12-10T00:00:00.000Z');
    const young = await mk([{ status: 422, body: { error: { code: 'UNDER_18' } } }]).patchProfile({ dateOfBirth: '2012-01-01' }, null).catch((e) => e);
    expect(young.code).toBe('UNDER_18');
  });
  it('no If-Match header when there is no updatedAt', async () => {
    const seen: Seen[] = [];
    await mk([{ status: 200, body: { data: { fullName: 'A', dateOfBirth: '1992-03-14', gender: 'MALE', updatedAt: 'u' } } }], seen).patchProfile({ gender: 'MALE' }, null);
    expect(hdr(seen[0]!)['If-Match']).toBeUndefined();
  });
  it('consent grant, withdraw and AI reading use the contract paths and bodies', async () => {
    const seen: Seen[] = [];
    const c = mk([
      { status: 200, body: { data: { healthDataConsent: { version: 'v', recordedAt: 'r' } } } },
      { status: 200, body: { data: { accountState: 'DEACTIVATED' } } },
      { status: 200, body: { data: { aiReading: { enabled: false, changedAt: 'c' } } } },
    ], seen);
    expect(await c.grantHealthDataConsent('2026-11-health-data-v1')).toEqual({ version: 'v', recordedAt: 'r' });
    await c.withdrawHealthDataConsent();
    expect(await c.setAiReading(false)).toEqual({ enabled: false, changedAt: 'c' });
    expect(seen.map((s) => [s.init.method, s.url.replace(/^.*\/auth/, '/auth')])).toEqual([
      ['POST', '/auth/account/consents/health-data'],
      ['POST', '/auth/account/consents/health-data/withdraw'],
      ['PUT', '/auth/account/ai-reading'],
    ]);
    expect(JSON.parse(String(seen[0]!.init.body))).toEqual({ version: '2026-11-health-data-v1' });
    expect(JSON.parse(String(seen[1]!.init.body))).toEqual({});
    expect(JSON.parse(String(seen[2]!.init.body))).toEqual({ enabled: false });
  });
  it('GET /auth/account keeps the server version, date, reference and updatedAt as given', async () => {
    const a = await mk([{ status: 200, body: { data: { phone: '+919999900001', profileComplete: true, hasRecoveryCode: true, accountState: 'ACTIVE', aiReading: { enabled: true }, supportReference: 'AYR-7K2Q9M', healthDataConsent: { version: '2026-06-health-data-v1', recordedAt: '2026-06-02T08:30:00.000Z' }, updatedAt: '2026-12-01T08:00:00.000Z' } } }]).account();
    expect(a.healthDataConsent).toEqual({ version: '2026-06-health-data-v1', recordedAt: '2026-06-02T08:30:00.000Z' });
    expect(a.supportReference).toBe('AYR-7K2Q9M');
    expect(a.updatedAt).toBe('2026-12-01T08:00:00.000Z');
  });
});

describe('Personal details rules (AT-PR1-05, AT-PR1-17)', () => {
  it('under 18 is caught and nothing is built to send', () => {
    const form = { ...SAVED, dateOfBirth: { year: 2012, month: 1, day: 1 } };
    expect(isUnder18Dob(form, TODAY)).toBe(true);
    expect(isUnder18Dob(SAVED, TODAY)).toBe(false);
  });
  it('sends only what changed; an emptied email is null; unchanged is no call', () => {
    expect(profilePatch(SAVED, SAVED)).toBeNull();
    expect(profilePatch({ ...SAVED, fullName: ' Asha T Test ' }, SAVED)).toEqual({ fullName: 'Asha T Test' });
    expect(profilePatch({ ...SAVED, email: '' }, SAVED)).toEqual({ email: null });
    expect(profilePatch({ ...SAVED, gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' }, SAVED)).toEqual({ gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' });
    expect(JSON.stringify(profilePatch({ ...SAVED, fullName: 'B' }, SAVED))).not.toContain('patientProfileId');
  });
  it('email is optional; Self-describe needs its words (the server requires them)', () => {
    expect(validatePersonal({ ...SAVED, email: '' }, TODAY)).toEqual({});
    expect(validatePersonal({ ...SAVED, email: 'nope' }, TODAY).email).toBe('personal.errorEmail');
    expect(validatePersonal({ ...SAVED, gender: 'SELF_DESCRIBE' }, TODAY).genderSelfDescription).toBe('personal.errorSelfDescribe');
    expect(validatePersonal({ ...SAVED, fullName: ' ' }, TODAY).fullName).toBe('personal.errorName');
  });
  it('the name note shows only when the name differs', () => {
    expect(nameChanged(SAVED, SAVED)).toBe(false);
    expect(nameChanged({ ...SAVED, fullName: 'Asha Q Test' }, SAVED)).toBe(true);
    expect(hasChanges({ ...SAVED, fullName: 'Asha Q Test' }, SAVED)).toBe(true);
  });
  it('a missing field stays empty, never guessed (rule 13)', () => {
    const f = formFromAccount({});
    expect(f).toEqual({ fullName: '', dateOfBirth: null, gender: null, genderSelfDescription: '', email: '' });
  });
});

describe('Consent version rules (D7)', () => {
  it('an older server version asks again; the same, newer or none does not', () => {
    const now = '2026-11-health-data-v1';
    expect(isOlderThanCurrent('2026-06-health-data-v1', now)).toBe(true);
    expect(isOlderThanCurrent('2026-11-health-data-v1', now)).toBe(false);
    expect(isOlderThanCurrent('2027-01-health-data-v1', now)).toBe(false);
    expect(isOlderThanCurrent(undefined, now)).toBe(false);
    expect(isOlderThanCurrent('something-unreadable', now)).toBe(true);
    expect(compareConsentVersions('2026-11-health-data-v2', now)).toBeGreaterThan(0);
  });
  it('the date is the server date, or nothing', () => {
    expect(consentDate('2026-12-05T08:30:00.000Z')).toBe('5 Dec 2026');
    expect(consentDate('nonsense')).toBeNull();
    expect(consentDate(undefined)).toBeNull();
  });
});

describe('Help emails (PR-01 §6, rule 8)', () => {
  it('Contact support carries only the reference', () => {
    const m = contactSupportMail('AYR-7K2Q9M');
    expect(m.lines).toEqual(['Your reference AYR-7K2Q9M']);
    expect(decodeURIComponent(supportMailto(m))).toContain('body=Your reference AYR-7K2Q9M');
    expect(contactSupportMail(null).lines).toEqual([]);
  });
  it('Report a problem holds the app version, the phone model and the reference only', () => {
    const m = reportProblemMail({ appVersion: '1.2.3', phoneModel: 'Test Phone', reference: 'AYR-7K2Q9M' });
    expect(m.lines.filter((l) => l.trim())).toEqual(['What happened:', 'App version: 1.2.3', 'Phone: Test Phone', 'Reference: AYR-7K2Q9M']);
    expect(en['help.reportProblemBody']).toMatch(/never attached/);
  });
});

describe('Save Without Reading when AI reading is off (D7)', () => {
  it('a reading failed with AI_READING_OFF still parses', () => {
    const r = ReadingSchema.safeParse({ id: 'r1', recordId: 'rec1', readingStatus: 'failed', failureCode: 'AI_READING_OFF', items: [] });
    expect(r.success).toBe(true);
  });
});
