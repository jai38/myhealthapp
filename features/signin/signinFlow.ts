// Phase 5 sign-in flow, as a pure reducer (screens.md Flow 1 and Flow 3, api.md "Phone sign-in").
//   New user:            S01 → S02 → S03 → (under 18: A04, stop) → S04 → A01 offer → A02 show → done
//   Same phone, known:   S01 → S02 → done (or S03 if the profile isn't finished)
//   New phone:           S01 → S02 → A03 check → A02 enter → done (A02 show if the code was used up)
//                        S02 → A03 records hidden (no recovery code, unused 90+ days)
//   Lost old number:     S02 → RECOVER (R1–R3, P02) → A02 show → A01 offer → done
//   Deactivated:         S02 (or A02 enter, on a new phone) → REACTIVATE → done, or Delete Instead → CLOSING
//   Waiting for deletion: S02 (or A02 enter) → RESTORE → done, or Keep Deletion → CLOSING, or "This isn't my account"
//                        → NOT_MINE (Phase 10 D4: coming back is never silent; no session until Reactivate or Restore)
// S01/S02 v1.2: the number carries its country, and a code has the channel it travelled by.
// No React, no network, no clock reads: the screens dispatch events with the API results.

export type SigninStep =
  | 'S01'
  | 'S02'
  | 'S03'
  | 'S04'
  | 'A04'
  | 'A01_OFFER'
  | 'A02_SHOW'
  | 'A03_CHECK'
  | 'A02_ENTER'
  | 'A03_HIDDEN'
  /** P02: "Recover your account", from S02. */
  | 'RECOVER'
  /** PR-04 §5: after a new-phone sign-in, sign out phones you no longer have. */
  | 'A03_OTHERS'
  /** Phase 10 D4, PR-01 §5.3: "Reactivate your account?" · Reactivate / Delete Instead. */
  | 'REACTIVATE'
  /** Phase 10 D4, PR-01 §5.4: "Restore your account?" · Restore / Keep Deletion. */
  | 'RESTORE'
  /** "This isn't my account": the number is linked to an account being deleted; it is free after the date. */
  | 'NOT_MINE'
  /** After Delete Instead or Keep Deletion: the account is deleted for good on the date. */
  | 'CLOSING'
  /** Phase 12: a turning-18 handover waits for this number: date of birth and the handover code (before S03). */
  | 'CLAIM'
  /** Phase 12: after the claim, "Who keeps access" for each former guardian. */
  | 'KEEP'
  | 'DONE';

import type { Region } from './countries';
import type { OtpChannel } from '../../services/auth/phone-auth-client';

export type WithoutCode = 'RECORDS_HIDDEN' | 'CONTACT_SUPPORT';

export interface SigninState {
  step: SigninStep;
  /** National digits (10 for India), once S01 has sent a code. */
  phone: string | null;
  /** The number's country (+91 India unless the user picked another). */
  region: Region;
  /** How the current code was sent. Each sign-in starts on WhatsApp again. */
  channel: OtpChannel;
  /** The server said SMS may be offered for this number right now (never assumed). */
  smsAvailable: boolean;
  requestId: string | null;
  /** Epoch ms the current code was sent, and the server's resend gap. */
  sentAtMs: number | null;
  resendAfterSeconds: number;
  /** A03 / A02 enter, on a new phone. */
  secondFactorToken: string | null;
  withoutCode: WithoutCode | null;
  /** A new account, or one whose profile was never finished: after S03 the health profile, app lock offer and recovery code follow (T02-22). */
  isNewUser: boolean;
  /** The recovery code was used to sign in, so A02 shows a new one. */
  recoveryCodeUsed: boolean;
  /** P02: the account was moved to this number, so a new code (A02) and the app lock offer (A01) follow. */
  recovered: boolean;
  /** D4: the single-use proof for Reactivate, Restore, Delete Instead or Keep Deletion. Held in memory only. */
  actionToken: string | null;
  /** D4: when the account is deleted for good (ISO), on the Restore prompt and after Delete Instead or Keep Deletion. */
  purgeAfter: string | null;
  /** Where "Not now" on the claim goes (what sign-in would have shown next). */
  claimNext: SigninStep | null;
}

export const INITIAL_SIGNIN: SigninState = {
  step: 'S01',
  phone: null,
  region: 'IN',
  channel: 'WHATSAPP',
  smsAvailable: false,
  requestId: null,
  sentAtMs: null,
  resendAfterSeconds: 30,
  secondFactorToken: null,
  withoutCode: null,
  isNewUser: false,
  recoveryCodeUsed: false,
  recovered: false,
  actionToken: null,
  purgeAfter: null,
  claimNext: null,
};

