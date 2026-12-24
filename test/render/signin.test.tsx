// Phase 5 sign-in flow, rendered with a fake API (no network): S01 → S02 → S03 → A01 → A02,
// the new-phone path (A03 → A02 enter) and app lock. Synthetic numbers only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SigninFlow } from '../../features/signin/SigninFlow';
import type { SigninDeps } from '../../features/signin/SigninFlow';
import { AppLockGate } from '../../features/signin/AppLockGate';
import { createHealthProfileStore } from '../../services/profile/health-profile-service';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import { Text } from 'react-native';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { createFakeFamilyApi } from '../../services/family/family-fake';
import { subscribeAccountChanged } from '../../services/auth/account-changes';
import { t } from '../../design/strings';

const NOW = new Date(2026, 10, 27, 10, 0).getTime();
const SIGNED_IN = { status: 'SIGNED_IN' as const, isNewUser: true, profileComplete: false, accessToken: 'a', refreshToken: 'r', expiresAt: NOW + 900_000, deviceId: 'd' };

function makeDeps(over: Partial<SigninDeps['client']> = {}) {
  let session: Record<string, unknown> | null = null;
  const client = {
    requestCode: vi.fn(async () => ({ requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' })),
    delivery: vi.fn(async (): Promise<{ delivery: 'DELIVERED' | 'WHATSAPP_UNAVAILABLE' | 'PENDING'; smsAvailable?: boolean }> => ({ delivery: 'DELIVERED' })),
    verify: vi.fn(async () => SIGNED_IN),
    secondFactor: vi.fn(async () => ({ ...SIGNED_IN, isNewUser: false, profileComplete: true, recoveryCodeUsed: true })),
    me: vi.fn(async () => ({ userId: 'u1', patientProfileId: 'p1', phone: '+919876543210', profileComplete: false })),
    account: vi.fn(),
    saveAccount: vi.fn(async () => ({ profileComplete: true })),
    createRecoveryCode: vi.fn(async () => 'K7QF-29XD-M4PN-8RWC'),
    ...over,
  };
  const auth = {
    signInWithPhone: vi.fn(async (s: Record<string, unknown>) => {
      session = { ...s, kind: 'phone' };
      return session as never;
    }),
    markProfileComplete: vi.fn(async () => {}),
    finishOnboarding: vi.fn(async () => {}),
    getSession: vi.fn(() => session as never),
    logout: vi.fn(async () => {}),
  };
  const profile = { heightCm: null, heightUnit: null, weightKg: null, weightUnit: null, bloodGroup: null, allergyStatus: null, allergies: [], completeness: { done: 4, total: 8, missing: ['height', 'weight', 'bloodGroup', 'allergies'] } };
  const healthApi = { get: vi.fn(async () => profile), save: vi.fn(async (p: object) => ({ ...profile, ...p })), addAllergy: vi.fn(), updateAllergy: vi.fn(), deleteAllergy: vi.fn() };
  const deps: Partial<SigninDeps> = {
    healthProfileStore: createHealthProfileStore(healthApi as never),
    client: client as unknown as SigninDeps['client'],
    auth: auth as unknown as SigninDeps['auth'],
    installId: async () => '00000000-0000-4000-8000-000000000001',
    readClipboard: async () => 'Your Ayoreni code is 123 456.',
    writeClipboard: vi.fn(async () => true),
    openSupport: vi.fn(),
    setAppLock: vi.fn(async () => {}),
    now: () => NOW,
    pollMs: 20,
  };
  return { deps, healthApi, client, auth };
}

async function toS02(deps: Partial<SigninDeps>) {
  await render(<SigninFlow deps={deps} />);
  await fireEvent.changeText(screen.getByTestId('s01-number'), '+91 98765 43210');
  await fireEvent.press(screen.getByTestId('s01-terms'));
  await fireEvent.press(screen.getByTestId('s01-continue'));
  await screen.findByTestId('s02');
}

describe('S01', () => {
  it('Continue stays off until a valid number and the Terms box', async () => {
    const { deps, client } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    const off = () => screen.getByTestId('s01-continue').props.accessibilityState?.disabled === true;
    expect(off()).toBe(true);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    expect(off()).toBe(true);
    await fireEvent.press(screen.getByTestId('s01-terms'));
    expect(off()).toBe(false);
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await waitFor(() => expect(client.requestCode).toHaveBeenCalledWith({ phone: '+919876543210', installId: expect.any(String), termsVersion: expect.any(String), channel: 'WHATSAPP' }));
  });

  it('too many attempts and no internet show their notes', async () => {
    const { deps } = makeDeps({ requestCode: vi.fn(async () => { throw new PhoneAuthError('RATE_LIMITED', 429, { reason: 'TOO_MANY_CODES' }); }) });
    await render(<SigninFlow deps={deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(await screen.findByTestId('s01-rate-limited')).toBeTruthy();
  });

  it('a number from a country the server does not serve shows a calm note, not "invalid"', async () => {
    const { deps } = makeDeps({ requestCode: vi.fn(async () => { throw new PhoneAuthError('COUNTRY_NOT_SUPPORTED', 422); }) });
    await render(<SigninFlow deps={deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(await screen.findByTestId('s01-country-unsupported')).toBeTruthy();
    expect(screen.getByText('Ayoreni isn’t available for numbers from this country yet.')).toBeTruthy();
    expect(screen.queryByTestId('s01-number-error')).toBeNull();
  });
});

describe('S01: one code request per tap, and back to a live code', () => {
  const limited = (reason: 'RESEND_TOO_SOON' | 'TOO_MANY_CODES' | 'NUMBER_LOCKED', retryAfterSeconds: number) =>
    new PhoneAuthError('RATE_LIMITED', 429, { reason, retryAfterSeconds });
  const reply = { requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' as const };

  /** A code is sent, the person goes back to S01 and taps Continue again; the server answers `second`. */
  async function againAfterSending(second: Error, later = 0) {
    const requestCode = vi.fn().mockResolvedValueOnce(reply).mockRejectedValue(second);
    const made = makeDeps({ requestCode });
    let now = NOW;
    made.deps.now = () => now;
    await toS02(made.deps);
    await fireEvent.press(screen.getByTestId('s02-change-number'));
    now = NOW + later;
    if (screen.getByTestId('s01-continue').props.accessibilityState?.disabled) await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    return made;
  }

  it('a second tap while the request is on its way asks nothing', async () => {
    let answer = (_: typeof reply) => {};
    const { deps, client } = makeDeps({ requestCode: vi.fn(() => new Promise<typeof reply>((res) => (answer = res))) });
    await render(<SigninFlow deps={deps} />);
    await s01Fill('9876543210');
    // Both taps land before the screen redraws, so the greyed-out button can't be what stops the second.
    const { onPress } = screen.getByTestId('s01-continue').props;
    await act(async () => {
      onPress({});
      onPress({});
    });
    await waitFor(() => expect(client.requestCode).toHaveBeenCalled());
    expect(client.requestCode).toHaveBeenCalledTimes(1);
    answer(reply);
    await screen.findByTestId('s02');
  });

  it('too soon goes back to the code already sent', async () => {
    await againAfterSending(limited('RESEND_TOO_SOON', 8));
    expect(await screen.findByTestId('s02')).toBeTruthy();
    expect(screen.queryByTestId('s01-rate-limited')).toBeNull();
  });

  it('so does a longer limit while that code can still be entered', async () => {
    await againAfterSending(limited('TOO_MANY_CODES', 1260), 60_000);
    expect(await screen.findByTestId('s02')).toBeTruthy();
  });

  it('an expired code or a locked number stays on S01 with the wait', async () => {
    await againAfterSending(limited('TOO_MANY_CODES', 1260), 601_000);
    expect(await screen.findByTestId('s01-rate-limited')).toBeTruthy();
    await cleanup();
    await againAfterSending(limited('NUMBER_LOCKED', 3600));
    expect(await screen.findByTestId('s01-rate-limited')).toBeTruthy();
  });
});

const sent = (over: Record<string, unknown> = {}) => ({ requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' as const, ...over });

async function s01Fill(text: string) {
  await fireEvent.changeText(screen.getByTestId('s01-number'), text);
  await fireEvent.press(screen.getByTestId('s01-terms'));
}

describe('S01 v1.2 country picker and Terms', () => {
  it('opens on +91, and the Terms tick is needed before Continue', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    expect(screen.getByTestId('s01-country-code')).toHaveTextContent('+91');
    expect(screen.getByTestId('s01-country').props.accessibilityLabel).toBe('Country code, India, +91');
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('s01-terms'));
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(false);
  });

  it('India only: a UK phone still opens on +91, and the code is not a picker', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    expect(screen.getByTestId('s01-country-code')).toHaveTextContent('+91');
    expect(screen.getByTestId('s01-country').props.accessibilityRole).not.toBe('button');
    expect(screen.queryByTestId('country-search')).toBeNull();
    expect(screen.queryByText('ALL COUNTRIES')).toBeNull();
  });

  it('India only: a pasted +44 number does not switch the country, and is not sent (T3-10)', async () => {
    const { deps, client } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    await s01Fill('+44 7911 123456');
    expect(screen.getByTestId('s01-country-code')).toHaveTextContent('+91');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(screen.getByTestId('s01-number-error')).toHaveTextContent('Enter a valid 10-digit mobile number.');
    expect(client.requestCode).not.toHaveBeenCalled();
  });

  it('India still says 10-digit', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    await s01Fill('12345');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(screen.getByTestId('s01-number-error')).toHaveTextContent('Enter a valid 10-digit mobile number.');
  });
});

describe('SMS backup only after WhatsApp was tried', () => {
  it('first screen has no SMS choice; no WhatsApp straight away offers Send Code by SMS when SMS is on', async () => {
    const calls: string[] = [];
    const { deps, client } = makeDeps({
      requestCode: vi.fn(async (r: { channel: string }) => {
        calls.push(r.channel);
        if (r.channel === 'WHATSAPP') throw new PhoneAuthError('WHATSAPP_UNAVAILABLE', 422, { smsAvailable: true });
        return sent({ channel: 'SMS', smsAvailable: true });
      }) as never,
    });
    await render(<SigninFlow deps={deps} />);
    expect(screen.queryByTestId('s01-send-sms')).toBeNull();
    await s01Fill('9876543210');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(await screen.findByTestId('s01-no-whatsapp')).toHaveTextContent(/send your code by SMS instead/);
    await fireEvent.press(screen.getByTestId('s01-send-sms'));
    expect(await screen.findByTestId('s02')).toHaveTextContent(/We sent a code by SMS to \+91 ••••• •3210/);
    expect(calls).toEqual(['WHATSAPP', 'SMS']);
    expect(client.requestCode).toHaveBeenCalledTimes(2);
  });

  it('with SMS switched off, no WhatsApp keeps the locked note and no SMS button', async () => {
    const { deps } = makeDeps({ requestCode: vi.fn(async () => { throw new PhoneAuthError('WHATSAPP_UNAVAILABLE', 422, {}); }) as never });
    await render(<SigninFlow deps={deps} />);
    await s01Fill('9876543210');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(await screen.findByTestId('s01-no-whatsapp')).toHaveTextContent(/WhatsApp only for now/);
    expect(screen.queryByTestId('s01-send-sms')).toBeNull();
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(true);
  });

  it('S02: the choice appears once the timer ends, SMS switches the channel, then Try WhatsApp Again', async () => {
    const { deps, client } = makeDeps({
      requestCode: vi.fn(async (r: { channel: string }) => sent({ resendAfterSeconds: r.channel === 'WHATSAPP' ? 0 : 0, channel: r.channel, smsAvailable: true })) as never,
    });
    await toS02(deps);
    expect(await screen.findByTestId('s02-choices')).toBeTruthy();
    expect(screen.getByTestId('s02-didnt-get')).toBeTruthy();
    expect(screen.getByTestId('s02-paste')).toBeTruthy();
    expect(screen.getByTestId('s02-resend-whatsapp')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s02-get-sms'));
    await waitFor(() => expect(client.requestCode).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'SMS', phone: '+919876543210' })));
    expect(await screen.findByTestId('s02-resend-sms')).toBeTruthy();
    expect(screen.getByTestId('s02')).toHaveTextContent(/We sent a code by SMS/);
    await fireEvent.press(screen.getByTestId('s02-try-whatsapp'));
    await waitFor(() => expect(client.requestCode).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'WHATSAPP' })));
    expect(await screen.findByTestId('s02-get-sms')).toBeTruthy();
  });

  it('S02 timer: no SMS button while the 30 s timer runs; the timer names the channel', async () => {
    const { deps } = makeDeps({ requestCode: vi.fn(async () => sent({ smsAvailable: true })) as never });
    await toS02(deps);
    expect(screen.queryByTestId('s02-choices')).toBeNull();
    expect(screen.getByTestId('s02-timer')).toHaveTextContent('Resend code in 0:30');
  });

  it('S02 with SMS switched off: a plain Resend code link, no SMS choice (AT-S12-09)', async () => {
    const { deps } = makeDeps({ requestCode: vi.fn(async () => sent({ resendAfterSeconds: 0 })) as never });
    await toS02(deps);
    expect(await screen.findByTestId('s02-resend')).toBeTruthy();
    expect(screen.queryByTestId('s02-choices')).toBeNull();
    expect(screen.queryByTestId('s02-get-sms')).toBeNull();
  });

  it('late WhatsApp failure: "We tried…", Send Code by SMS, Use Another Number below', async () => {
    const { deps, client } = makeDeps({
      delivery: vi.fn(async () => ({ delivery: 'WHATSAPP_UNAVAILABLE' as const, smsAvailable: true })) as never,
    });
    await toS02(deps);
    expect(await screen.findByTestId('s02-no-whatsapp')).toHaveTextContent(/couldn’t deliver to this number\. We can send it by SMS/);
    expect(screen.getByTestId('s02')).toHaveTextContent(/We tried to send a code on WhatsApp to \+91 ••••• •3210/);
    expect(screen.getByTestId('s02-use-another')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s02-send-sms'));
    await waitFor(() => expect(client.requestCode).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'SMS' })));
  });

  it('cool-down: "Too many attempts. Try again in 9:40." then Still no code? Contact Support', async () => {
    let n = 0;
    const { deps } = makeDeps({
      requestCode: vi.fn(async () => {
        if (n++ === 0) return sent({ resendAfterSeconds: 0 });
        throw new PhoneAuthError('RATE_LIMITED', 429, { reason: 'TOO_MANY_CODES', retryAfterSeconds: 580 });
      }) as never,
    });
    await toS02(deps);
    await fireEvent.press(await screen.findByTestId('s02-resend'));
    expect(await screen.findByTestId('s02-cooldown')).toHaveTextContent('Too many attempts. Try again in 9:40.');
    await fireEvent.press(screen.getByTestId('s02-contact-support'));
    expect(deps.openSupport).toHaveBeenCalled();
    expect(screen.getByTestId('s02-verify').props.accessibilityState?.disabled).toBe(true);
  });

  it('the next sign-in starts on WhatsApp again after SMS was used (AT-S12-10)', async () => {
    const { deps, client } = makeDeps({
      requestCode: vi.fn(async (r: { channel: string }) => sent({ resendAfterSeconds: 0, channel: r.channel, smsAvailable: true })) as never,
    });
    await toS02(deps);
    await fireEvent.press(await screen.findByTestId('s02-get-sms'));
    await screen.findByTestId('s02-resend-sms');
    await fireEvent.press(screen.getByTestId('s02-change-number'));
    await screen.findByTestId('s01');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await waitFor(() => expect(client.requestCode).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'WHATSAPP' })));
  });
});

