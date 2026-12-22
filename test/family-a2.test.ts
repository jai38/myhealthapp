// Phase 12 A2: the family rules without a screen: error and claim words, dates, the bell (owner-only items, names,
// places), the claim's new session, the sign-in steps for a handover, and the contract's request shapes. Synthetic only.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../services/api/client';
import { createFamilyApi } from '../services/family/family-client';
import { AccessEntrySchema, HandoverStartedSchema, HandoverStatusSchema } from '../services/family/family-types';
import {
  FAMILY_NOTICE_VERSION,
  OWNER_ONLY_TYPES,
  ageOn,
  claimOutcome,
  claimOutcomeText,
  cleanHandoverCode,
  codeProblem,
  codeProblemText,
  familyErrorText,
  familyRowText,
  familyTarget,
  isChildDob,
  phoneForServer,
  showHandoverCode,
  visibleOnProfile,
  whenWord,
} from '../features/family/familyModel';
import { claimedSession, expiresAtMs } from '../features/family/claimSession';
import { INITIAL_SIGNIN, signinReducer, type SigninState } from '../features/signin/signinFlow';
import { openTarget, rowOf, toneFor } from '../features/notificationCentre/centreModel';
import { NotificationItemSchema, type NotificationItem } from '../services/notifications/notifications-types';
import { t } from '../design/strings';

const item = (over: Partial<NotificationItem> & { type: string }): NotificationItem =>
  NotificationItemSchema.parse({ id: 'n1', group: 'attention', title: 'Server text', detail: null, createdAt: '2026-12-20T09:00:00.000Z', read: false, readAt: null, done: false, doneAt: null, doneLabel: null, opens: 'profile', ...over });

describe('errors and codes', () => {
  it('says each family error in plain words', () => {
    expect(familyErrorText(new ApiError(409, 'MANAGED_PROFILE_LIMIT', 'x'))).toBe(t('fam.limitError'));
    expect(familyErrorText(new ApiError(409, 'SOLE_GUARDIAN', 'x'))).toBe(t('fam.link.soleGuardian'));
    expect(familyErrorText(new ApiError(409, 'HANDOVER_PENDING', 'x'))).toBe(t('fam.ho.pending409'));
    expect(familyErrorText(new Error('boom'))).toBe(t('fam.genericError'));
  });
  it('reads wrong, expired and locked codes', () => {
    expect(codeProblem(new ApiError(400, 'WRONG_CODE', 'x', { attemptsLeft: 1 }))).toEqual({ kind: 'wrong', attemptsLeft: 1 });
    expect(codeProblemText({ kind: 'wrong', attemptsLeft: 1 }, '')).toBe(t('fam.code.wrong1'));
    expect(codeProblemText({ kind: 'wrong', attemptsLeft: 2 }, '')).toBe('That code is not right. 2 tries left.');
    expect(codeProblem(new ApiError(410, 'CODE_EXPIRED', 'x')).kind).toBe('expired');
    expect(codeProblem(new ApiError(429, 'LOCKED', 'x')).kind).toBe('locked');
    expect(codeProblem(new ApiError(500, 'X', 'x')).kind).toBe('other');
  });
});