export type SigninEvent =
  | {
      type: 'CODE_SENT';
      phone: string;
      region?: Region;
      channel?: OtpChannel;
      smsAvailable?: boolean;
      requestId: string;
      sentAtMs: number;
      resendAfterSeconds: number;
    }
  | { type: 'CHANGE_NUMBER' }
  /** The server says whether SMS may be offered for this number (a later poll can change it). */
  | { type: 'SMS_AVAILABILITY'; value: boolean }
  | { type: 'SIGNED_IN'; isNewUser: boolean; profileComplete: boolean; recoveryCodeUsed?: boolean; recovered?: boolean; claimAvailable?: boolean }
  | { type: 'CLAIM_SKIPPED' }
  | { type: 'CLAIMED' }
  | { type: 'KEEP_DONE' }
  | { type: 'OPEN_RECOVER' }
  | { type: 'SECOND_FACTOR'; secondFactorToken: string; withoutCode: WithoutCode }
  | { type: 'SUPPORT_REQUIRED' }
  /** D4: the account is deactivated (reactivate) or waiting for deletion (restore). No session yet. */
  | { type: 'INACTIVE'; kind: 'reactivate' | 'restore'; actionToken: string; purgeAfter?: string }
  | { type: 'NOT_MY_ACCOUNT' }
  /** Delete Instead or Keep Deletion went through; `purgeAfter` is the date (ISO), when the server gave one. */
  | { type: 'ACCOUNT_CLOSING'; purgeAfter?: string }
  | { type: 'CHOOSE_RECOVERY_CODE' }
  | { type: 'NO_RECOVERY_CODE' }
  | { type: 'BACK' }
  | { type: 'UNDER_18' }
  | { type: 'CHECK_DOB' }
  | { type: 'ACCOUNT_SAVED' }
  | { type: 'HEALTH_PROFILE_DONE' }
  | { type: 'APP_LOCK_DECIDED' }
  /** hasOtherPhones: a new-phone sign-in with other phones listed. */
  | { type: 'RECOVERY_CODE_SAVED'; hasOtherPhones?: boolean }
  /** A new account chose Skip for Now on A02: the code stays unsaved and Today reminds them. */
  | { type: 'RECOVERY_CODE_SKIPPED' }
  | { type: 'OTHERS_DONE' }
  | { type: 'RESTART' };

/** Where a signed-in user goes next. */
function afterSignIn(state: SigninState, e: Extract<SigninEvent, { type: 'SIGNED_IN' }>): SigninState {
  const base = { ...state, secondFactorToken: null, isNewUser: e.isNewUser || !e.profileComplete, recoveryCodeUsed: Boolean(e.recoveryCodeUsed), recovered: Boolean(e.recovered), claimNext: null };
  const next: SigninStep = !e.profileComplete ? 'S03' : e.recoveryCodeUsed ? 'A02_SHOW' : 'DONE';
  // A handover waits for this number: the claim comes first. It also works for a finished account with no health
  // records (R3-03); the server refuses one that has them.
  if (e.claimAvailable) return { ...base, step: 'CLAIM', claimNext: next };
  return { ...base, step: next };
}