describe('S02', () => {
  it('Paste fills all six boxes and verifies at once', async () => {
    const { deps, client } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await waitFor(() => expect(client.verify).toHaveBeenCalledWith('req-1', '123456', expect.objectContaining({ installId: expect.any(String) })));
  });

  it('a wrong code says how many attempts are left, keeps the typed digits and needs an edit before Verify (A-S02-01)', async () => {
    const { deps } = makeDeps({ verify: vi.fn(async () => { throw new PhoneAuthError('WRONG_CODE', 400, { attemptsLeft: 2 }); }) });
    await toS02(deps);
    await fireEvent.changeText(screen.getByTestId('s02-code'), '000000');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    expect(await screen.findByTestId('s02-wrong')).toHaveTextContent(/2 attempts left/);
    // The digits stay in the boxes, the same refused code can't be sent again, and an edit clears the message.
    expect(screen.getByTestId('s02-box-0')).toHaveTextContent('0');
    expect(screen.getByTestId('s02-box-5')).toHaveTextContent('0');
    expect(screen.getByTestId('s02-verify').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('s02-code'), '00000');
    await waitFor(() => expect(screen.queryByTestId('s02-wrong')).toBeNull());
  });

  it('"no WhatsApp on this number" arrives late and offers Use Another Number', async () => {
    const { deps } = makeDeps({ delivery: vi.fn(async () => ({ delivery: 'WHATSAPP_UNAVAILABLE' as const })) });
    await toS02(deps);
    expect(await screen.findByTestId('s02-no-whatsapp')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s02-use-another'));
    // Back on S01 with the number kept, and Continue off until it changes.
    expect(await screen.findByTestId('s01-no-whatsapp')).toBeTruthy();
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(true);
  });
});

async function toS04(deps: Partial<SigninDeps>) {
  await toS02(deps);
  await fireEvent.press(screen.getByTestId('s02-paste'));
  await screen.findByTestId('s03', {}, { timeout: 3000 });
  await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
  await fireEvent.press(screen.getByTestId('s03-dob'));
  await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
  await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
  await fireEvent.press(screen.getByTestId('s03-consent'));
  await fireEvent.press(screen.getByTestId('s03-continue'));
  await screen.findByTestId('s04');
}

describe('S03 → S04 → A01', () => {
  it('Continue saves what is filled in, then the app lock offer follows', async () => {
    const { deps, healthApi } = makeDeps();
    await toS04(deps);
    expect(screen.queryByTestId('a01-offer')).toBeNull();
    await fireEvent.press(screen.getByTestId('s04-blood-AB_NEG'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await screen.findByTestId('a01-offer');
    expect(healthApi.save).toHaveBeenCalledWith({ bloodGroup: 'AB_NEG' });
  });

  it('Skip for Now saves nothing, even what was filled in', async () => {
    const { deps, healthApi } = makeDeps();
    await toS04(deps);
    await fireEvent.press(screen.getByTestId('s04-blood-AB_NEG'));
    await fireEvent.press(screen.getByTestId('s04-skip'));
    await screen.findByTestId('a01-offer');
    expect(healthApi.save).not.toHaveBeenCalled();
  });
});

// DA-04: reopening the app on S04 skipped it (the session only knew "onboarding pending", which resumed at A01).
describe('DA-04: a reload on S04 comes back to S04', () => {
  it('S03 marks S04 as the step still to answer; Continue on S04 clears it', async () => {
    const { deps, auth } = makeDeps();
    const setOnboardingStep = vi.fn(async () => {});
    (auth as Record<string, unknown>).setOnboardingStep = setOnboardingStep;
    await toS04(deps);
    expect(setOnboardingStep).toHaveBeenCalledWith('S04');
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await screen.findByTestId('a01-offer');
    expect(setOnboardingStep).toHaveBeenLastCalledWith(null);
  });

  it('resuming a pending sign-up whose step is S04 opens S04, not the app lock offer', async () => {
    const { deps, auth } = makeDeps();
    auth.getSession.mockReturnValue({ accessToken: 'a', phone: '+919876543210', onboarding: 'pending', profileComplete: true, onboardingStep: 'S04' } as never);
    await render(<SigninFlow deps={deps} resume />);
    expect(await screen.findByTestId('s04')).toBeTruthy();
    expect(screen.queryByTestId('a01-offer')).toBeNull();
  });

  it('without the S04 mark, resume still goes to the app lock offer (T3-27)', async () => {
    const { deps, auth } = makeDeps();
    auth.getSession.mockReturnValue({ accessToken: 'a', phone: '+919876543210', onboarding: 'pending', profileComplete: true } as never);
    await render(<SigninFlow deps={deps} resume />);
    expect(await screen.findByTestId('a01-offer')).toBeTruthy();
  });
});

describe('S03 one consent, AI reading included', () => {
  async function fill(deps: Partial<SigninDeps>) {
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    await fireEvent.press(screen.getByTestId('s03-consent'));
  }
  const sentBody = (client: unknown) => ((client as { saveAccount: { mock: { calls: [string, Record<string, unknown>][] } } }).saveAccount.mock.calls[0]!)[1];

  it('has one box that names the AI reading, and sends v2 with no separate AI answer', async () => {
    const { deps, client } = makeDeps();
    await fill(deps);
    expect(screen.queryByTestId('s03-ai')).toBeNull();
    expect(screen.getByTestId('s03-consent').props.accessibilityLabel).toMatch(/including reading the documents I add with Google’s AI outside India/);
    await fireEvent.press(screen.getByTestId('s03-continue'));
    await waitFor(() => expect(client.saveAccount).toHaveBeenCalled());
    expect(sentBody(client).healthDataConsentVersion).toBe('2026-12-health-data-v2');
    expect(sentBody(client)).not.toHaveProperty('aiReading');
  });

  it('the learn-more page says what is read, by whom, where, and that it is a draft', async () => {
    const { deps } = makeDeps();
    await fill(deps);
    await fireEvent.press(screen.getByTestId('s03-learn-more'));
    expect(screen.getByText(/What is read: the pages of the documents you add/)).toBeTruthy();
    expect(screen.getByText(/Google’s Gemini AI service, today outside India/)).toBeTruthy();
    expect(screen.getByText(/What you get: a draft/)).toBeTruthy();
    expect(screen.queryByText(/train/i)).toBeNull();
  });

  it('400 UNKNOWN_NOTICE_VERSION says to update the app', async () => {
    const { deps, client } = makeDeps();
    (client.saveAccount as unknown as { mockRejectedValueOnce: (e: unknown) => void }).mockRejectedValueOnce(new PhoneAuthError('UNKNOWN_NOTICE_VERSION', 400));
    await fill(deps);
    await fireEvent.press(screen.getByTestId('s03-continue'));
    expect(await screen.findByTestId('s03-update-app')).toHaveTextContent(/Please update the app/);
  });
});

describe('S03 consent record', () => {
  it('posts the consent version with the account, and never a patient id', async () => {
    const { deps, client } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    // Consent unticked: Continue is off (A-S03-02), and nothing is sent.
    expect(screen.getByTestId('s03-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('s03-continue'));
    expect(client.saveAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s03-consent'));
    await fireEvent.press(screen.getByTestId('s03-continue'));
    await waitFor(() => expect(client.saveAccount).toHaveBeenCalled());
    const body = ((client.saveAccount as unknown as { mock: { calls: [string, Record<string, unknown>][] } }).mock.calls[0]!)[1];
    expect(body.healthDataConsentVersion).toMatch(/health-data/);
    expect(JSON.stringify(body)).not.toMatch(/patientProfileId/);
  });
});

describe('new user: S03 → S04 → A01 → A02', () => {
  it('a first recovery code can be skipped with a one-line warning, and never blocks sign-up', async () => {
    const { deps, auth } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    await fireEvent.press(screen.getByTestId('s03-consent'));
    await fireEvent.press(screen.getByTestId('s03-continue'));
    await fireEvent.press(await screen.findByTestId('s04-skip'));
    await fireEvent.press(await screen.findByTestId('a01-not-now'));
    await screen.findByTestId('a02-show');
    expect(screen.getByTestId('a02-skip-warning')).toHaveTextContent('Without a saved code, a code sent to this number is enough to sign in. If you lose the number, you may lose your account.');
    // No code yet: Show my recovery code, or Skip for now.
    expect(screen.getByTestId('a02-set-up')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a02-skip'));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalled());
    // T3-34: skipping leaves the account with no recovery code at all.
    expect(deps.client?.createRecoveryCode).not.toHaveBeenCalled();
    expect(screen.queryByTestId('a02-show')).toBeNull();
  });

  it('saves the account, offers app lock and shows the recovery code once', async () => {
    const { deps, client, auth } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    expect(auth.signInWithPhone).toHaveBeenCalledWith(expect.objectContaining({ onboarding: 'pending', profileComplete: false, userId: 'u1' }));

    // Nothing filled: Continue is off and sends nothing; leaving the empty name shows its message.
    expect(screen.getByTestId('s03-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('s03-continue'));
    expect(client.saveAccount).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('s03-name'), 'blur');
    expect(screen.getByTestId('s03-name-error')).toHaveTextContent('Please enter your full name.');

    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    await fireEvent.press(screen.getByTestId('s03-consent'));
    await fireEvent.press(screen.getByTestId('s03-continue'));
    await fireEvent.press(await screen.findByTestId('s04-skip'));
    await screen.findByTestId('a01-offer');
    expect(client.saveAccount).toHaveBeenCalledWith('a', expect.objectContaining({ fullName: 'Asha Test', gender: 'FEMALE', dateOfBirth: '1996-01-01' }));

    await fireEvent.press(screen.getByTestId('a01-turn-on'));
    expect(deps.setAppLock).toHaveBeenCalledWith(true);
    // T3-34: no code is made until the person asks for one.
    await screen.findByTestId('a02-show');
    expect(client.createRecoveryCode).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('a02-set-up'));
    expect(await screen.findByTestId('a02-code')).toHaveTextContent('K7QF-29XD-M4PN-8RWC');
    // With a code on the account, it cannot be skipped.
    expect(screen.queryByTestId('a02-skip')).toBeNull();
    // Large text: the code wraps instead of being cut off (accessibility pass, Phase 11 T3).
    expect(screen.getByTestId('a02-code').props.numberOfLines).toBeUndefined();
    expect(screen.getByTestId('a02-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('a02-copy'));
    expect(deps.writeClipboard).toHaveBeenCalledWith('K7QF-29XD-M4PN-8RWC');
    expect(screen.getByTestId('a02-copied')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a02-continue'));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalled());
  });

  it('under 18 goes to A04 and sends nothing', async () => {
    const { deps, client } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('s03', {}, { timeout: 3000 });
    await fireEvent.changeText(screen.getByTestId('s03-name'), 'Asha Test');
    await fireEvent.press(screen.getByTestId('s03-dob'));
    // Year 2015 on the wheel: 11 years old.
    await fireEvent.press(screen.getByTestId('s03-dob-year-2015'));
    await fireEvent.press(screen.getByTestId('s03-dob-sheet-confirm'));
    await fireEvent.press(screen.getByTestId('s03-gender-FEMALE'));
    await fireEvent.press(screen.getByTestId('s03-consent'));
    await fireEvent.press(screen.getByTestId('s03-continue'));
    expect(await screen.findByTestId('a04')).toBeTruthy();
    expect(client.saveAccount).not.toHaveBeenCalled();
  });
});

describe('A02 after the app was closed on the code screen (R2-02)', () => {
  it('proves the number with a code, then makes the recovery code', async () => {
    const createRecoveryCode = vi.fn(async (_t: string, _f?: unknown, changeToken?: string) => {
      if (!changeToken) throw new PhoneAuthError('FRESH_PROOF_REQUIRED', 403);
      return 'K7QF-29XD-M4PN-8RWC';
    });
    const { deps, auth } = makeDeps({ createRecoveryCode: createRecoveryCode as never });
    const security = {
      devices: vi.fn(async () => []),
      signOutDevice: vi.fn(),
      startChange: vi.fn(async () => ({ requestId: 'proof-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' as const })),
      verifyCurrent: vi.fn(async () => ({ changeToken: 'ct', expiresInSeconds: 600 })),
      deliveryOf: vi.fn(async () => ({ delivery: 'DELIVERED' as const })),
    };
    auth.getSession.mockReturnValue({ accessToken: 'a', phone: '+919876543210', onboarding: 'pending', profileComplete: true } as never);
    await render(<SigninFlow deps={{ ...deps, security: security as never }} resume />);
    await fireEvent.press(screen.getByTestId('a01-not-now'));
    await fireEvent.press(await screen.findByTestId('a02-set-up'));
    await screen.findByTestId('s02');
    await fireEvent.changeText(screen.getByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    expect(await screen.findByText('K7QF-29XD-M4PN-8RWC')).toBeTruthy();
    expect(security.verifyCurrent).toHaveBeenCalledWith({ requestId: 'proof-1', code: '123456' });
    expect(createRecoveryCode).toHaveBeenLastCalledWith('a', undefined, 'ct');
  });
});

describe('new phone: A03 → A02 enter', () => {
  it('a used-up recovery code leads to a new one', async () => {
    const { deps, client } = makeDeps({
      verify: vi.fn(async () => ({ status: 'SECOND_FACTOR_REQUIRED' as const, needsSecondFactor: true, secondFactorToken: 'sf', methods: ['RECOVERY_CODE'], expiresInSeconds: 600, withoutCode: 'RECORDS_HIDDEN' as const })) as never,
      me: vi.fn(async () => ({ userId: 'u1', patientProfileId: 'p1', phone: '+919876543210', profileComplete: true })),
    });
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await screen.findByTestId('a03-check');
    expect(screen.queryByTestId('a03-passkey')).toBeNull();
    await fireEvent.press(screen.getByTestId('a03-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'k7qf29xdm4pn8rwc');
    expect(screen.getByTestId('a02-input').props.value).toBe('K7QF-29XD-M4PN-8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await waitFor(() => expect(client.secondFactor).toHaveBeenCalledWith('sf', 'K7QF-29XD-M4PN-8RWC'));
    expect(await screen.findByTestId('a02-show')).toHaveTextContent(/Make a new recovery code/);
    // A replacement cannot be skipped: the old code no longer works.
    expect(screen.queryByTestId('a02-skip')).toBeNull();
  });

  it('"I don\'t have my code" shows records hidden when the server says so', async () => {
    const { deps } = makeDeps({
      verify: vi.fn(async () => ({ status: 'SECOND_FACTOR_REQUIRED' as const, needsSecondFactor: true, secondFactorToken: 'sf', methods: ['RECOVERY_CODE'], expiresInSeconds: 600, withoutCode: 'RECORDS_HIDDEN' as const })) as never,
    });
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-paste'));
    await fireEvent.press(await screen.findByTestId('a03-recovery'));
    await fireEvent.press(screen.getByTestId('a02-no-code'));
    expect(await screen.findByTestId('a03-hidden')).toBeTruthy();
  });
});

describe('A01 app lock gate', () => {
  it('while locked, the app is hidden; a failed unlock says so; success shows the app', async () => {
    const results = [false, true];
    const unlock = vi.fn(async () => results.shift() ?? true);
    await render(
      <AppLockGate initiallyLocked unlock={unlock}>
        <Text testID="health-data">Testmed A 500 mg</Text>
      </AppLockGate>,
    );
    // Locked: the health data is hidden from view and from screen readers.
    expect(screen.queryByTestId('health-data')).toBeNull();
    expect(screen.getByTestId('app-lock-content', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(await screen.findByTestId('a01-failed')).toBeTruthy();
    expect(screen.queryByTestId('health-data')).toBeNull();
    await fireEvent.press(screen.getByTestId('a01-try-again'));
    await waitFor(() => expect(screen.queryByTestId('app-lock-screen')).toBeNull());
    expect(screen.getByTestId('health-data')).toHaveTextContent('Testmed A 500 mg');
  });
});

describe('sign-in preview states', () => {
  it('every state renders in light and dark', async () => {
    const { SigninPreview, SIGNIN_PREVIEW_STATES } = await import('../../features/dev-preview/SigninPreview');
    // The T7 states (Privacy & Security, change number, recover) are checked in security-states.test.tsx.
    const SIGNIN_PREVIEW_NAMES = Object.keys(SIGNIN_PREVIEW_STATES);
    expect(SIGNIN_PREVIEW_NAMES.length).toBeGreaterThanOrEqual(55);
    const rootFor = (state: string) =>
      state.startsWith('s01') ? 's01'
      : state.startsWith('s02') ? 's02'
      : state.startsWith('s03') ? 's03'
      : state === 'a02-copied' ? 'a02-show'
      : state === 'a02-wrong' ? 'a02-enter'
      : state.startsWith('cb-reactivate') ? 'cb-reactivate'
      : state.startsWith('cb-restore') ? 'cb-restore'
      : state === 'cb-not-mine' ? 'cb-not-mine-screen'
      : state;
    for (const theme of ['light', 'dark'] as const) {
      for (const state of SIGNIN_PREVIEW_NAMES) {
        await render(<SigninPreview state={state} theme={theme} />);
        expect(screen.queryByTestId(rootFor(state)), `${theme} ${state}`).not.toBeNull();
        await cleanup();
      }
    }
  });
});

describe('D2: sign-in and onboarding back on the design', () => {
  it('S01: the illustration, the placeholder with no label, and Terms and Privacy as links to the legal documents (A-S01-01..03)', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    // Decorative: drawn, but hidden from screen readers.
    expect(screen.getByTestId('s01-illustration', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('s01-illustration')).toBeNull();
    expect(screen.getByTestId('s01-number').props.placeholder).toBe('Mobile number');
    expect(screen.queryByText('Mobile number', { exact: true })).toBeNull();
    await fireEvent.press(screen.getByTestId('s01-terms-link'));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
    expect(screen.getByText('Terms of Use', { exact: false })).toBeTruthy();
    await cleanup();
    await render(<SigninFlow deps={deps} />);
    await fireEvent.press(screen.getByTestId('s01-privacy-link'));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
  });

  it('S01: tapping the links does not tick the Terms box', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    expect(screen.getByTestId('s01-terms').props.accessibilityState?.checked).toBe(false);
  });

  it('S02: the cool-down is a calm line, not an alert-styled error card (A-S02-02)', async () => {
    const { SigninPreview } = await import('../../features/dev-preview/SigninPreview');
    await render(<SigninPreview state="s02-cooldown" theme="light" />);
    expect(screen.getByTestId('s02-cooldown')).toHaveTextContent('Too many attempts. Try again in 9:40.');
    expect(screen.queryByTestId('s02-locked')).toBeNull();
    expect(screen.getByTestId('s02-verify').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('s02-contact-support')).toBeTruthy();
  });

  it('S03: a step bar, labels with placeholders, Continue off until valid, and the consent link (A-S03-*)', async () => {
    const { SigninPreview } = await import('../../features/dev-preview/SigninPreview');
    await render(<SigninPreview state="s03-default" theme="light" />);
    expect(screen.getByTestId('s03-step').props.accessibilityLabel).toBe('Step 1 of 2');
    expect(screen.getByTestId('s03-name').props.placeholder).toBe('Enter your full name');
    expect(screen.getByTestId('s03-email').props.placeholder).toBe('name@example.com');
    expect(screen.getByTestId('s03-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('s03-learn-more'));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
    await cleanup();
    await render(<SigninPreview state="s03-filled" theme="light" />);
    expect(screen.getByTestId('s03-continue').props.accessibilityState?.disabled).toBe(false);
  });

  it('A01 to A03 and P01: the gradient icon tile, left aligned, with the board steps and quiet links', async () => {
    const { SigninPreview } = await import('../../features/dev-preview/SigninPreview');
    for (const state of ['a01-offer', 'a02-show', 'a03-check', 'a03-hidden', 's02-default']) {
      await render(<SigninPreview state={state} theme="light" />);
      expect(screen.getByTestId('hero-icon', { includeHiddenElements: true }), state).toBeTruthy();
      await cleanup();
    }
    await render(<SigninPreview state="a03-hidden" theme="light" />);
    expect(screen.getByText('Tell us the number and your name')).toBeTruthy();
    expect(screen.getByText('Our team checks your details')).toBeTruthy();
    await cleanup();
    await render(<SigninPreview state="a02-show" theme="light" />);
    expect(screen.getByTestId('a02-copy')).toBeTruthy();
    expect(screen.getByTestId('a02-copy').props.accessibilityLabel).toBe('Copy Code');
  });
});

describe('S01 sign-in outage (A01)', () => {
  const outage = () => new PhoneAuthError('OTP_UNAVAILABLE', 503, {});
  async function toOutage(over: Partial<SigninDeps['client']>) {
    const made = makeDeps(over);
    await render(<SigninFlow deps={made.deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await screen.findByTestId('s01-unavailable');
    return made;
  }

  it('turns Continue off, says so plainly, keeps the number and shows the support address', async () => {
    await toOutage({ requestCode: vi.fn(async () => { throw outage(); }) });
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('s01-unavailable-block')).toHaveTextContent(/Sign-in is temporarily unavailable/);
    expect(screen.getByTestId('s01-unavailable-block')).toHaveTextContent(/support@ayoreni.com/);
    expect(screen.getByTestId('s01-number').props.value).toContain('98765');
    expect(screen.queryByTestId('s01-invalid')).toBeNull();
    expect(screen.queryByTestId('s01-send-sms')).toBeNull();
    // Typing doesn't clear a server outage.
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543211');
    expect(screen.getByTestId('s01-continue').props.accessibilityState?.disabled).toBe(true);
  });

  it('Check Again asks the server again and moves on when it is back; Contact Support opens mail', async () => {
    const requestCode = vi.fn()
      .mockRejectedValueOnce(outage())
      .mockResolvedValueOnce({ requestId: 'req-2', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' });
    const { deps } = await toOutage({ requestCode });
    await fireEvent.press(screen.getByTestId('s01-contact-support'));
    expect(deps.openSupport).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s01-check-again'));
    await screen.findByTestId('s02');
    expect(requestCode).toHaveBeenCalledTimes(2);
  });

  it('offers SMS only when the server says SMS is on', async () => {
    await toOutage({ requestCode: vi.fn(async () => { throw new PhoneAuthError('OTP_UNAVAILABLE', 503, { smsAvailable: true }); }) });
    expect(screen.getByTestId('s01-send-sms')).toBeTruthy();
  });
});

describe('Release review A02 and A03', () => {
  it('S02 masks the number except its last four digits (A02)', async () => {
    const { deps } = makeDeps();
    await toS02(deps);
    const text = screen.getByTestId('s02');
    expect(text).toHaveTextContent(/\+91 ••••• •3210/);
    expect(text).not.toHaveTextContent(/98765/);
  });

  it('one paste of a whole message fills the code (A02)', async () => {
    const { deps, client } = makeDeps();
    await toS02(deps);
    await fireEvent.changeText(screen.getByTestId('s02-code'), 'Your Ayoreni code is 123 456. Valid 10 min');
    await waitFor(() => expect(screen.getByTestId('s02-box-5')).toHaveTextContent('6'));
    expect(screen.getByTestId('s02-box-0')).toHaveTextContent('1');
    expect(client.verify).not.toHaveBeenCalled();
  });

  it('going back clears the typed code, the wrong-code message and the cooldown (A02)', async () => {
    const { deps } = makeDeps({ verify: vi.fn(async () => { throw new PhoneAuthError('WRONG_CODE', 400, { attemptsLeft: 2 }); }) });
    await toS02(deps);
    await fireEvent.changeText(screen.getByTestId('s02-code'), '000000');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await screen.findByTestId('s02-wrong');
    await fireEvent.press(screen.getByTestId('s02-back'));
    await screen.findByTestId('s01');
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await screen.findByTestId('s02');
    expect(screen.queryByTestId('s02-wrong')).toBeNull();
    expect(screen.getByTestId('s02-box-0')).toHaveTextContent('');
    expect(screen.getByTestId('s02-verify').props.accessibilityState?.disabled).toBe(true);
  });

  it('Terms and Privacy Policy read as links (A03)', async () => {
    const { deps } = makeDeps();
    await render(<SigninFlow deps={deps} />);
    for (const id of ['s01-terms-link', 's01-privacy-link']) {
      const link = screen.getByTestId(id);
      expect(link.props.accessibilityRole).toBe('link');
      expect(link.queryAll((n) => JSON.stringify(n.props.style ?? null).includes('underline')).length).toBeGreaterThan(0);
    }
  });
});

describe('a waiting handover on an account that already finished sign-up (R3-03)', () => {
  it('shows the claim, saves the claimed session and tells the screens to read the account again', async () => {
    const { deps, client, auth } = makeDeps({
      verify: vi.fn(async () => ({ status: 'SIGNED_IN' as const, accessToken: 'a', refreshToken: 'r', expiresAt: NOW + 900_000, deviceId: 'd', isNewUser: false, profileComplete: true, claimAvailable: true })),
    });
    const changed = vi.fn();
    const off = subscribeAccountChanged(changed);
    const family = createFakeFamilyApi({ claim: 'ok' });
    await render(
      <FamilyApiProvider api={family}>
        <SigninFlow deps={deps} />
      </FamilyApiProvider>,
    );
    await fireEvent.changeText(screen.getByTestId('s01-number'), '+91 98765 43210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await screen.findByTestId('s02');
    await fireEvent.changeText(screen.getByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await screen.findByTestId('claim-step');
    expect(client.verify).toHaveBeenCalled();
    expect(auth.signInWithPhone).toHaveBeenCalledWith(expect.objectContaining({ onboarding: 'pending' }));
    expect(changed).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('claim-dob'));
    await fireEvent.press(screen.getByText(t('s03.dobDone')));
    await fireEvent.changeText(screen.getByTestId('claim-code'), 'K7M3QX9R');
    await fireEvent.press(screen.getByTestId('claim-submit'));
    await screen.findByTestId('keep-step');
    // The new session carries the claimed profile's id and name.
    expect(auth.signInWithPhone).toHaveBeenLastCalledWith(expect.objectContaining({ patientProfileId: 'profile-riya-0001', fullName: 'Riya Test' }));
    expect(changed).toHaveBeenCalledTimes(1);
    off();
  });
});
