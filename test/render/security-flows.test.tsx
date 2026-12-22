// The Phase v2-2 T7 flows with a fake API (no network): Privacy & Security, change number (P01),
// recover your account (P02, through the sign-in flow) and the sign-out step after a new-phone
// sign-in. Synthetic numbers and codes only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { PrivacySecurityFlow } from '../../features/security/PrivacySecurityFlow';
import type { PrivacyDeps } from '../../features/security/PrivacySecurityFlow';
import { ChangeNumberFlow } from '../../features/security/ChangeNumberFlow';
import type { ChangeNumberDeps } from '../../features/security/ChangeNumberFlow';
import { SigninFlow } from '../../features/signin/SigninFlow';
import type { SigninDeps } from '../../features/signin/SigninFlow';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { SignedInDevice } from '../../services/auth/account-security-client';

// Multi-step flows through several screens: give them room on a loaded CI runner.
vi.setConfig({ testTimeout: 20000 });

const NOW = new Date(2026, 11, 7, 10, 0);
const CODE = 'K7QF-29XD-M4PN-8RWC';
const dev = (id: string, label: string, over: Partial<SignedInDevice> = {}): SignedInDevice => ({
  id, name: label, label, platform: 'android', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-02T08:00:00Z', current: false, ...over,
});
const THIS = dev('d1', 'iPhone 15', { platform: 'ios', current: true, lastSeenAt: '2026-12-07T08:00:00Z' });
const PIXEL = dev('d2', 'Pixel 7');
const WEB = dev('d3', 'Web browser', { platform: 'web' });
const sent = (over: Record<string, unknown> = {}) => ({ requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' as const, ...over });

// ---- Privacy & Security -------------------------------------------------------------------------

function privacy(over: Partial<PrivacyDeps['client']> = {}, recheck: PrivacyDeps['recheck'] = async () => 'ok') {
  let recovery: { state: string; madeAt?: string; usedAt?: string } = { state: 'set', madeAt: '2026-11-21T09:00:00Z' };
  let devices = [THIS, PIXEL, WEB];
  let lockOn = true;
  const client = {
    account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: true, recoveryCode: recovery as never })),
    devices: vi.fn(async () => devices),
    signOutDevice: vi.fn(async (id: string) => { devices = devices.filter((d) => d.id !== id); }),
    signOutOtherDevices: vi.fn(async () => { devices = devices.filter((d) => d.current); return 2; }),
    makeRecoveryCode: vi.fn(async (_changeToken?: string) => CODE),
    startChange: vi.fn(async () => sent()),
    verifyCurrent: vi.fn(async () => ({ changeToken: 'ct-1', expiresInSeconds: 600 })),
    deliveryOf: vi.fn(async () => ({ delivery: 'SENT' as const })),
    confirmRecoveryCode: vi.fn(async () => { recovery = { state: 'set', madeAt: '2026-12-07T09:00:00Z' }; }),
    ...over,
  };
  let after: 'now' | '1m' | '5m' = 'now';
  const lock = {
    after: vi.fn(async () => after),
    setAfter: vi.fn(async (choice: 'now' | '1m' | '5m') => { after = choice; }),
    isOn: vi.fn(async () => lockOn),
    set: vi.fn(async (on: boolean) => { lockOn = on; }),
    canUse: vi.fn(async () => true),
    method: vi.fn(async () => 'faceId' as const),
  };
  const deps: Partial<PrivacyDeps> = {
    client: client as never,
    lock,
    recheck: vi.fn(recheck),
    writeClipboard: vi.fn(async () => true),
    installId: async () => 'install-1',
    readClipboard: async () => '',
    pollMs: 60000,
    phone: () => '+919876543210',
    now: () => NOW,
    openPhoneSettings: vi.fn(),
  };
  return { deps, client, lock, recheck: deps.recheck as ReturnType<typeof vi.fn> };
}
const onExit = () => {};
/** H1: replacing a code asks for a code sent to the current number first (the existing OTP page). */
async function passProof() {
  await fireEvent.changeText(await screen.findByTestId('s02-code'), '123456');
  await fireEvent.press(screen.getByTestId('s02-verify'));
}

