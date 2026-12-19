// Every Phase v2-2 T7 state in the specs (PR-04, P01, P02, A02, A03), drawn through the dev preview
// with fixed synthetic props. Render tests check what shows, not layout (screens.mjs does the look).
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { SigninPreview } from '../../features/dev-preview/SigninPreview';

async function show(state: string) {
  await render(<SigninPreview state={state} theme="light" />);
}
const text = (id: string) => screen.getByTestId(id);

describe('PR-04 Screen A: Privacy & Security', () => {
  it('all good: four rows with values as subtitles, and the data link', async () => {
    await show('ps-home');
    expect(text('ps-row-lock-subtitle')).toHaveTextContent('On · Face ID');
    expect(text('ps-row-phone-subtitle')).toHaveTextContent('+91 ••••• 43210');
    expect(text('ps-row-recovery-subtitle')).toHaveTextContent('Made 21 Nov');
    expect(text('ps-row-phones-subtitle')).toHaveTextContent('This phone and 2 others');
    expect(screen.getByText('Download or delete your data')).toBeTruthy();
  });
  it('no recovery code, used up and not confirmed read as warnings in words', async () => {
    await show('ps-home-no-code');
    expect(text('ps-row-recovery')).toHaveProp('accessibilityLabel', 'Recovery code, Not set up');
    await screen.unmount();
    await show('ps-home-used');
    expect(text('ps-row-recovery-subtitle')).toHaveTextContent('Used on 3 Dec · make a new one');
    await screen.unmount();
    await show('ps-home-unconfirmed');
    expect(text('ps-row-recovery-subtitle')).toHaveTextContent('Not confirmed as saved');
  });
  it('app lock off, and only this phone', async () => {
    await show('ps-home-lock-off');
    expect(text('ps-row-lock-subtitle')).toHaveTextContent('Off');
    expect(text('ps-row-phones-subtitle')).toHaveTextContent('Only this phone');
  });
  it('a load failure says so and offers Try Again', async () => {
    await show('ps-home-failed');
    expect(text('ps-load-failed')).toBeTruthy();
    expect(text('ps-retry')).toBeTruthy();
  });
});

describe('PR-04 Screen B: App lock', () => {
  it('on and off', async () => {
    await show('ps-lock-on');
    expect(text('ps-lock-switch').props.value).toBe(true);
    await screen.unmount();
    await show('ps-lock-off');
    expect(text('ps-lock-switch').props.value).toBe(false);
  });
  it('turn-off sheet: Keep On is the main button, Turn Off the red text', async () => {
    await show('ps-lock-confirm-off');
    expect(screen.getByText('Turn off app lock?')).toBeTruthy();
    expect(screen.getByText('Anyone who picks up this phone can open your health records.')).toBeTruthy();
    expect(text('ps-lock-off-sheet-main')).toHaveProp('accessibilityLabel', 'Keep On');
    expect(text('ps-lock-off-sheet-risk')).toHaveProp('accessibilityLabel', 'Turn Off');
  });
  it('a phone with no screen lock: switch disabled, Open Phone Settings', async () => {
    await show('ps-lock-no-screen-lock');
    expect(text('ps-lock-switch').props.disabled).toBe(true);
    expect(text('ps-lock-no-screen-lock')).toHaveTextContent(/Set up a screen lock on your phone first\./);
    expect(text('ps-lock-open-settings')).toBeTruthy();
  });
  it('screen lock removed: the one-time sheet', async () => {
    await show('ps-lock-removed');
    expect(screen.getByText('App lock is off')).toBeTruthy();
    expect(screen.getByText(/no longer has a screen lock/)).toBeTruthy();
  });
  it('names no platform on the screen', async () => {
    await show('ps-lock-on');
    expect(screen.queryByText(/android|ios|iphone/i)).toBeNull();
  });
});

