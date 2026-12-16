// Phase v2-11 T1 (decision D2; PR-04 Screen B, AT-PR4-04, 16 and 18): screenshots blocked on health screens with an
// Allow screenshots setting, the recovery code always blocked, the app-switcher cover, and the rooted card and line.
// The phone's capture module is a stand-in that keeps one block per key, like the real one.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import * as Capture from 'expo-screen-capture';
import { AppSwitcherCover, ScreenCaptureGuard } from '../../features/security/CaptureProtection';
import { PrivacySecurityFlow } from '../../features/security/PrivacySecurityFlow';
import type { PrivacyDeps } from '../../features/security/PrivacySecurityFlow';
import { A02Show } from '../../features/signin/SecurityScreens';
import { SigninPreview } from '../../features/dev-preview/SigninPreview';
import { getAllowScreenshots, setAllowScreenshots } from '../../services/security/screen-capture';
import { emitAppState } from './support/react-native';

const capture = Capture as unknown as {
  __reset: () => void;
  __isBlocked: () => boolean;
  __heldKeys: () => string[];
  __switcherBlur: () => boolean;
};
const platform = Platform as { OS: string };
const realOS = platform.OS;
const noop = () => {};
// The cover is hidden from screen readers on purpose, so the queries must look at hidden elements too.
const HIDDEN = { includeHiddenElements: true } as const;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });

beforeEach(() => {
  capture.__reset();
  platform.OS = 'android';
});
afterEach(async () => {
  await cleanup();
  await setAllowScreenshots(false);
  platform.OS = realOS;
  emitAppState('active');
});

describe('AT-PR4-04: screenshots off on Android blocks the health screens', () => {
  it('blocks as soon as the signed-in app is up, before the setting has loaded', async () => {
    await render(<ScreenCaptureGuard />);
    expect(capture.__heldKeys()).toEqual(['health']);
  });

  it('the setting is off by default', async () => {
    expect(await getAllowScreenshots()).toBe(false);
  });

  it('Allow screenshots lifts the block at once, and turning it off blocks again', async () => {
    await render(<ScreenCaptureGuard />);
    await settle();
    expect(capture.__isBlocked()).toBe(true);
    await act(async () => setAllowScreenshots(true));
    expect(capture.__isBlocked()).toBe(false);
    await act(async () => setAllowScreenshots(false));
    expect(capture.__isBlocked()).toBe(true);
  });

  it('a phone that already allowed screenshots starts unblocked', async () => {
    await setAllowScreenshots(true);
    await render(<ScreenCaptureGuard />);
    await settle();
    expect(capture.__isBlocked()).toBe(false);
  });

  it('does nothing where the phone cannot block (web)', async () => {
    platform.OS = 'web';
    await render(<ScreenCaptureGuard />);
    await settle();
    expect(capture.__isBlocked()).toBe(false);
  });

  it('the Screen B switch changes the setting and the block', async () => {
    const deps = flowDeps();
    await render(
      <>
        <ScreenCaptureGuard />
        <PrivacySecurityFlow deps={deps} initialScreen="lock" onExit={noop} onChangeNumber={noop} />
      </>,
    );
    await screen.findByTestId('ps-screenshots-switch');
    expect(screen.getByTestId('ps-screenshots-subtitle')).toHaveTextContent('Blocked on health screens');
    expect(capture.__isBlocked()).toBe(true);
    await act(async () => { fireEvent(screen.getByTestId('ps-screenshots-switch'), 'valueChange', true); });
    await settle();
    expect(screen.getByTestId('ps-screenshots-subtitle')).toHaveTextContent('Allowed');
    expect(capture.__isBlocked()).toBe(false);
    expect(await getAllowScreenshots()).toBe(true);
  });
});

