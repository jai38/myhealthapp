// Phase 10 T10 (PR-01 §5.3 to §5.5, D2 to D5, D12): the pure rules, the sign-in reducer's coming-back steps, the
// lifecycle calls and the local wipe. Synthetic data only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_SIGNIN, signinReducer, type SigninEvent } from '../features/signin/signinFlow';
import { deletionDatePreview, exportPhase, pauseLine, pauseLines, purgeDateText } from '../features/account/closeAccountModel';
import { phoneAuthClient, PhoneAuthError } from '../services/auth/phone-auth-client';
import { authService } from '../services/auth/auth-service';
import { registerWipeStep, wipeLocalData } from '../services/security/local-wipe';
import { fakeSeed } from '../features/dev-preview/medicinesFake';

const NOW = new Date(2026, 11, 14, 12, 0).getTime();
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0).toISOString();
const run = (events: SigninEvent[], from = INITIAL_SIGNIN) => events.reduce(signinReducer, from);
const sent: SigninEvent = { type: 'CODE_SENT', phone: '9876543210', requestId: 'r1', sentAtMs: 0, resendAfterSeconds: 30 };

describe('dates', () => {
  it('the final message date is 30 days out, in the phone zone', () => {
    expect(deletionDatePreview(NOW)).toBe('13 Jan 2027');
    expect(purgeDateText(at(2027, 1, 4), NOW)).toBe('4 Jan 2027');
    expect(purgeDateText('not a date', NOW)).toBe('13 Jan 2027');
  });

  it('"Account paused" reads 1–20 Dec, across months and years, and never invents a span', () => {
    expect(pauseLine({ startedAt: at(2026, 12, 1), endedAt: at(2026, 12, 20) }, NOW)).toBe('Account paused 1–20 Dec');
    expect(pauseLine({ startedAt: at(2026, 11, 28), endedAt: at(2026, 12, 3) }, NOW)).toBe('Account paused 28 Nov–3 Dec');
    expect(pauseLine({ startedAt: at(2026, 12, 5), endedAt: at(2026, 12, 5) }, NOW)).toBe('Account paused 5 Dec');
    expect(pauseLine({ startedAt: at(2026, 12, 28), endedAt: at(2027, 1, 3) }, NOW)).toBe('Account paused 28 Dec 2026–3 Jan 2027');
    expect(pauseLine({ startedAt: at(2025, 3, 1), endedAt: at(2025, 3, 9) }, NOW)).toBe('Account paused 1–9 Mar 2025');
    expect(pauseLine({ startedAt: 'x', endedAt: at(2026, 12, 1) }, NOW)).toBeNull();
    expect(pauseLine({ startedAt: at(2026, 12, 9), endedAt: at(2026, 12, 1) }, NOW)).toBeNull();
    expect(pauseLines(null, NOW)).toEqual([]);
  });

  it('a file is preparing until the server says ready; failed or expired cannot be used', () => {
    expect(exportPhase(null)).toBe('preparing');
    expect(exportPhase({ status: 'queued' })).toBe('preparing');
    expect(exportPhase({ status: 'building' })).toBe('preparing');
    expect(exportPhase({ status: 'ready' })).toBe('ready');
    expect(exportPhase({ status: 'failed' })).toBe('refused');
    expect(exportPhase({ status: 'expired' })).toBe('refused');
  });

  it('the app fixtures hold no dose entry for the paused days (rules 14 and 15)', () => {
    // The preview pause is 1 to 20 October 2026.
    for (const c of fakeSeed()) {
      for (const h of c.history ?? []) expect((h.scheduledDate ?? "") >= '2026-10-01' && (h.scheduledDate ?? "") <= '2026-10-20', `${c.id} ${h.scheduledDate}`).toBe(false);
    }
  });
});

describe('sign-in reducer: coming back is never silent (D4)', () => {
  it('a deactivated account asks Reactivate; no session until the tap (AT-PR1-18)', () => {
    const s = run([sent, { type: 'INACTIVE', kind: 'reactivate', actionToken: 'tok' }]);
    expect(s.step).toBe('REACTIVATE');
    expect(s.actionToken).toBe('tok');
    expect(run([{ type: 'SIGNED_IN', isNewUser: false, profileComplete: true }], s).step).toBe('DONE');
    expect(run([{ type: 'ACCOUNT_CLOSING', purgeAfter: '2027-01-04T00:00:00.000Z' }], s).step).toBe('CLOSING');
  });

  it('waiting for deletion asks Restore, with the date; "This isn\'t my account" and back', () => {
    let s = run([sent, { type: 'INACTIVE', kind: 'restore', actionToken: 'tok', purgeAfter: '2027-01-04T00:00:00.000Z' }]);
    expect(s.step).toBe('RESTORE');
    expect(s.purgeAfter).toBe('2027-01-04T00:00:00.000Z');
    s = run([{ type: 'NOT_MY_ACCOUNT' }], s);
    expect(s.step).toBe('NOT_MINE');
    expect(s.purgeAfter).toBe('2027-01-04T00:00:00.000Z');
    s = run([{ type: 'BACK' }], s);
    expect(s.step).toBe('RESTORE');
  });

  it('Keep Deletion without a date keeps the one on the prompt; the spent token is dropped', () => {
    const s = run([sent, { type: 'INACTIVE', kind: 'restore', actionToken: 'tok', purgeAfter: '2027-01-04T00:00:00.000Z' }, { type: 'ACCOUNT_CLOSING' }]);
    expect(s.step).toBe('CLOSING');
    expect(s.actionToken).toBeNull();
    expect(s.purgeAfter).toBe('2027-01-04T00:00:00.000Z');
  });

  it('on a new phone the second factor comes first (A03), then the prompt', () => {
    const s = run([sent, { type: 'SECOND_FACTOR', secondFactorToken: 'sf', withoutCode: 'RECORDS_HIDDEN' }, { type: 'CHOOSE_RECOVERY_CODE' }, { type: 'INACTIVE', kind: 'restore', actionToken: 't', purgeAfter: 'x' }]);
    expect(s.step).toBe('RESTORE');
    expect(s.secondFactorToken).toBeNull();
  });

  it('the outcome is ignored anywhere but the code step', () => {
    expect(run([{ type: 'INACTIVE', kind: 'restore', actionToken: 't' }]).step).toBe('S01');
  });
});