describe('PR-04 Screen C: Recovery code', () => {
  it('set up: made date and a quiet Make a New Code', async () => {
    await show('ps-recovery-set');
    expect(text('ps-recovery-made')).toHaveTextContent('Made on 21 Nov 2026.');
    expect(screen.getByText(/Ayoreni can’t show your code again/)).toBeTruthy();
    expect(text('ps-recovery-make')).toHaveProp('accessibilityLabel', 'Make a New Code');
  });
  it('not set up, used up and not confirmed show their amber cards', async () => {
    await show('ps-recovery-none');
    expect(text('ps-recovery-none')).toHaveTextContent(/You don’t have a recovery code\./);
    expect(text('ps-recovery-make')).toHaveProp('accessibilityLabel', 'Set Up Recovery Code');
    await screen.unmount();
    await show('ps-recovery-used');
    expect(text('ps-recovery-used')).toHaveTextContent('You used your recovery code on 3 Dec. Make a new one so you can recover your account again.');
    await screen.unmount();
    await show('ps-recovery-unconfirmed');
    expect(text('ps-recovery-unconfirmed')).toHaveTextContent(/didn’t confirm you saved it/);
  });
  it('the new-code confirm sheet', async () => {
    await show('ps-recovery-sheet');
    expect(screen.getByText('Make a new code?')).toBeTruthy();
    expect(screen.getByText(/Your current code will stop working/)).toBeTruthy();
    expect(text('ps-recovery-sheet-risk')).toHaveProp('accessibilityLabel', 'Make New Code');
  });
  it('offline: the standard error and Try Again', async () => {
    await show('ps-recovery-offline');
    expect(text('ps-recovery-offline')).toHaveTextContent('Couldn’t connect. Check your connection and try again.');
  });
  it('A02 from here has no back and no close; Continue waits for the tick', async () => {
    await show('ps-recovery-new');
    expect(screen.queryByTestId('a02-back')).toBeNull();
    expect(text('a02-continue').props.accessibilityState?.disabled).toBe(true);
    expect(text('a02-code')).toHaveTextContent('K7QF-29XD-M4PN-8RWC');
    expect(screen.getByText(/Here’s your new recovery code\. Any code shown before no longer works/)).toBeTruthy();
  });
  it('ticked: Continue is on', async () => {
    await show('ps-recovery-new-saved');
    expect(text('a02-continue').props.accessibilityState?.disabled).toBe(false);
  });
});

describe('PR-04 Screen D: Signed-in phones', () => {
  it('lists models, "This phone", Web browser with a globe, and the Lost a phone line', async () => {
    await show('ps-phones');
    expect(text('dev-lost')).toHaveTextContent('Lost a phone? Sign it out here, then make a new recovery code.');
    expect(text('dev-row-d1')).toHaveProp('accessibilityLabel', 'iPhone 15, This phone');
    expect(text('dev-row-d2')).toHaveProp('accessibilityLabel', 'Pixel 7, Last used 2 Dec');
    expect(text('dev-row-d3')).toHaveProp('accessibilityLabel', 'Web browser, Last used 1 Dec');
    expect(text('dev-sign-out-all')).toBeTruthy();
  });
  it('this phone is not tappable', async () => {
    await show('ps-phones');
    expect(text('dev-row-d1').props.accessibilityRole).not.toBe('button');
    expect(text('dev-row-d2').props.accessibilityRole).toBe('button');
  });
  it('only this phone: no Sign Out All button', async () => {
    await show('ps-phones-only-this');
    expect(screen.queryByTestId('dev-sign-out-all')).toBeNull();
  });
  it('the other phone sheet names the phone on its button (AT-PR4-19)', async () => {
    await show('ps-phones-sheet');
    expect(text('dev-sheet-risk')).toHaveProp('accessibilityLabel', 'Sign Out Pixel 7');
    expect(screen.getByText('Signed in 16 Nov · Last used 2 Dec')).toBeTruthy();
  });
  it('confirm one and confirm all', async () => {
    await show('ps-phones-confirm-one');
    expect(screen.getByText('Sign out Pixel 7?')).toBeTruthy();
    expect(screen.getByText('Anyone using Pixel 7 will need to sign in again.')).toBeTruthy();
    await screen.unmount();
    await show('ps-phones-confirm-all');
    expect(screen.getByText('Sign out 2 other phones?')).toBeTruthy();
    expect(screen.getByText('Pixel 7 and Web browser will need to sign in again.')).toBeTruthy();
  });
  it('offline and a cancelled re-check', async () => {
    await show('ps-phones-offline');
    expect(text('dev-offline')).toHaveTextContent('Can’t load phones while offline.');
    await screen.unmount();
    await show('ps-phones-cancelled');
    expect(text('dev-note')).toHaveTextContent('We couldn’t confirm it’s you, so nothing changed.');
  });
});