describe('AT-PR4-16: A02 stays blocked when screenshots are allowed', () => {
  it('holds its own block while health screens are allowed, and lets go on leaving', async () => {
    await setAllowScreenshots(true);
    await render(
      <>
        <ScreenCaptureGuard />
        <A02Show code="K7QF-29XD-M4PN-8RWC" saved={false} copied={false} onCopy={noop} onToggleSaved={noop} onContinue={noop} />
      </>,
    );
    await settle();
    expect(capture.__heldKeys()).toEqual(['recovery-code']);
    await screen.unmount();
    expect(capture.__isBlocked()).toBe(false);
  });

  it('is blocked with the setting off too, and Copy Code still works', async () => {
    const onCopy = vi.fn();
    await render(<A02Show code="K7QF-29XD-M4PN-8RWC" saved={false} copied={false} onCopy={onCopy} onToggleSaved={noop} onContinue={noop} />);
    expect(capture.__heldKeys()).toEqual(['recovery-code']);
    fireEvent.press(screen.getByTestId('a02-copy'));
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('turning the setting on while A02 is open (not possible in the app) never lifts the A02 block', async () => {
    await render(
      <>
        <ScreenCaptureGuard />
        <A02Show code="K7QF-29XD-M4PN-8RWC" saved={false} copied={false} onCopy={noop} onToggleSaved={noop} onContinue={noop} />
      </>,
    );
    await settle();
    await act(async () => setAllowScreenshots(true));
    expect(capture.__heldKeys()).toEqual(['recovery-code']);
  });
});

describe('AT-PR4-18: the App lock screen on an Android phone', () => {
  it('shows the heading SCREENSHOTS, the switch and the helper, and names no platform', async () => {
    await render(<PrivacySecurityFlow deps={flowDeps()} initialScreen="lock" onExit={noop} onChangeNumber={noop} />);
    await screen.findByTestId('ps-screenshots');
    expect(screen.getByText('SCREENSHOTS')).toBeTruthy();
    expect(screen.getByText('Allow screenshots')).toBeTruthy();
    expect(screen.getByTestId('ps-screenshots-helper')).toHaveTextContent('Blocks screenshots and screen sharing of your health screens, including on video calls.');
    expect(screen.queryByText(/android|ios|iphone|google|apple/i)).toBeNull();
  });

  it('the row is hidden where the phone cannot block screenshots', async () => {
    platform.OS = 'web';
    await render(<PrivacySecurityFlow initialScreen="lock" deps={{ ...flowDeps(), screenshots: { available: () => false, allowed: async () => false, set: async () => {} } }} onExit={noop} onChangeNumber={noop} />);
    await screen.findByTestId('ps-lock-switch');
    expect(screen.queryByTestId('ps-screenshots')).toBeNull();
  });
});

describe('App-switcher cover', () => {
  it('covers the app when it goes inactive or to the background, and goes when it is active again', async () => {
    await render(<AppSwitcherCover />);
    expect(screen.queryByTestId('app-switcher-cover')).toBeNull();
    for (const away of ['inactive', 'background']) {
      await act(async () => emitAppState(away));
      expect(screen.getByTestId('app-switcher-cover', HIDDEN)).toBeTruthy();
      await act(async () => emitAppState('active'));
      expect(screen.queryByTestId('app-switcher-cover')).toBeNull();
    }
  });

  it('is hidden from screen readers and carries no text', async () => {
    await render(<AppSwitcherCover />);
    await act(async () => emitAppState('inactive'));
    expect(screen.getByTestId('app-switcher-cover', HIDDEN)).toHaveProp('importantForAccessibility', 'no-hide-descendants');
    expect(screen.queryByText(/./)).toBeNull();
  });

  it('on iPhone also turns on the native blur, and off when it unmounts', async () => {
    platform.OS = 'ios';
    await render(<AppSwitcherCover />);
    await settle();
    expect(capture.__switcherBlur()).toBe(true);
    await screen.unmount();
    await settle();
    expect(capture.__switcherBlur()).toBe(false);
  });
});

describe('Rooted phone card and line', () => {
  it('the card informs above the list and OK hides it for good, leaving the grey line on Screen B', async () => {
    const dismiss = vi.fn(async () => {});
    await render(<PrivacySecurityFlow deps={{ ...flowDeps(), rooted: { state: async () => 'card', dismiss } }} onExit={noop} onChangeNumber={noop} />);
    expect(await screen.findByTestId('ps-rooted-card')).toHaveTextContent(
      'This phone’s security settings have been changed, possibly before you got it. Other apps may be able to read data on it. Ayoreni still works.',
    );
    expect(screen.queryByText(/rooted|jailbr/i)).toBeNull();
    await act(async () => { fireEvent.press(screen.getByTestId('ps-rooted-ok')); });
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('ps-rooted-card')).toBeNull();
    fireEvent.press(screen.getByTestId('ps-row-lock'));
    expect(await screen.findByTestId('ps-rooted-line')).toHaveTextContent('This phone’s security settings have been changed.');
  });

  it('an acknowledged phone shows only the line, and an ordinary phone shows neither', async () => {
    await render(<PrivacySecurityFlow deps={{ ...flowDeps(), rooted: { state: async () => 'line', dismiss: async () => {} } }} onExit={noop} onChangeNumber={noop} />);
    await screen.findByTestId('ps-row-lock');
    expect(screen.queryByTestId('ps-rooted-card')).toBeNull();
    fireEvent.press(screen.getByTestId('ps-row-lock'));
    expect(await screen.findByTestId('ps-rooted-line')).toBeTruthy();
    await screen.unmount();
    await render(<PrivacySecurityFlow deps={flowDeps()} onExit={noop} onChangeNumber={noop} />);
    await screen.findByTestId('ps-row-lock');
    fireEvent.press(screen.getByTestId('ps-row-lock'));
    await screen.findByTestId('ps-lock-switch');
    expect(screen.queryByTestId('ps-rooted-line')).toBeNull();
    expect(screen.queryByTestId('ps-rooted-card')).toBeNull();
  });

  it('the card never blocks: every row is still there', async () => {
    await render(<PrivacySecurityFlow deps={{ ...flowDeps(), rooted: { state: async () => 'card', dismiss: async () => {} } }} onExit={noop} onChangeNumber={noop} />);
    await screen.findByTestId('ps-rooted-card');
    for (const row of ['lock', 'phone', 'recovery', 'phones']) expect(screen.getByTestId(`ps-row-${row}`)).toBeTruthy();
  });
});

// Every Screen B state, in both themes.
const SCREEN_B_STATES = [
  'ps-lock-on',
  'ps-lock-after-1m',
  'ps-lock-after-5m',
  'ps-lock-off',
  'ps-lock-confirm-off',
  'ps-lock-no-screen-lock',
  'ps-lock-removed',
  'ps-lock-screenshots-allowed',
  'ps-lock-no-screenshots-row',
  'ps-lock-rooted-line',
] as const;

describe.each(['light', 'dark'] as const)('Screen B states, %s', (theme) => {
  it.each(SCREEN_B_STATES)('%s renders with the lock switch and the footnote', async (state) => {
    await render(<SigninPreview state={state} theme={theme} />);
    expect(screen.getByTestId('ps-lock-switch')).toBeTruthy();
    expect(screen.getByText(/App lock is set on each phone separately/)).toBeTruthy();
  });

  it('screenshots blocked, allowed, hidden; and the rooted line', async () => {
    await render(<SigninPreview state="ps-lock-on" theme={theme} />);
    expect(screen.getByText('SCREENSHOTS')).toBeTruthy();
    expect(screen.getByTestId('ps-screenshots-subtitle')).toHaveTextContent('Blocked on health screens');
    expect(screen.getByTestId('ps-screenshots-switch').props.value).toBe(false);
    expect(screen.queryByTestId('ps-rooted-line')).toBeNull();
    await screen.unmount();
    await render(<SigninPreview state="ps-lock-screenshots-allowed" theme={theme} />);
    expect(screen.getByTestId('ps-screenshots-subtitle')).toHaveTextContent('Allowed');
    expect(screen.getByTestId('ps-screenshots-switch').props.value).toBe(true);
    await screen.unmount();
    await render(<SigninPreview state="ps-lock-no-screenshots-row" theme={theme} />);
    expect(screen.queryByText('SCREENSHOTS')).toBeNull();
    await screen.unmount();
    await render(<SigninPreview state="ps-lock-rooted-line" theme={theme} />);
    expect(screen.getByTestId('ps-rooted-line')).toHaveTextContent('This phone’s security settings have been changed.');
  });

  it('app lock off still shows the screenshots group (PR-04 Screen B)', async () => {
    await render(<SigninPreview state="ps-lock-off" theme={theme} />);
    expect(screen.queryByTestId('ps-lock-after')).toBeNull();
    expect(screen.getByText('SCREENSHOTS')).toBeTruthy();
  });

  it('Screen A rooted card and the cover preview render', async () => {
    await render(<SigninPreview state="ps-home-rooted" theme={theme} />);
    expect(screen.getByTestId('ps-rooted-card')).toBeTruthy();
    expect(screen.getByTestId('ps-rooted-ok')).toBeTruthy();
    await screen.unmount();
    await render(<SigninPreview state="switcher-cover" theme={theme} />);
    expect(screen.getByTestId('app-switcher-cover', HIDDEN)).toBeTruthy();
  });
});

// A fake client and phone for the flow; synthetic data only.
function flowDeps(): Partial<PrivacyDeps> {
  const device = { id: 'd1', name: 'Android phone', label: 'Pixel 7', platform: 'android' as const, createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-07T08:00:00Z', current: true };
  let after: 'now' | '1m' | '5m' = 'now';
  return {
    client: {
      account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: true, recoveryCode: { state: 'set', madeAt: '2026-11-21T09:00:00Z' } as never })),
      devices: vi.fn(async () => [device]),
      signOutDevice: vi.fn(async () => {}),
      signOutOtherDevices: vi.fn(async () => 0),
      makeRecoveryCode: vi.fn(async () => 'K7QF-29XD-M4PN-8RWC'),
      confirmRecoveryCode: vi.fn(async () => {}),
    } as never,
    lock: {
      after: async () => after,
      setAfter: async (c) => { after = c; },
      isOn: async () => true,
      set: async () => {},
      canUse: async () => true,
      method: async () => 'fingerprint' as const,
    },
    screenshots: { available: () => platform.OS === 'android' || platform.OS === 'ios', allowed: getAllowScreenshots, set: setAllowScreenshots },
    rooted: { state: async () => 'hidden' as const, dismiss: async () => {} },
    recheck: async () => 'ok' as const,
    writeClipboard: async () => true,
    phone: () => '+919876543210',
    now: () => new Date(2026, 11, 7, 10, 0),
    openPhoneSettings: noop,
  };
}