describe('Privacy & Security flow', () => {
  it('loads Screen A from the account, the phones and the lock', async () => {
    const { deps } = privacy();
    await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} />);
    expect(await screen.findByTestId('ps-row-recovery-subtitle')).toHaveTextContent('Made 21 Nov');
    expect(screen.getByTestId('ps-row-lock-subtitle')).toHaveTextContent('On · Face ID');
    expect(screen.getByTestId('ps-row-phones-subtitle')).toHaveTextContent('This phone and 2 others');
    expect(screen.getByTestId('ps-row-phone-subtitle')).toHaveTextContent('+91 ••••• 43210');
  });

  it('a failed load offers Try Again', async () => {
    let fail = true;
    const { deps } = privacy({ account: vi.fn(async () => { if (fail) throw new PhoneAuthError('NETWORK', 0); return { phone: '+919876543210', profileComplete: true, hasRecoveryCode: true }; }) as never });
    await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} />);
    const retry = await screen.findByTestId('ps-retry');
    fail = false;
    await fireEvent.press(retry);
    await waitFor(() => expect(screen.queryByTestId('ps-load-failed')).toBeNull());
  });

  it('the phone number row opens change number', async () => {
    const { deps } = privacy();
    const open = vi.fn();
    await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={open} />);
    await fireEvent.press(await screen.findByTestId('ps-row-phone'));
    expect(open).toHaveBeenCalled();
  });

  describe('app lock', () => {
    it('turn off: Keep On leaves it on; Turn Off re-checks first, then turns it off (AT-PR4-01)', async () => {
      const { deps, lock, recheck } = privacy();
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="lock" />);
      await fireEvent(await screen.findByTestId('ps-lock-switch'), 'valueChange', false);
      await fireEvent.press(screen.getByTestId('ps-lock-off-sheet-main'));
      expect(lock.set).not.toHaveBeenCalled();
      expect(recheck).not.toHaveBeenCalled();
      await fireEvent(screen.getByTestId('ps-lock-switch'), 'valueChange', false);
      await fireEvent.press(screen.getByTestId('ps-lock-off-sheet-risk'));
      await waitFor(() => expect(lock.set).toHaveBeenCalledWith(false));
      expect(recheck).toHaveBeenCalledWith('Confirm it’s you to turn off app lock');
    });
    it('a cancelled re-check leaves it on (AT-PR4-09)', async () => {
      const { deps, lock } = privacy({}, async () => 'cancelled');
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="lock" />);
      await fireEvent(await screen.findByTestId('ps-lock-switch'), 'valueChange', false);
      await fireEvent.press(screen.getByTestId('ps-lock-off-sheet-risk'));
      expect(await screen.findByTestId('ps-lock-failed')).toBeTruthy();
      expect(lock.set).not.toHaveBeenCalled();
      expect(screen.getByTestId('ps-lock-switch').props.value).toBe(true);
    });
    it('the phone lost its screen lock: app lock turns itself off and a sheet says so', async () => {
      const { deps, lock } = privacy();
      (lock.canUse as ReturnType<typeof vi.fn>).mockResolvedValue(false);
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="lock" />);
      expect(await screen.findByText('App lock is off')).toBeTruthy();
      expect(lock.set).toHaveBeenCalledWith(false);
      expect(screen.getByTestId('ps-lock-switch').props.disabled).toBe(true);
    });
  });

  describe('recovery code', () => {
    it('Make a New Code: confirm sheet, re-check, A02 with no way out, tick, confirm, back with a toast (AT-PR4-05)', async () => {
      const { deps, client, recheck } = privacy();
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      expect(client.makeRecoveryCode).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByTestId('ps-recovery-sheet-risk'));
      // H1: a code to the current number first, then the new code is made with its change token.
      await passProof();
      expect(await screen.findByTestId('a02-code')).toHaveTextContent(CODE);
      expect(client.startChange).toHaveBeenCalledTimes(1);
      expect(client.verifyCurrent).toHaveBeenCalledWith({ requestId: 'req-1', code: '123456' });
      expect(client.makeRecoveryCode).toHaveBeenCalledWith('ct-1');
      expect(recheck).toHaveBeenCalledWith('Confirm it’s you to make a new recovery code');
      expect(screen.queryByTestId('a02-back')).toBeNull();
      expect(screen.getByTestId('a02-continue').props.accessibilityState?.disabled).toBe(true);
      await fireEvent.press(screen.getByTestId('a02-saved'));
      await fireEvent.press(screen.getByTestId('a02-continue'));
      await waitFor(() => expect(client.confirmRecoveryCode).toHaveBeenCalledTimes(1));
      expect(await screen.findByTestId('ps-recovery-toast')).toBeTruthy();
      expect(screen.getByTestId('ps-recovery-made')).toHaveTextContent('Made on 7 Dec 2026.');
    });
    it('a cancelled re-check makes nothing (AT-PR4-09)', async () => {
      const { deps, client } = privacy({}, async () => 'cancelled');
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      await fireEvent.press(screen.getByTestId('ps-recovery-sheet-risk'));
      expect(await screen.findByTestId('ps-recovery-note')).toBeTruthy();
      expect(client.makeRecoveryCode).not.toHaveBeenCalled();
    });
    it('no code yet: Set Up goes straight on, no confirm sheet', async () => {
      const { deps, client } = privacy({ account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: false })) as never });
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      expect(await screen.findByTestId('a02-code')).toBeTruthy();
      expect(client.makeRecoveryCode).toHaveBeenCalled();
    });
    it('403 FRESH_PROOF_REQUIRED on the call runs the proof step, then retries with the token', async () => {
      let n = 0;
      const { deps, client } = privacy({
        account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: true })) as never,
        makeRecoveryCode: vi.fn(async (token?: string) => {
          if (!token && n++ === 0) throw new PhoneAuthError('FRESH_PROOF_REQUIRED', 403);
          return CODE;
        }) as never,
      });
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      await fireEvent.press(screen.getByTestId('ps-recovery-sheet-risk'));
      await passProof();
      expect(await screen.findByTestId('a02-code')).toHaveTextContent(CODE);
      expect(client.makeRecoveryCode).toHaveBeenLastCalledWith('ct-1');
    });
    it('a first code needs no proof: no code is sent to the number', async () => {
      const { deps, client } = privacy({ account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: false })) as never });
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      expect(await screen.findByTestId('a02-code')).toBeTruthy();
      expect(client.startChange).not.toHaveBeenCalled();
      expect(client.makeRecoveryCode).toHaveBeenCalledWith(undefined);
    });
    it('a failed confirm keeps A02 up with a message; Continue can be tried again', async () => {
      let n = 0;
      const { deps, client } = privacy({ confirmRecoveryCode: vi.fn(async () => { if (n++ === 0) throw new PhoneAuthError('NETWORK', 0); }) as never });
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="recovery" />);
      await fireEvent.press(await screen.findByTestId('ps-recovery-make'));
      await fireEvent.press(screen.getByTestId('ps-recovery-sheet-risk'));
      await passProof();
      await fireEvent.press(await screen.findByTestId('a02-saved'));
      await fireEvent.press(screen.getByTestId('a02-continue'));
      expect(await screen.findByTestId('a02-error')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('a02-continue'));
      await waitFor(() => expect(client.confirmRecoveryCode).toHaveBeenCalledTimes(2));
      expect(await screen.findByTestId('ps-recovery')).toBeTruthy();
    });
  });

  describe('signed-in phones', () => {
    it('sign out one phone: sheet, confirm, re-check, call, list updates, toast (AT-PR4-07)', async () => {
      const { deps, client, recheck } = privacy();
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="phones" />);
      await fireEvent.press(await screen.findByTestId('dev-row-d2'));
      await fireEvent.press(screen.getByTestId('dev-sheet-risk'));
      expect(client.signOutDevice).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByTestId('dev-confirm-one-risk'));
      await waitFor(() => expect(client.signOutDevice).toHaveBeenCalledWith('d2'));
      expect(recheck).toHaveBeenCalledWith('Confirm it’s you to sign out other phones');
      await waitFor(() => expect(screen.queryByTestId('dev-row-d2')).toBeNull());
      expect(screen.getByTestId('dev-toast-message')).toHaveTextContent('Pixel 7 signed out');
    });
    it('sign out all other phones: confirm names them, re-check, one call (AT-PR4-08)', async () => {
      const { deps, client } = privacy();
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="phones" />);
      await fireEvent.press(await screen.findByTestId('dev-sign-out-all'));
      expect(screen.getByText('Pixel 7 and Web browser will need to sign in again.')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('dev-confirm-all-risk'));
      await waitFor(() => expect(client.signOutOtherDevices).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByTestId('dev-sign-out-all')).toBeNull());
      expect(screen.getByTestId('dev-toast-message')).toHaveTextContent('Other phones signed out');
    });
    it('a cancelled re-check signs nobody out (AT-PR4-09)', async () => {
      const { deps, client } = privacy({}, async () => 'cancelled');
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="phones" />);
      await fireEvent.press(await screen.findByTestId('dev-sign-out-all'));
      await fireEvent.press(screen.getByTestId('dev-confirm-all-risk'));
      expect(await screen.findByTestId('dev-note')).toHaveTextContent('We couldn’t confirm it’s you, so nothing changed.');
      expect(client.signOutOtherDevices).not.toHaveBeenCalled();
    });
    it('a phone with no screen lock cannot re-check: nothing is signed out and it says why', async () => {
      const { deps, client } = privacy({}, async () => 'noLock');
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="phones" />);
      await fireEvent.press(await screen.findByTestId('dev-sign-out-all'));
      await fireEvent.press(screen.getByTestId('dev-confirm-all-risk'));
      expect(await screen.findByTestId('dev-note')).toHaveTextContent('Set up a screen lock on your phone to do this.');
      expect(client.signOutOtherDevices).not.toHaveBeenCalled();
    });
    it('a phone that is already gone (404) just refreshes the list', async () => {
      const { deps } = privacy({ signOutDevice: vi.fn(async () => { throw new PhoneAuthError('NOT_FOUND', 404); }) as never });
      await render(<PrivacySecurityFlow deps={deps} onExit={onExit} onChangeNumber={onExit} initialScreen="phones" />);
      await fireEvent.press(await screen.findByTestId('dev-row-d2'));
      await fireEvent.press(screen.getByTestId('dev-sheet-risk'));
      await fireEvent.press(screen.getByTestId('dev-confirm-one-risk'));
      await waitFor(() => expect(screen.queryByTestId('dev-sheet')).toBeNull());
      expect(screen.queryByTestId('dev-note')).toBeNull();
    });
  });
});