export function signinReducer(state: SigninState, e: SigninEvent): SigninState {
  switch (e.type) {
    case 'CODE_SENT':
      return {
        ...state,
        step: 'S02',
        phone: e.phone,
        region: e.region ?? state.region,
        channel: e.channel ?? 'WHATSAPP',
        smsAvailable: e.smsAvailable ?? false,
        requestId: e.requestId,
        sentAtMs: e.sentAtMs,
        resendAfterSeconds: e.resendAfterSeconds,
      };
    case 'SMS_AVAILABILITY':
      return { ...state, smsAvailable: e.value };
    case 'CHANGE_NUMBER':
      return { ...INITIAL_SIGNIN, phone: state.phone, region: state.region };
    case 'SIGNED_IN':
      return state.step === 'S02' || state.step === 'A02_ENTER' || state.step === 'RECOVER' || state.step === 'REACTIVATE' || state.step === 'RESTORE'
        ? afterSignIn({ ...state, actionToken: null, purgeAfter: null }, e)
        : state;
    case 'CLAIM_SKIPPED':
      return state.step === 'CLAIM' ? { ...state, step: state.claimNext ?? 'S03', claimNext: null } : state;
    case 'CLAIMED':
      return state.step === 'CLAIM' ? { ...state, step: 'KEEP', claimNext: null, isNewUser: false } : state;
    case 'KEEP_DONE':
      // Like a new account: the app lock offer, then the recovery code (a handed-over profile has neither yet).
      // A recovery move's new code is shown once and has not been seen yet: it comes first.
      return state.step === 'KEEP' ? { ...state, step: state.recovered ? 'A02_SHOW' : 'A01_OFFER', isNewUser: true } : state;
    case 'OPEN_RECOVER':
      return state.step === 'S02' ? { ...state, step: 'RECOVER' } : state;
    case 'SECOND_FACTOR':
      return state.step === 'S02'
        ? { ...state, step: 'A03_CHECK', secondFactorToken: e.secondFactorToken, withoutCode: e.withoutCode }
        : state;
    case 'SUPPORT_REQUIRED':
      // No session: the records stay hidden until support confirms it's them (P2).
      return state.step === 'S02' ? { ...state, step: 'A03_HIDDEN' } : state;
    case 'INACTIVE':
      // Straight after the code (S02), or after the recovery code on a new phone (A02 enter): A03 came first.
      if (state.step !== 'S02' && state.step !== 'A02_ENTER') return state;
      return {
        ...state,
        step: e.kind === 'restore' ? 'RESTORE' : 'REACTIVATE',
        actionToken: e.actionToken,
        purgeAfter: e.purgeAfter ?? null,
        secondFactorToken: null,
      };
    case 'NOT_MY_ACCOUNT':
      return state.step === 'RESTORE' ? { ...state, step: 'NOT_MINE' } : state;
    case 'ACCOUNT_CLOSING':
      if (state.step !== 'REACTIVATE' && state.step !== 'RESTORE') return state;
      // The token is spent. Keep Deletion may leave the date out (it is unchanged): the prompt's date stays.
      return { ...state, step: 'CLOSING', actionToken: null, purgeAfter: e.purgeAfter ?? state.purgeAfter };
    case 'CHOOSE_RECOVERY_CODE':
      return state.step === 'A03_CHECK' ? { ...state, step: 'A02_ENTER' } : state;
    case 'NO_RECOVERY_CODE':
      // "I don't have my code": where the server said it leads.
      if (state.step !== 'A02_ENTER' && state.step !== 'A03_CHECK') return state;
      return state.withoutCode === 'RECORDS_HIDDEN' ? { ...state, step: 'A03_HIDDEN' } : state;
    case 'BACK':
      if (state.step === 'S02') return { ...INITIAL_SIGNIN, phone: state.phone, region: state.region };
      if (state.step === 'RECOVER') return { ...state, step: 'S02' };
      if (state.step === 'NOT_MINE') return { ...state, step: 'RESTORE' };
      // Leaving a coming-back prompt changes nothing on the account; the unused token just expires.
      if (state.step === 'REACTIVATE' || state.step === 'RESTORE') return { ...INITIAL_SIGNIN, phone: state.phone, region: state.region };
      if (state.step === 'A02_ENTER') return { ...state, step: 'A03_CHECK' };
      if (state.step === 'A03_CHECK' || state.step === 'A03_HIDDEN') return { ...INITIAL_SIGNIN, phone: state.phone, region: state.region };
      if (state.step === 'A04') return { ...state, step: 'S03' };
      return state;
    case 'UNDER_18':
      // A04: nothing entered on S03 is stored (screens.md; api.md 422 stores nothing).
      return state.step === 'S03' ? { ...state, step: 'A04' } : state;
    case 'CHECK_DOB':
      return state.step === 'A04' ? { ...state, step: 'S03' } : state;
    case 'ACCOUNT_SAVED':
      if (state.step !== 'S03') return state;
      if (state.isNewUser) return { ...state, step: 'S04' };
      return state.recoveryCodeUsed ? { ...state, step: 'A02_SHOW' } : { ...state, step: 'DONE' };
    case 'HEALTH_PROFILE_DONE':
      // Continue or Skip on S04: the app lock offer follows, as for any new account.
      return state.step === 'S04' ? { ...state, step: 'A01_OFFER' } : state;
    case 'APP_LOCK_DECIDED':
      // A recovered account already has its new code by now: the app opens after the lock offer.
      return state.step === 'A01_OFFER' ? { ...state, step: state.recovered ? 'DONE' : 'A02_SHOW' } : state;
    case 'RECOVERY_CODE_SAVED':
      if (state.step !== 'A02_SHOW') return state;
      if (state.recovered) return { ...state, step: 'A01_OFFER' };
      return { ...state, step: state.recoveryCodeUsed && e.hasOtherPhones ? 'A03_OTHERS' : 'DONE' };
    case 'RECOVERY_CODE_SKIPPED':
      // Only a first code is skippable. A replacement (recovery, new phone) must be saved: the old one no longer works.
      return state.step === 'A02_SHOW' && !state.recoveryCodeUsed && !state.recovered ? { ...state, step: 'DONE' } : state;
    case 'OTHERS_DONE':
      return state.step === 'A03_OTHERS' ? { ...state, step: 'DONE' } : state;
    case 'RESTART':
      return INITIAL_SIGNIN;
  }
}