describe('the claim', () => {
  it('handles cooling-off, wrong details (3 tries), cancelled, exists, none and a missing code', () => {
    expect(claimOutcome(new ApiError(409, 'HANDOVER_COOLING_OFF', 'x', { availableAt: '2026-12-21T15:00:00.000Z' }))).toEqual({ kind: 'cooling', availableAt: '2026-12-21T15:00:00.000Z' });
    expect(claimOutcomeText({ kind: 'cooling', availableAt: '2026-12-21T09:30:00.000Z' })).toMatch(/^You can take over from 21 Dec, \d{1,2}:\d{2} (AM|PM)\./);
    expect(claimOutcomeText(claimOutcome(new ApiError(400, 'WRONG_DATE_OF_BIRTH', 'x', { attemptsLeft: 2 })))).toBe('Those details do not match. 2 tries left.');
    expect(claimOutcomeText(claimOutcome(new ApiError(400, 'WRONG_DATE_OF_BIRTH', 'x', { attemptsLeft: 1 })))).toBe('Those details do not match. 1 try left.');
    expect(claimOutcome(new ApiError(409, 'CLAIM_CANCELLED', 'x')).kind).toBe('cancelled');
    expect(claimOutcome(new ApiError(409, 'CLAIM_ACCOUNT_EXISTS', 'x')).kind).toBe('exists');
    expect(claimOutcome(new ApiError(404, 'NOT_FOUND', 'x')).kind).toBe('none');
    expect(claimOutcome(new ApiError(400, 'HANDOVER_CODE_REQUIRED', 'x')).kind).toBe('missing');
  });
  it('never says which half was wrong', () => {
    const text = claimOutcomeText({ kind: 'wrong', attemptsLeft: 2 }).toLowerCase();
    expect(text).not.toContain('code is');
    expect(text).not.toContain('birth');
  });
  it('cleans a spoken code: any case, dashes and spaces out', () => {
    expect(cleanHandoverCode('k7m3-qx9r')).toBe('K7M3QX9R');
    expect(cleanHandoverCode(' K7M3 QX9R extra')).toBe('K7M3QX9R');
    expect(showHandoverCode('K7M3QX9R')).toBe('K7M3-QX9R');
  });
  it('sends the code with the date, and nothing else', async () => {
    const calls: unknown[] = [];
    const api = createFamilyApi({ get: async () => ({}), post: async (path: string, body?: unknown) => { calls.push([path, body]); return { data: { profileId: 'p', name: 'Riya Test', accessToken: 'a', refreshToken: 'r', expiresAt: 1, deviceId: 'd' } }; }, put: async () => ({}), patch: async () => ({}), delete: async () => ({}) } as never);
    await api.claim('2008-12-01', 'K7M3QX9R');
    expect(calls).toEqual([['/auth/claim', { dateOfBirth: '2008-12-01', handoverCode: 'K7M3QX9R' }]]);
  });
  it('builds the new session from the claim: same account, new tokens, the handed-over profile', () => {
    const s = claimedSession({ userId: 'usr_1', phone: '+919876543210' }, { profileId: 'profile-riya-0001', name: 'Riya Test', accessToken: 'new-a', refreshToken: 'new-r', expiresAt: '2026-12-20T10:15:00.000Z', deviceId: 'd' });
    expect(s).toMatchObject({ accessToken: 'new-a', refreshToken: 'new-r', userId: 'usr_1', patientProfileId: 'profile-riya-0001', fullName: 'Riya Test', profileComplete: true, onboarding: 'pending' });
    expect(s.expiresAt).toBe(Date.parse('2026-12-20T10:15:00.000Z'));
    expect(expiresAtMs(5)).toBe(5);
  });
});

describe('sign-in with a handover waiting', () => {
  const at = (step: SigninState['step']): SigninState => ({ ...INITIAL_SIGNIN, step, phone: '9876543210' });
  it('shows the claim before the account is filled in, and "Not now" goes where sign-in was going', () => {
    const s = signinReducer(at('S02'), { type: 'SIGNED_IN', isNewUser: true, profileComplete: false, claimAvailable: true });
    expect(s.step).toBe('CLAIM');
    expect(signinReducer(s, { type: 'CLAIM_SKIPPED' }).step).toBe('S03');
  });
  it('after the claim comes Who keeps access, then the usual app lock offer', () => {
    const claim = signinReducer(at('S02'), { type: 'SIGNED_IN', isNewUser: true, profileComplete: false, claimAvailable: true });
    const keep = signinReducer(claim, { type: 'CLAIMED' });
    expect(keep.step).toBe('KEEP');
    expect(signinReducer(keep, { type: 'KEEP_DONE' }).step).toBe('A01_OFFER');
  });
  it('a sign-in with no handover is unchanged', () => {
    expect(signinReducer(at('S02'), { type: 'SIGNED_IN', isNewUser: true, profileComplete: false }).step).toBe('S03');
    expect(signinReducer(at('S02'), { type: 'SIGNED_IN', isNewUser: false, profileComplete: true }).step).toBe('DONE');
  });
  it('offers the claim to an account that has finished sign-up too; "Not now" opens the app', () => {
    const s = signinReducer(at('S02'), { type: 'SIGNED_IN', isNewUser: false, profileComplete: true, claimAvailable: true });
    expect(s.step).toBe('CLAIM');
    expect(signinReducer(s, { type: 'CLAIM_SKIPPED' }).step).toBe('DONE');
    expect(signinReducer(signinReducer(s, { type: 'CLAIMED' }), { type: 'KEEP_DONE' }).step).toBe('A01_OFFER');
  });
  it('a recovery move’s new code is still shown after the claim', () => {
    const s = signinReducer(at('RECOVER'), { type: 'SIGNED_IN', isNewUser: false, profileComplete: true, recoveryCodeUsed: true, recovered: true, claimAvailable: true });
    const after = signinReducer(signinReducer(s, { type: 'CLAIMED' }), { type: 'KEEP_DONE' });
    expect(after.step).toBe('A02_SHOW');
  });
});