describe('lifecycle calls (api.md "Account lifecycle")', () => {
  const ok = (data: unknown) => vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200 })) as unknown as typeof fetch;
  const body = (f: typeof fetch) => JSON.parse(String((vi.mocked(f).mock.calls[0]![1] as RequestInit).body));
  const urlOf = (f: typeof fetch) => String(vi.mocked(f).mock.calls[0]![0]);

  it('deactivate and deletion send an empty body and never a patientProfileId', async () => {
    const f1 = ok({ accountState: 'DEACTIVATED' });
    await phoneAuthClient.deactivate('tok', f1);
    expect(urlOf(f1)).toMatch(/\/account\/deactivate$/);
    expect(body(f1)).toEqual({});
    const f2 = ok({ accountState: 'PENDING_DELETION', purgeAfter: '2027-01-04T00:00:00.000Z' });
    expect((await phoneAuthClient.requestDeletion('tok', f2)).purgeAfter).toBe('2027-01-04T00:00:00.000Z');
    expect(urlOf(f2)).toMatch(/\/account\/deletion$/);
    expect(body(f2)).toEqual({});
  });

  it('the download offer starts a forDeletion export without genetic records', async () => {
    const f = ok({ id: 'e1', status: 'queued', forDeletion: true });
    await phoneAuthClient.startExport('tok', { includeGenetic: false, forDeletion: true }, f);
    expect(urlOf(f)).toMatch(/\/account\/exports$/);
    expect(body(f)).toEqual({ includeGenetic: false, forDeletion: true });
  });

  it('latest export is null on 404; 409 and 429 keep their codes', async () => {
    const f404 = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'NOT_FOUND' } }), { status: 404 })) as unknown as typeof fetch;
    expect(await phoneAuthClient.latestExport('tok', f404)).toBeNull();
    const f409 = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'EXPORT_IN_PROGRESS' } }), { status: 409 })) as unknown as typeof fetch;
    await expect(phoneAuthClient.startExport('tok', { includeGenetic: false }, f409)).rejects.toMatchObject({ code: 'EXPORT_IN_PROGRESS' });
    const f429 = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), { status: 429 })) as unknown as typeof fetch;
    await expect(phoneAuthClient.startExport('tok', { includeGenetic: false }, f429)).rejects.toBeInstanceOf(PhoneAuthError);
  });

  it('action-token routes carry only the token, and 410 and 404 are told apart', async () => {
    const f = ok({ accountState: 'PENDING_DELETION' });
    expect((await phoneAuthClient.keepDeletion('tk', f)).purgeAfter).toBeUndefined();
    expect(urlOf(f)).toMatch(/\/auth\/account\/keep-deletion$/);
    expect(body(f)).toEqual({ actionToken: 'tk' });
    const f410 = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'ACTION_TOKEN_EXPIRED' } }), { status: 410 })) as unknown as typeof fetch;
    await expect(phoneAuthClient.restore('tk', f410)).rejects.toMatchObject({ code: 'ACTION_TOKEN_EXPIRED', status: 410 });
    const f404 = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'NOT_FOUND' } }), { status: 404 })) as unknown as typeof fetch;
    await expect(phoneAuthClient.restore('tk', f404)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('the verify reply accepts the two coming-back outcomes (no session)', async () => {
    const f = ok({ status: 'RESTORE_REQUIRED', needsSecondFactor: false, outcome: 'restore_required', actionToken: 'tk', expiresInSeconds: 600, purgeAfter: '2027-01-04T00:00:00.000Z' });
    const r = await phoneAuthClient.verify('req', '123456', { installId: 'i', name: 'n', platform: 'ios' }, f);
    expect(r).toMatchObject({ status: 'RESTORE_REQUIRED', actionToken: 'tk' });
  });
});

describe('D12: closing the account wipes this phone', () => {
  afterEach(() => vi.restoreAllMocks());

  it('endAccountSession signs out, wipes with reminders, and tells the server nothing', async () => {
    await authService.signInWithPhone({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 900_000, userId: 'u', patientProfileId: 'p', profileComplete: true, onboarding: 'done' });
    const reminders = vi.fn(async () => {});
    registerWipeStep({ name: 't10-reminders', reminders: true, run: reminders });
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as never;
    await authService.endAccountSession();
    expect(authService.getSession()).toBeNull();
    expect(authService.wasAccountInactive()).toBe(true);
    expect(reminders).toHaveBeenCalledTimes(1);
    expect(authService.getRemindersKept()).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    // Nothing comes back from here: a second call without a session does nothing.
    await authService.endAccountSession();
    expect(reminders).toHaveBeenCalledTimes(1);
    await wipeLocalData({ cancelReminders: false });
  });
});