// ---- Change number (P01) --------------------------------------------------------------------------

function change(over: Partial<ChangeNumberDeps['client']> = {}, recheck: ChangeNumberDeps['recheck'] = async () => 'ok', account: Record<string, unknown> = {}) {
  let phone = '+919876543210';
  const client = {
    account: vi.fn(async () => ({ phone, profileComplete: true, hasRecoveryCode: true, ...account })),
    startChange: vi.fn(async () => sent()),
    verifyCurrent: vi.fn(async () => ({ changeToken: 'ct', expiresInSeconds: 600 })),
    requestNewNumber: vi.fn(async () => sent({ requestId: 'req-2' })),
    deliveryOf: vi.fn(async () => ({ delivery: 'DELIVERED' as const })),
    confirmChange: vi.fn(async () => ({ phone: '+919812345678', otherDevicesSignedOut: 2 })),
    makeRecoveryCode: vi.fn(async () => CODE),
    confirmRecoveryCode: vi.fn(async () => {}),
    ...over,
  };
  const deps: Partial<ChangeNumberDeps> = {
    client: client as never,
    installId: async () => '00000000-0000-4000-8000-000000000001',
    recheck: vi.fn(recheck),
    readClipboard: async () => 'Your Ayoreni code is 123 456.',
    writeClipboard: vi.fn(async () => true),
    openSupport: vi.fn(),
    phone: () => phone,
    updatePhone: vi.fn(async (p: string) => { phone = p; }),
    now: () => NOW.getTime(),
    pollMs: 20,
    exitDelayMs: 0,
  };
  return { deps, client };
}