describe('dates', () => {
  const today = { year: 2026, month: 12, day: 20 };
  it('a child is under 18 on a real date that is not in the future', () => {
    expect(isChildDob({ year: 2015, month: 5, day: 5 }, today)).toBe(true);
    expect(isChildDob({ year: 2008, month: 12, day: 20 }, today)).toBe(false);
    expect(isChildDob({ year: 2008, month: 12, day: 21 }, today)).toBe(true);
    expect(isChildDob({ year: 2027, month: 1, day: 1 }, today)).toBe(false);
    expect(isChildDob({ year: 2015, month: 2, day: 30 }, today)).toBe(false);
    expect(isChildDob(null, today)).toBe(false);
    expect(ageOn({ year: 2008, month: 12, day: 21 }, today)).toBe(17);
  });
  it('words for a time and a bad date', () => {
    expect(whenWord('nonsense')).toBe('');
    expect(whenWord(null)).toBe('');
  });
  it('a number is sent as +91 or as typed with its country', () => {
    expect(phoneForServer('98765 43210')).toBe('+919876543210');
    expect(phoneForServer('+447911123456')).toBe('+447911123456');
    expect(phoneForServer('123')).toBeNull();
  });
});

describe('the contract’s replies', () => {
  it('a pending second-guardian invite has no name', () => {
    const e = AccessEntrySchema.parse({ grantId: null, requestId: 'r1', role: 'GUARDIAN', name: null, phoneMasked: '+91 ••••• ••210', status: 'PENDING', canRemove: true });
    expect(e.name).toBeNull();
    expect(e.phoneMasked).toBe('+91 ••••• ••210');
    expect(e.canChange).toBe(false);
  });
  it('the handover reply carries the code once; the status never does', () => {
    expect(HandoverStartedSchema.parse({ requestId: 'r', status: 'PENDING', message: 'm', shareText: 's', handoverCode: 'K7M3QX9R', expiresAt: 'x', claimableAfter: null }).handoverCode).toBe('K7M3QX9R');
    const pending = HandoverStatusSchema.parse({ status: 'PENDING', requestId: 'r', phoneMasked: 'm', startedByYou: true, startedByName: null, startedAt: 'a', expiresAt: 'b', claimableAfter: null, canCancel: true, canObject: false });
    expect(JSON.stringify(pending)).not.toContain('handoverCode');
  });
  it('sends a version with every consent', () => {
    expect(FAMILY_NOTICE_VERSION).toMatch(/\S/);
  });
});

