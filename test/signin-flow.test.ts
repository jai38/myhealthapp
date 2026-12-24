// Phase 5 sign-in flow (screens.md Flow 1 and Flow 3).
import { describe, it, expect } from 'vitest';
import { INITIAL_SIGNIN, signinReducer, type SigninEvent, type SigninState } from '../features/signin/signinFlow';

const run = (events: SigninEvent[], from: SigninState = INITIAL_SIGNIN) => events.reduce(signinReducer, from);
const sent: SigninEvent = { type: 'CODE_SENT', phone: '9876543210', requestId: 'r1', sentAtMs: 0, resendAfterSeconds: 30 };

describe('sign-in flow', () => {
  it('new user: S01 → S02 → S03 → S04 → A01 offer → A02 show → done', () => {
    let s = run([sent]);
    expect(s.step).toBe('S02');
    s = run([{ type: 'SIGNED_IN', isNewUser: true, profileComplete: false }], s);
    expect(s.step).toBe('S03');
    s = run([{ type: 'ACCOUNT_SAVED' }], s);
    expect(s.step).toBe('S04');
    s = run([{ type: 'HEALTH_PROFILE_DONE' }], s);
    expect(s.step).toBe('A01_OFFER');
    s = run([{ type: 'APP_LOCK_DECIDED' }], s);
    expect(s.step).toBe('A02_SHOW');
    expect(run([{ type: 'RECOVERY_CODE_SAVED' }], s).step).toBe('DONE');
  });

  it('a new account goes S03 → S04 → A01, and so does one that never finished S03 (T02-22)', () => {
    const s = run([sent, { type: 'SIGNED_IN', isNewUser: true, profileComplete: false }, { type: 'ACCOUNT_SAVED' }]);
    expect(s.step).toBe('S04');
    expect(run([{ type: 'APP_LOCK_DECIDED' }], s).step).toBe('S04');
    expect(run([{ type: 'HEALTH_PROFILE_DONE' }], s).step).toBe('A01_OFFER');
    const back = run([sent, { type: 'SIGNED_IN', isNewUser: false, profileComplete: false }, { type: 'ACCOUNT_SAVED' }]);
    expect(back.step).toBe('S04');
  });

  it('under 18 on S03 goes to A04 and stops; Check Date of Birth returns to S03', () => {
    const s = run([sent, { type: 'SIGNED_IN', isNewUser: true, profileComplete: false }, { type: 'UNDER_18' }]);
    expect(s.step).toBe('A04');
    // Nothing else moves the flow on from A04.
    expect(run([{ type: 'ACCOUNT_SAVED' }, { type: 'APP_LOCK_DECIDED' }], s).step).toBe('A04');
    expect(run([{ type: 'CHECK_DOB' }], s).step).toBe('S03');
  });

  it('a returning user on the same phone goes straight in', () => {
    expect(run([sent, { type: 'SIGNED_IN', isNewUser: false, profileComplete: true }]).step).toBe('DONE');
  });

  it('a returning user who never finished S03 finishes it, then the remaining steps follow (T02-22)', () => {
    const s = run([sent, { type: 'SIGNED_IN', isNewUser: false, profileComplete: false }, { type: 'ACCOUNT_SAVED' }]);
    expect(s.step).toBe('S04');
  });

  it('new phone with a recovery code: A03 check → A02 enter → a used-up code means a new one (A02 show)', () => {
    let s = run([sent, { type: 'SECOND_FACTOR', secondFactorToken: 'sf', withoutCode: 'RECORDS_HIDDEN' }]);
    expect(s).toMatchObject({ step: 'A03_CHECK', secondFactorToken: 'sf' });
    s = run([{ type: 'CHOOSE_RECOVERY_CODE' }], s);
    expect(s.step).toBe('A02_ENTER');
    s = run([{ type: 'SIGNED_IN', isNewUser: false, profileComplete: true, recoveryCodeUsed: true }], s);
    expect(s).toMatchObject({ step: 'A02_SHOW', secondFactorToken: null });
  });

  it('"I don\'t have my code" leads where the server said', () => {
    const hidden = run([sent, { type: 'SECOND_FACTOR', secondFactorToken: 'sf', withoutCode: 'RECORDS_HIDDEN' }, { type: 'CHOOSE_RECOVERY_CODE' }, { type: 'NO_RECOVERY_CODE' }]);
    expect(hidden.step).toBe('A03_HIDDEN');
    const support = run([sent, { type: 'SECOND_FACTOR', secondFactorToken: 'sf', withoutCode: 'CONTACT_SUPPORT' }, { type: 'CHOOSE_RECOVERY_CODE' }, { type: 'NO_RECOVERY_CODE' }]);
    // Stays on A02 enter; the screen opens the support contact.
    expect(support.step).toBe('A02_ENTER');
  });

  it('SUPPORT_REQUIRED shows A03 records hidden, with no session', () => {
    expect(run([sent, { type: 'SUPPORT_REQUIRED' }]).step).toBe('A03_HIDDEN');
  });

  it('back and change number return to S01 with the number kept', () => {
    expect(run([sent, { type: 'CHANGE_NUMBER' }])).toMatchObject({ step: 'S01', phone: '9876543210', requestId: null });
    expect(run([sent, { type: 'BACK' }])).toMatchObject({ step: 'S01', phone: '9876543210' });
  });

  it('ignores events that do not belong to the current step', () => {
    expect(run([{ type: 'SIGNED_IN', isNewUser: true, profileComplete: true }]).step).toBe('S01');
    expect(run([{ type: 'SECOND_FACTOR', secondFactorToken: 'x', withoutCode: 'RECORDS_HIDDEN' }]).step).toBe('S01');
    expect(run([{ type: 'RECOVERY_CODE_SAVED' }]).step).toBe('S01');
  });
});