describe('A03 after a new-phone sign-in', () => {
  it('lists the other phones with a Sign Out each, and Done', async () => {
    await show('a03-others');
    expect(screen.getByText('Sign out phones you don’t have?')).toBeTruthy();
    expect(text('a03-other-d2-sign-out')).toHaveProp('accessibilityLabel', 'Sign out Pixel 7');
    expect(text('a03-others-done')).toBeTruthy();
  });
  it('a signed-out row says Signed out', async () => {
    await show('a03-others-signed-out');
    expect(text('a03-other-d2-out')).toHaveTextContent('Signed out');
    expect(screen.queryByTestId('a03-other-d2-sign-out')).toBeNull();
    expect(text('a03-other-d3-sign-out')).toBeTruthy();
  });
});

describe('P01 Change phone number', () => {
  it('C1: step label, masked number, Send Code and Don’t have this number? before sending', async () => {
    await show('cn-verify');
    expect(text('cn-step')).toHaveTextContent('Step 1 of 3 · Verify it’s you');
    expect(text('cn-masked')).toHaveTextContent('+91 ••••• 43210');
    expect(text('cn-send')).toBeTruthy();
    expect(text('cn-dont-have')).toHaveProp('accessibilityLabel', 'Don’t have this number?');
  });
  it('C1 without a phone screen lock shows the tip', async () => {
    await show('cn-verify-no-lock');
    expect(text('cn-no-lock-tip')).toHaveTextContent('Add a screen lock to your phone to keep Ayoreni safer.');
  });
  it('C1 send failed', async () => {
    await show('cn-verify-failed');
    expect(text('cn-failed')).toBeTruthy();
  });
  it('the current-number code page says which number, has the link under the boxes and no Change number link', async () => {
    await show('cn-code-current');
    expect(screen.getByText('Sent to your current number +91 ••••• 43210')).toBeTruthy();
    expect(text('cn-dont-have-2')).toBeTruthy();
    expect(screen.queryByTestId('s02-change-number')).toBeNull();
    expect(text('s02-paste')).toBeTruthy();
    // 36-tall pill: its slop makes the touch target at least 48 (accessibility pass, Phase 11 T3).
    const slop = screen.getByTestId('s02-paste').props.hitSlop ?? {};
    expect(36 + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(48);
  });
  it('a wrong code', async () => {
    await show('cn-code-current-wrong');
    expect(text('s02-wrong')).toBeTruthy();
  });
  it('C1b: only the recovery code, then its entry with I don’t have my recovery code', async () => {
    await show('cn-other');
    expect(text('cn-use-recovery')).toBeTruthy();
    await screen.unmount();
    await show('cn-recovery');
    expect(text('a02-no-code')).toHaveProp('accessibilityLabel', 'I don’t have my recovery code');
    expect(text('a02-step')).toHaveTextContent('Step 1 of 3 · Verify it’s you');
  });
  it('recovery code wrong and locked', async () => {
    await show('cn-recovery-wrong');
    expect(text('a02-error')).toHaveTextContent('That recovery code isn’t right. 2 tries left.');
    await screen.unmount();
    await show('cn-recovery-locked');
    expect(text('a02-error')).toHaveTextContent('Too many tries. Try again in 30 minutes. Your number hasn’t changed.');
  });
  it('C1c: can’t change, with the reassurance and Contact Support', async () => {
    await show('cn-cant');
    expect(screen.getByText('We can’t change your number without your current number or your recovery code.')).toBeTruthy();
    expect(text('cn-cant-reassure')).toHaveTextContent('You can keep using Ayoreni on this phone. Your number hasn’t changed.');
    expect(text('cn-cant-support')).toBeTruthy();
    expect(text('cn-cant-back')).toBeTruthy();
  });
  it('C2: new number, with its errors', async () => {
    await show('cn-new');
    expect(text('cn-new-step')).toHaveTextContent('Step 2 of 3 · New number');
    await screen.unmount();
    await show('cn-new-same');
    expect(text('cn-new-number-error')).toHaveTextContent('That’s already your number.');
    await screen.unmount();
    await show('cn-new-in-use');
    expect(text('cn-new-number-error')).toHaveTextContent('This number can’t be used. Try another number or contact support.');
    await screen.unmount();
    await show('cn-new-no-whatsapp');
    expect(text('cn-new-no-whatsapp')).toHaveTextContent(/We send codes on WhatsApp only for now/);
    expect(text('cn-new-send').props.accessibilityState?.disabled).toBe(true);
    await screen.unmount();
    await show('cn-new-country');
    expect(text('cn-new-country-unsupported')).toHaveTextContent('Ayoreni isn’t available for numbers from this country yet.');
  });
  it('the new-number code page: Sent to your new number, Wrong number? Change it', async () => {
    await show('cn-code-new');
    expect(screen.getByText('Sent to your new number +91 98765 43210')).toBeTruthy();
    expect(text('s02-change-number')).toHaveProp('accessibilityLabel', 'Wrong number? Change it');
    await screen.unmount();
    await show('cn-code-new-locked');
    expect(text('s02-locked')).toBeTruthy();
  });
  it('C3: confirm says nothing changes until Change Number; Cancel shows the toast text', async () => {
    await show('cn-confirm');
    // A-P01-01: a From / To card and an amber note, in place of the one sentence and the blue note.
    expect(text('cn-confirm-note')).toHaveTextContent('Other phones will be signed out. Nothing changes until you tap Change Number.');
    expect(text('cn-confirm-from-to')).toHaveTextContent('From+91 ••••• •3210To+91 98••• ••210');
    expect(text('cn-confirm-main')).toHaveProp('accessibilityLabel', 'Change Number');
    await screen.unmount();
    await show('cn-confirm-cancelled');
    expect(text('cn-confirm-toast-message')).toHaveTextContent('Your number hasn’t changed.');
  });
  it('C4: done', async () => {
    await show('cn-done');
    expect(screen.getByText('Your number is now +91 98765 43210. Other phones have been signed out.')).toBeTruthy();
  });
});

describe('P02 Recover your account', () => {
  it('S02 shows one small Recover your account link, always', async () => {
    await show('s02-recover-link');
    expect(text('s02-recover')).toHaveProp('accessibilityLabel', 'Recover your account');
  });
  it('R1: recovery code entry with Paste', async () => {
    await show('rec-code');
    expect(screen.getByText('Enter your recovery code.')).toBeTruthy();
    expect(text('a02-submit')).toHaveProp('accessibilityLabel', 'Verify');
    expect(text('a02-no-code')).toHaveProp('accessibilityLabel', 'I don’t have my recovery code');
  });
  it('R1 no match: the one message and Contact Support; too many tries', async () => {
    await show('rec-no-match');
    expect(text('a02-error')).toHaveTextContent('This recovery code doesn’t match. A recovery code is required to recover your account. Check the number you entered and your recovery code.');
    expect(text('rec-support')).toBeTruthy();
    await screen.unmount();
    await show('rec-locked');
    expect(text('a02-error')).toHaveTextContent('Too many tries. Try again in 30 minutes.');
  });
  it('We can’t recover your account: Create a New Account, Cancel, Contact Support', async () => {
    await show('rec-cant');
    expect(screen.getByText(/no one — including our support team — can recover an account/)).toBeTruthy();
    expect(text('rec-create-new')).toBeTruthy();
    expect(text('rec-cant-cancel')).toBeTruthy();
    expect(text('rec-cant-support')).toBeTruthy();
  });
  it('R2: new number, same-number message, code page titled Recover your account', async () => {
    await show('rec-new');
    expect(text('rec-new-send')).toHaveProp('accessibilityLabel', 'Verify');
    await screen.unmount();
    await show('rec-new-same');
    expect(text('rec-new-number-error')).toHaveTextContent('That’s already the number on your account.');
    await screen.unmount();
    await show('rec-code-new');
    expect(screen.getByText('Sent to your new number +91 98765 43210')).toBeTruthy();
    expect(screen.getByText('Recover your account')).toBeTruthy();
  });
  it('R3: Move Account', async () => {
    await show('rec-confirm');
    expect(screen.getByText('Move your account to +91 98••• ••210? Other phones will be signed out.')).toBeTruthy();
    expect(text('rec-confirm-note')).toHaveTextContent('Nothing changes until you tap Move Account.');
    expect(text('rec-confirm-main')).toHaveProp('accessibilityLabel', 'Move Account');
  });
});

describe('T7 preview states', () => {
  it('every state renders in light and dark', async () => {
    const { SECURITY_PREVIEW_STATES } = await import('../../features/dev-preview/SecurityPreviewStates');
    const names = Object.keys(SECURITY_PREVIEW_STATES);
    expect(names.length).toBeGreaterThanOrEqual(55);
    for (const theme of ['light', 'dark'] as const) {
      for (const state of names) {
        await render(<SigninPreview state={state} theme={theme} />);
        expect(screen.toJSON(), `${theme} ${state}`).not.toBeNull();
        await screen.unmount();
      }
    }
  });
});