async function enterCode(prefix: string, code = '123456') {
  await fireEvent.changeText(await screen.findByTestId('s02-code'), code);
  await fireEvent.press(screen.getByTestId('s02-verify'));
  void prefix;
}
async function toNewNumber(deps: Partial<ChangeNumberDeps>) {
  await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
  await fireEvent.press(await screen.findByTestId('cn-send'));
  await enterCode('current');
  await screen.findByTestId('cn-new');
}
async function sendNew(number = '9812345678') {
  await fireEvent.changeText(screen.getByTestId('cn-new-number'), number);
  await fireEvent.press(screen.getByTestId('cn-new-send'));
}

describe('Change number (P01)', () => {
  it('current number code → new number → code → confirm → done (AT-P01-01)', async () => {
    const { deps, client } = change();
    await toNewNumber(deps);
    expect(deps.recheck).toHaveBeenCalledWith('Confirm it’s you to change your number');
    expect(client.startChange).toHaveBeenCalledWith({ installId: expect.any(String), channel: 'WHATSAPP' });
    expect(client.verifyCurrent).toHaveBeenCalledWith({ requestId: 'req-1', code: '123456' });
    await sendNew();
    expect(client.requestNewNumber).toHaveBeenCalledWith({ newPhone: '+919812345678', installId: expect.any(String), channel: 'WHATSAPP', changeToken: 'ct' });
    expect(await screen.findByText('Sent to your new number +91 ••••• •5678')).toBeTruthy();
    await enterCode('new');
    // The code is not checked until Change Number: nothing has changed yet.
    expect(await screen.findByTestId('cn-confirm')).toBeTruthy();
    expect(client.confirmChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('cn-confirm-main'));
    await waitFor(() => expect(client.confirmChange).toHaveBeenCalledWith({ requestId: 'req-2', code: '123456', changeToken: 'ct' }));
    expect(deps.updatePhone).toHaveBeenCalledWith('+919812345678');
    expect(await screen.findByTestId('cn-done')).toHaveTextContent(/Your number is now \+91 98123 45678\. Other phones have been signed out\./);
    // The current-number path used no recovery code, so no new one is made.
    expect(client.makeRecoveryCode).not.toHaveBeenCalled();
  });

  it('never sends a patientProfileId', async () => {
    const { deps, client } = change();
    await toNewNumber(deps);
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-main'));
    await screen.findByTestId('cn-done');
    for (const fn of Object.values(client)) {
      for (const call of (fn as ReturnType<typeof vi.fn>).mock.calls) expect(JSON.stringify(call)).not.toMatch(/patientProfileId/);
    }
  });

  it('the phone check cancelled leaves the flow (C0)', async () => {
    const { deps, client } = change({}, async () => 'cancelled');
    const exit = vi.fn();
    await render(<ChangeNumberFlow deps={deps} onExit={exit} />);
    await waitFor(() => expect(exit).toHaveBeenCalled());
    expect(client.startChange).not.toHaveBeenCalled();
  });

  it('a phone with no screen lock skips C0 and shows the tip', async () => {
    const { deps } = change({}, async () => 'noLock');
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    expect(await screen.findByTestId('cn-no-lock-tip')).toBeTruthy();
  });

  it('wrong current-number code shows the attempts left', async () => {
    const { deps } = change({ verifyCurrent: vi.fn(async () => { throw new PhoneAuthError('WRONG_CODE', 400, { attemptsLeft: 2 }); }) as never });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-send'));
    await enterCode('current');
    expect(await screen.findByTestId('s02-wrong')).toHaveTextContent(/2 attempts left/);
  });

  it('Don’t have this number → recovery code → new number → confirm → a new recovery code before Done (AT-P01-02)', async () => {
    const { deps, client } = change({ confirmChange: vi.fn(async () => ({ phone: '+919812345678', otherDevicesSignedOut: 1, recoveryCodeUsed: true, recoveryCode: CODE })) as never });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-dont-have'));
    await fireEvent.press(screen.getByTestId('cn-use-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'k7qf29xdm4pn8rwc');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await waitFor(() => expect(client.verifyCurrent).toHaveBeenCalledWith({ recoveryCode: 'K7QF-29XD-M4PN-8RWC', installId: expect.any(String) }));
    await screen.findByTestId('cn-new');
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-main'));
    // Save your new recovery code comes before Done, and has no back.
    expect(await screen.findByTestId('a02-code')).toHaveTextContent(CODE);
    expect(screen.queryByTestId('a02-back')).toBeNull();
    expect(screen.queryByTestId('cn-done')).toBeNull();
    await fireEvent.press(screen.getByTestId('a02-saved'));
    await fireEvent.press(screen.getByTestId('a02-continue'));
    await waitFor(() => expect(client.confirmRecoveryCode).toHaveBeenCalled());
    expect(await screen.findByTestId('cn-done')).toBeTruthy();
    // The new code came in the confirm reply: POST /auth/recovery-code would have replaced it.
    expect((client as unknown as { makeRecoveryCode: ReturnType<typeof vi.fn> }).makeRecoveryCode).not.toHaveBeenCalled();
  });

  it('a change token that ran out sends the person back to the start, nothing changed', async () => {
    const { deps } = change({ confirmChange: vi.fn(async () => { throw new PhoneAuthError('CHANGE_TOKEN_EXPIRED', 410); }) as never });
    await toNewNumber(deps);
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-main'));
    expect(await screen.findByTestId('cn-expired')).toHaveTextContent(/Your number hasn’t changed/);
    expect(await screen.findByTestId('cn-send')).toBeTruthy();
    expect(deps.updatePhone).not.toHaveBeenCalled();
  });

  it('PHONE_IN_USE comes at Change Number and returns to the number field', async () => {
    const { deps } = change({ confirmChange: vi.fn(async () => { throw new PhoneAuthError('PHONE_IN_USE', 409); }) as never });
    await toNewNumber(deps);
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-main'));
    expect(await screen.findByTestId('cn-new-number-error')).toHaveTextContent('This number can’t be used. Try another number or contact support.');
  });

  it('NO_RECOVERY_CODE on the recovery entry leads to Can’t change', async () => {
    const { deps } = change({ verifyCurrent: vi.fn(async () => { throw new PhoneAuthError('NO_RECOVERY_CODE', 409); }) as never });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-dont-have'));
    await fireEvent.press(screen.getByTestId('cn-use-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('cn-cant')).toBeTruthy();
  });

  it('H1: a recovery code made in the last 24 hours (409 RECOVERY_CODE_TOO_NEW) says so in plain words', async () => {
    const { deps } = change({ verifyCurrent: vi.fn(async () => { throw new PhoneAuthError('RECOVERY_CODE_TOO_NEW', 409); }) as never });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-dont-have'));
    await fireEvent.press(screen.getByTestId('cn-use-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('a02-error')).toHaveTextContent(/less than 24 hours old, so it can’t be used yet/);
  });

  it('a wrong recovery code says so with the tries left; too many says locked', async () => {
    let n = 0;
    const { deps } = change({
      verifyCurrent: vi.fn(async () => {
        if (n++ === 0) throw new PhoneAuthError('WRONG_RECOVERY_CODE', 400, { attemptsLeft: 2 });
        throw new PhoneAuthError('LOCKED', 429, { retryAfterSeconds: 1800 });
      }) as never,
    });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-dont-have'));
    await fireEvent.press(screen.getByTestId('cn-use-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('a02-error')).toHaveTextContent('That recovery code isn’t right. 2 tries left.');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await waitFor(() => expect(screen.getByTestId('a02-error')).toHaveTextContent('Too many tries. Try again in 30 minutes. Your number hasn’t changed.'));
  });

  it('I don’t have my recovery code leads to Can’t change (AT-P01-03); an account with no code goes there directly', async () => {
    const { deps } = change();
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await fireEvent.press(await screen.findByTestId('cn-dont-have'));
    await fireEvent.press(screen.getByTestId('cn-use-recovery'));
    await fireEvent.press(screen.getByTestId('a02-no-code'));
    expect(await screen.findByTestId('cn-cant')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cn-cant-support'));
    expect(deps.openSupport).toHaveBeenCalled();
  });
  it('no recovery code on the account: Don’t have this number? goes straight to Can’t change', async () => {
    const { deps } = change({}, async () => 'ok', { hasRecoveryCode: false });
    await render(<ChangeNumberFlow deps={deps} onExit={onExit} />);
    await screen.findByTestId('cn-dont-have');
    await waitFor(() => expect(deps.client!.account).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 10));
    await fireEvent.press(screen.getByTestId('cn-dont-have'));
    expect(await screen.findByTestId('cn-cant')).toBeTruthy();
  });

  it('the same number is refused without a call (AT-P01-04)', async () => {
    const { deps, client } = change();
    await toNewNumber(deps);
    await sendNew('9876543210');
    expect(await screen.findByTestId('cn-new-number-error')).toHaveTextContent('That’s already your number.');
    expect(client.requestNewNumber).not.toHaveBeenCalled();
  });

  it('a number in use says nothing about an account (AT-P01-05)', async () => {
    const { deps } = change({ requestNewNumber: vi.fn(async () => { throw new PhoneAuthError('PHONE_IN_USE', 409); }) as never });
    await toNewNumber(deps);
    await sendNew();
    expect(await screen.findByTestId('cn-new-number-error')).toHaveTextContent('This number can’t be used. Try another number or contact support.');
  });

  it('a new number with no WhatsApp keeps Send Code off until it changes', async () => {
    const { deps } = change({ requestNewNumber: vi.fn(async () => { throw new PhoneAuthError('WHATSAPP_UNAVAILABLE', 422, {}); }) as never });
    await toNewNumber(deps);
    await sendNew();
    expect(await screen.findByTestId('cn-new-no-whatsapp')).toBeTruthy();
    expect(screen.getByTestId('cn-new-send').props.accessibilityState?.disabled).toBe(true);
  });

  it('a country the server does not serve gets the calm note', async () => {
    const { deps } = change({ requestNewNumber: vi.fn(async () => { throw new PhoneAuthError('COUNTRY_NOT_SUPPORTED', 422); }) as never });
    await toNewNumber(deps);
    await sendNew();
    expect(await screen.findByTestId('cn-new-country-unsupported')).toBeTruthy();
  });

  it('Cancel on Confirm changes nothing and says so (v1.3)', async () => {
    const exit = vi.fn();
    const { deps, client } = change();
    await render(<ChangeNumberFlow deps={deps} onExit={exit} />);
    await fireEvent.press(await screen.findByTestId('cn-send'));
    await enterCode('current');
    await screen.findByTestId('cn-new');
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-cancel'));
    expect(await screen.findByTestId('cn-confirm-toast-message')).toHaveTextContent('Your number hasn’t changed.');
    await waitFor(() => expect(exit).toHaveBeenCalled());
    expect(client.confirmChange).not.toHaveBeenCalled();
    expect(deps.updatePhone).not.toHaveBeenCalled();
  });

  it('a wrong code found at Change Number returns to the code page (AT-P01-06 path)', async () => {
    const { deps } = change({ confirmChange: vi.fn(async () => { throw new PhoneAuthError('WRONG_CODE', 400, { attemptsLeft: 1 }); }) as never });
    await toNewNumber(deps);
    await sendNew();
    await enterCode('new');
    await fireEvent.press(await screen.findByTestId('cn-confirm-main'));
    expect(await screen.findByTestId('s02-wrong')).toHaveTextContent(/1 attempt left/);
    expect(deps.updatePhone).not.toHaveBeenCalled();
  });

  it('Wrong number? Change it returns to the new-number field', async () => {
    const { deps } = change();
    await toNewNumber(deps);
    await sendNew();
    await fireEvent.press(await screen.findByTestId('s02-change-number'));
    expect(await screen.findByTestId('cn-new')).toBeTruthy();
  });
});

// ---- Recover (P02) and A03 sign-out of other phones, through the sign-in flow -------------------------

const SIGNED_IN = { status: 'SIGNED_IN' as const, isNewUser: false, profileComplete: true, accessToken: 'a', refreshToken: 'r', expiresAt: NOW.getTime() + 900_000, deviceId: 'd', recoveryCodeUsed: true as const };
const MOVED = { ...SIGNED_IN, recoveryCode: 'W3MK-77QD-R8TB-4HNV' };

function signin(recover: Record<string, unknown> = {}, over: Record<string, unknown> = {}, security: Record<string, unknown> = {}) {
  let session: Record<string, unknown> | null = null;
  const client = {
    requestCode: vi.fn(async () => sent()),
    delivery: vi.fn(async () => ({ delivery: 'DELIVERED' as const })),
    verify: vi.fn(async () => ({ status: 'SIGNED_IN' as const, isNewUser: false, profileComplete: true, accessToken: 'a', refreshToken: 'r', expiresAt: NOW.getTime() + 900_000, deviceId: 'd' })),
    secondFactor: vi.fn(async () => SIGNED_IN),
    me: vi.fn(async () => ({ userId: 'u1', patientProfileId: 'p1', phone: '+919812345678', profileComplete: true })),
    account: vi.fn(),
    saveAccount: vi.fn(),
    createRecoveryCode: vi.fn(async () => CODE),
    confirmRecoveryCode: vi.fn(async () => {}),
    ...over,
  };
  const auth = {
    signInWithPhone: vi.fn(async (s: Record<string, unknown>) => { session = { ...s, kind: 'phone' }; return session as never; }),
    markProfileComplete: vi.fn(async () => {}),
    finishOnboarding: vi.fn(async () => {}),
    getSession: vi.fn(() => session as never),
    logout: vi.fn(async () => {}),
  };
  const recoverClient = {
    recoverStart: vi.fn(async () => ({ recoveryToken: 'rt', expiresInSeconds: 600 })),
    recoverRequest: vi.fn(async () => sent({ requestId: 'req-9' })),
    recoverConfirm: vi.fn(async () => MOVED),
    deliveryOf: vi.fn(async () => ({ delivery: 'DELIVERED' as const })),
    ...recover,
  };
  const secClient = { devices: vi.fn(async () => [THIS, PIXEL, WEB]), signOutDevice: vi.fn(async () => {}), ...security };
  const deps: Partial<SigninDeps> = {
    client: client as never,
    auth: auth as never,
    installId: async () => '00000000-0000-4000-8000-000000000001',
    readClipboard: async () => 'Your Ayoreni code is 123 456.',
    writeClipboard: vi.fn(async () => true),
    openSupport: vi.fn(),
    setAppLock: vi.fn(async () => {}),
    now: () => NOW.getTime(),
    pollMs: 20,
    recover: { client: recoverClient as never, installId: async () => '00000000-0000-4000-8000-000000000001', openSupport: vi.fn(), pollMs: 20, exitDelayMs: 300, readClipboard: async () => 'Your Ayoreni code is 123 456.' },
    security: secClient as never,
  };
  return { deps, client, auth, recoverClient, secClient };
}

async function toRecover(deps: Partial<SigninDeps>) {
  await render(<SigninFlow deps={deps} />);
  await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
  await fireEvent.press(screen.getByTestId('s01-terms'));
  await fireEvent.press(screen.getByTestId('s01-continue'));
  await screen.findByTestId('s02');
  await fireEvent.press(screen.getByTestId('s02-recover'));
  await screen.findByTestId('a02-enter');
}

describe('Recover your account (P02)', () => {
  it('S02 offers the link to every number, always', async () => {
    const { deps } = signin();
    await render(<SigninFlow deps={deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    expect(await screen.findByTestId('s02-recover')).toHaveProp('accessibilityLabel', 'Recover your account');
  });

  it('recovery code → new number → code → Move Account → new code → app lock offer → done (AT-P02-01)', async () => {
    const { deps, recoverClient, auth, client } = signin();
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'k7qf29xdm4pn8rwc');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    // The OLD number from S01 and the recovery code, nothing else.
    await waitFor(() => expect(recoverClient.recoverStart).toHaveBeenCalledWith({ phone: '+919876543210', recoveryCode: 'K7QF-29XD-M4PN-8RWC', installId: expect.any(String) }));
    await fireEvent.changeText(await screen.findByTestId('rec-new-number'), '9812345678');
    await fireEvent.press(screen.getByTestId('rec-new-send'));
    await waitFor(() => expect(recoverClient.recoverRequest).toHaveBeenCalledWith({ recoveryToken: 'rt', newPhone: '+919812345678', installId: expect.any(String), channel: 'WHATSAPP' }));
    await fireEvent.changeText(await screen.findByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    expect(await screen.findByTestId('rec-confirm')).toBeTruthy();
    expect(recoverClient.recoverConfirm).not.toHaveBeenCalled();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('rec-confirm-main'));
    await waitFor(() => expect(recoverClient.recoverConfirm).toHaveBeenCalledWith(expect.objectContaining({ recoveryToken: 'rt', requestId: 'req-9', code: '123456' })));
    // Signed in on the new number; the used code is replaced before anything else.
    await waitFor(() => expect(auth.signInWithPhone).toHaveBeenCalled());
    // The move's own reply carries the new code; POST /auth/recovery-code would replace it.
    expect(await screen.findByTestId('a02-code')).toHaveTextContent('W3MK-77QD-R8TB-4HNV');
    expect(client.createRecoveryCode).not.toHaveBeenCalled();
    expect(screen.queryByTestId('a02-back')).toBeNull();
    await fireEvent.press(screen.getByTestId('a02-saved'));
    await fireEvent.press(screen.getByTestId('a02-continue'));
    await waitFor(() => expect(client.confirmRecoveryCode).toHaveBeenCalledWith('a'));
    // A01 comes after the new code, then the app opens. No sign-out-other-phones step here.
    await fireEvent.press(await screen.findByTestId('a01-not-now'));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalled());
  });

  it('a wrong code, an unknown number and no account all give the one message (AT-P02-02/03)', async () => {
    const { deps } = signin({ recoverStart: vi.fn(async () => { throw new PhoneAuthError('RECOVERY_NO_MATCH', 400); }) });
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('a02-error')).toHaveTextContent('This recovery code doesn’t match. A recovery code is required to recover your account. Check the number you entered and your recovery code.');
    await fireEvent.press(screen.getByTestId('rec-support'));
  });

  it('five wrong tries: locked for 30 minutes (AT-P02-04)', async () => {
    const { deps } = signin({ recoverStart: vi.fn(async () => { throw new PhoneAuthError('LOCKED', 429, { retryAfterSeconds: 1800 }); }) });
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('a02-error')).toHaveTextContent('Too many tries. Try again in 30 minutes.');
  });

  it('I don’t have my recovery code → We can’t recover your account; Create a New Account starts again', async () => {
    const { deps } = signin();
    await toRecover(deps);
    await fireEvent.press(screen.getByTestId('a02-no-code'));
    expect(await screen.findByTestId('rec-cant')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rec-create-new'));
    expect(await screen.findByTestId('s01')).toBeTruthy();
  });

  it('PHONE_IN_USE shows at Move Account and returns to the number field; an expired token starts again from R1', async () => {
    let n = 0;
    const { deps } = signin({ recoverConfirm: vi.fn(async () => { throw new PhoneAuthError(n++ === 0 ? 'PHONE_IN_USE' : 'RECOVERY_EXPIRED', n === 1 ? 409 : 410); }) });
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await fireEvent.changeText(await screen.findByTestId('rec-new-number'), '9812345678');
    await fireEvent.press(screen.getByTestId('rec-new-send'));
    await fireEvent.changeText(await screen.findByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await fireEvent.press(await screen.findByTestId('rec-confirm-main'));
    expect(await screen.findByTestId('rec-new-number-error')).toHaveTextContent(/This number can’t be used\./);
    await fireEvent.press(screen.getByTestId('rec-new-send'));
    await fireEvent.changeText(await screen.findByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await fireEvent.press(await screen.findByTestId('rec-confirm-main'));
    expect(await screen.findByTestId('a02-error')).toHaveTextContent('This has timed out. Start again.');
  });

  it('Cancel at Move Account changes nothing (AT-P02-05)', async () => {
    const { deps, recoverClient, auth } = signin();
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await fireEvent.changeText(await screen.findByTestId('rec-new-number'), '9812345678');
    await fireEvent.press(screen.getByTestId('rec-new-send'));
    await fireEvent.changeText(await screen.findByTestId('s02-code'), '123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await fireEvent.press(await screen.findByTestId('rec-confirm-cancel', {}, { timeout: 5000 }));
    expect(await screen.findByTestId('rec-confirm-toast-message', {}, { timeout: 5000 })).toHaveTextContent('Your account hasn’t changed.');
    await screen.findByTestId('s02');
    expect(recoverClient.recoverConfirm).not.toHaveBeenCalled();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
  });

  it('the new number cannot be the old one', async () => {
    const { deps, recoverClient } = signin();
    await toRecover(deps);
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await fireEvent.changeText(await screen.findByTestId('rec-new-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('rec-new-send'));
    expect(await screen.findByTestId('rec-new-number-error')).toHaveTextContent('That’s already the number on your account.');
    expect(recoverClient.recoverRequest).not.toHaveBeenCalled();
  });

  it('Back from the recovery page returns to S02', async () => {
    const { deps } = signin();
    await toRecover(deps);
    await fireEvent.press(screen.getByTestId('a02-back'));
    expect(await screen.findByTestId('s02')).toBeTruthy();
  });
});

describe('After a new-phone sign-in (A03 → A02 → sign out phones you don’t have)', () => {
  async function toNewCode(deps: Partial<SigninDeps>, client: { verify: unknown }) {
    (client.verify as ReturnType<typeof vi.fn>).mockResolvedValue({ status: 'SECOND_FACTOR_REQUIRED', needsSecondFactor: true, secondFactorToken: 'sf', methods: ['RECOVERY_CODE'], expiresInSeconds: 600, withoutCode: 'RECORDS_HIDDEN' });
    await render(<SigninFlow deps={deps} />);
    await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
    await fireEvent.press(screen.getByTestId('s01-terms'));
    await fireEvent.press(screen.getByTestId('s01-continue'));
    await fireEvent.press(await screen.findByTestId('s02-paste'));
    await fireEvent.press(await screen.findByTestId('a03-recovery'));
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'K7QF29XDM4PN8RWC');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    await fireEvent.press(await screen.findByTestId('a02-set-up'));
    await fireEvent.press(await screen.findByTestId('a02-saved'));
    await fireEvent.press(screen.getByTestId('a02-continue'));
  }

  it('lists the other phones, each with Sign Out and a confirm; Done returns to Today (AT-PR4-17)', async () => {
    const { deps, client, secClient, auth } = signin();
    await toNewCode(deps, client);
    expect(await screen.findByTestId('a03-others')).toBeTruthy();
    expect(screen.queryByTestId('a03-other-d1')).toBeNull();
    await fireEvent.press(screen.getByTestId('a03-other-d2-sign-out'));
    await fireEvent.press(screen.getByTestId('a03-others-sheet-risk'));
    await waitFor(() => expect(secClient.signOutDevice).toHaveBeenCalledWith('d2'));
    expect(await screen.findByTestId('a03-other-d2-out')).toHaveTextContent('Signed out');
    await fireEvent.press(screen.getByTestId('a03-others-done'));
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalled());
  });

  it('with no other phones, the step is skipped', async () => {
    const { deps, client, auth } = signin({}, {}, { devices: vi.fn(async () => [THIS]) });
    await toNewCode(deps, client);
    await waitFor(() => expect(auth.finishOnboarding).toHaveBeenCalled());
    expect(screen.queryByTestId('a03-others')).toBeNull();
  });

  it('the server is told the code was saved before the app moves on', async () => {
    const { deps, client } = signin();
    await toNewCode(deps, client);
    await waitFor(() => expect(client.confirmRecoveryCode).toHaveBeenCalledWith('a'));
  });
});