describe('A02 skip (owner, 21 Dec 2026)', () => {
  const atA02 = run([sent, { type: 'SIGNED_IN', isNewUser: true, profileComplete: false }, { type: 'ACCOUNT_SAVED' }, { type: 'HEALTH_PROFILE_DONE' }, { type: 'APP_LOCK_DECIDED' }]);
  it('a new account may skip its first code and goes on to the app', () => {
    expect(atA02.step).toBe('A02_SHOW');
    expect(run([{ type: 'RECOVERY_CODE_SKIPPED' }], atA02).step).toBe('DONE');
  });
  it('a replacement code (the old one was used, or the account was recovered) cannot be skipped', () => {
    expect(run([{ type: 'RECOVERY_CODE_SKIPPED' }], { ...atA02, recoveryCodeUsed: true }).step).toBe('A02_SHOW');
    expect(run([{ type: 'RECOVERY_CODE_SKIPPED' }], { ...atA02, recovered: true }).step).toBe('A02_SHOW');
  });
});

describe('S01/S02 v1.2 flow state', () => {
  it('keeps the country and channel of the code, and WhatsApp starts every sign-in', () => {
    let s = run([{ ...sent, region: 'GB', phone: '7911123456', channel: 'SMS', smsAvailable: true }]);
    expect(s).toMatchObject({ step: 'S02', region: 'GB', channel: 'SMS', smsAvailable: true });
    s = run([{ type: 'CHANGE_NUMBER' }], s);
    expect(s).toMatchObject({ step: 'S01', region: 'GB', channel: 'WHATSAPP', smsAvailable: false });
    expect(run([sent]).channel).toBe('WHATSAPP');
    expect(run([sent]).smsAvailable).toBe(false);
  });
  it('a later poll can switch SMS availability', () => {
    expect(run([sent, { type: 'SMS_AVAILABILITY', value: true }]).smsAvailable).toBe(true);
  });

  it('P02: S02 → RECOVER → signed in on the new number → A02 → A01 offer → done; back returns to S02', () => {
    const at = run([sent]);
    expect(run([{ type: 'OPEN_RECOVER' }], at).step).toBe('RECOVER');
    // The link is only on S02.
    expect(run([{ type: 'OPEN_RECOVER' }]).step).toBe('S01');
    expect(run([{ type: 'OPEN_RECOVER' }, { type: 'BACK' }], at).step).toBe('S02');
    let s = run([{ type: 'OPEN_RECOVER' }, { type: 'SIGNED_IN', isNewUser: false, profileComplete: true, recoveryCodeUsed: true, recovered: true }], at);
    expect(s.step).toBe('A02_SHOW');
    expect(s.recovered).toBe(true);
    // Not DONE: the lock offer follows the new code, then the app opens.
    s = run([{ type: 'RECOVERY_CODE_SAVED', hasOtherPhones: true }], s);
    expect(s.step).toBe('A01_OFFER');
    expect(run([{ type: 'APP_LOCK_DECIDED' }], s).step).toBe('DONE');
  });

  it('PR-04 §5: a new-phone sign-in with other phones shows "Sign out phones you don’t have?" after A02; without, it is skipped', () => {
    const afterCode = run([sent, { type: 'SECOND_FACTOR', secondFactorToken: 'sf', withoutCode: 'RECORDS_HIDDEN' }, { type: 'CHOOSE_RECOVERY_CODE' }, { type: 'SIGNED_IN', isNewUser: false, profileComplete: true, recoveryCodeUsed: true }]);
    expect(afterCode.step).toBe('A02_SHOW');
    const s = run([{ type: 'RECOVERY_CODE_SAVED', hasOtherPhones: true }], afterCode);
    expect(s.step).toBe('A03_OTHERS');
    expect(run([{ type: 'OTHERS_DONE' }], s).step).toBe('DONE');
    expect(run([{ type: 'RECOVERY_CODE_SAVED', hasOtherPhones: false }], afterCode).step).toBe('DONE');
    // A new account has no phones to sign out.
    const fresh = run([sent, { type: 'SIGNED_IN', isNewUser: true, profileComplete: false }, { type: 'ACCOUNT_SAVED' }, { type: 'HEALTH_PROFILE_DONE' }, { type: 'APP_LOCK_DECIDED' }]);
    expect(run([{ type: 'RECOVERY_CODE_SAVED', hasOtherPhones: true }], fresh).step).toBe('DONE');
  });
});