describe('the bell', () => {
  it('leaves owner-only items out on a managed profile, and keeps them on your own', () => {
    const items = [item({ type: 'new_phone' }), item({ type: 'family_request' }), item({ type: 'record_ready' }), item({ type: 'family_not_confirmed' }), item({ type: 'download_ready' })];
    expect(visibleOnProfile(items, true).map((i) => i.type)).toEqual(['record_ready', 'family_not_confirmed']);
    expect(visibleOnProfile(items, false)).toHaveLength(5);
    for (const type of ['new_phone', 'recovery_code_used', 'phone_changed', 'account_restored', 'download_ready', 'family_request', 'family_access_removed']) expect(OWNER_ONLY_TYPES).toContain(type);
  });
  it('each family item names the person', () => {
    const row = (type: string, params: Record<string, unknown>) => rowOf(item({ type, params }), { nowMs: Date.parse('2026-12-20T10:00:00Z'), zone: 'Asia/Kolkata', courseNames: new Map() });
    expect(row('family_request', { name: 'Asha Test' }).title).toBe('Asha Test wants to manage your profile');
    expect(row('family_access_removed', { name: 'Mom Test' }).title).toBe('Your access to Mom Test’s profile was removed');
    expect(row('family_turns_18', { name: 'Riya Test' }).title).toBe('Riya Test turns 18');
    expect(row('family_claimed', { name: 'Riya Test', outcome: 'started', byName: 'Ravi Test', byYou: false }).title).toBe('Ravi Test started handing over Riya Test’s profile');
    expect(row('family_claimed', { name: 'Riya Test', outcome: 'started', byYou: true }).title).toBe('You started handing over Riya Test’s profile');
    expect(row('family_claimed', { name: 'Riya Test', outcome: 'withdrawn' }).title).toBe('The handover of Riya Test’s profile was cancelled');
    expect(row('family_claimed', { name: 'Riya Test', outcome: 'objected', byName: 'Ravi Test' }).title).toBe('Ravi Test objected to handing over Riya Test’s profile');
    expect(row('family_claimed', { name: 'Riya Test', outcome: 'claimed' }).title).toBe('Riya Test’s profile was claimed');
  });
  it('rule 15: a dose nobody confirmed is "not confirmed yet", never "missed"', () => {
    const text = familyRowText(item({ type: 'family_not_confirmed', params: { name: 'Mom Test' } }))!.title;
    expect(text).toBe('Mom Test’s dose isn’t confirmed yet');
    expect(text.toLowerCase()).not.toContain('missed');
  });
  it('PF-07: uses the label the person chose and the dose time when the server sends one', () => {
    const labels = new Map([['p1', 'Mom']]);
    expect(familyRowText(item({ type: 'family_not_confirmed', params: { name: 'Mom Test', profileId: 'p1', doseTime: '8:00 AM' } }), labels)!.title).toBe('Mom’s 8:00 AM dose isn’t confirmed yet');
    expect(familyRowText(item({ type: 'family_not_confirmed', params: { name: 'Mom Test', profileId: 'p1' } }), labels)!.title).toBe('Mom’s dose isn’t confirmed yet');
    expect(familyRowText(item({ type: 'family_turns_18', params: { name: 'Riya Test' } }))!.detail).toBe('At 18, Riya Test controls their own health record and your access ends.');
  });
  it('keeps the server’s text when it names nobody', () => {
    expect(rowOf(item({ type: 'family_request', title: 'Asha wants to manage your profile' }), { nowMs: 0, zone: 'UTC', courseNames: new Map() }).title).toBe('Asha wants to manage your profile');
  });
  it('opens the right place, and switches only to a profile you manage', () => {
    expect(openTarget(item({ type: 'family_request', opens: 'family_request' }))).toMatchObject({ kind: 'family' });
    expect(familyTarget({ type: 'family_request', opens: 'family_request', params: null }, [])).toEqual({ kind: 'request' });
    expect(familyTarget({ type: 'family_access_removed', opens: 'family_access', params: null }, [])).toEqual({ kind: 'manage' });
    expect(familyTarget({ type: 'family_claimed', opens: 'family_access', params: null }, [])).toEqual({ kind: 'who' });
    expect(familyTarget({ type: 'family_turns_18', opens: 'family_handover', params: { profileId: 'p1' } }, ['p1'])).toEqual({ kind: 'handover', profileId: 'p1' });
    expect(familyTarget({ type: 'family_turns_18', opens: 'family_handover', params: { profileId: 'someone-else' } }, ['p1'])).toEqual({ kind: 'handover', profileId: null });
    expect(familyTarget({ type: 'family_not_confirmed', opens: 'today', params: { profileId: 'p1' } }, ['p1'])).toEqual({ kind: 'today', switchTo: 'p1' });
    expect(familyTarget({ type: 'family_not_confirmed', opens: 'today', params: { profileId: 'p2' } }, ['p1'])).toEqual({ kind: 'today', switchTo: null });
  });
  it('colours a request amber and keeps unknown opens null for other types', () => {
    expect(toneFor('family_request')).toBe('amber');
    expect(openTarget(item({ type: 'record_ready', opens: 'mystery' }))).toBeNull();
  });
});

describe('turning 18: the former guardian’s bell', () => {
  const ended = { type: 'family_claimed', title: 'server title', detail: 'server detail', opens: 'family_access', params: { outcome: 'ended_at_18', name: 'Riya Test' } };
  it('says the young adult controls the record and how to help again, and opens Family & profiles', () => {
    expect(familyRowText(ended as never)).toEqual({ title: 'Riya Test turned 18, so your access has ended', detail: 'Riya Test now controls their health record. If they want your help again, send them a request and they can allow it.' });
    expect(familyTarget(ended as never, [])).toEqual({ kind: 'manage' });
  });
});
