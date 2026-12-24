// End-to-end run of 24 Dec, T01 (sign-in, sign-up, consent). Synthetic numbers and names only.
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { S01MobileNumber } from '../../features/signin/S01MobileNumber';
import { S02Code, codeFromBoxEdit } from '../../features/signin/S02Code';
import { S03CreateAccount } from '../../features/signin/S03CreateAccount';
import { EMPTY_S03, rateLimitMessage } from '../../features/signin/signinModel';
import { ChangeNumberFlow } from '../../features/security/ChangeNumberFlow';
import type { ChangeNumberDeps } from '../../features/security/ChangeNumberFlow';
import { AccountContent } from '../../features/account/AccountContent';
import { ScreenHeader } from '../../features/shell/ScreenHeader';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';

const route = vi.hoisted(() => ({ path: '/', top: 0 }));
vi.mock('expo-router', () => {
  const router = { push: () => {}, replace: () => {}, back: () => {}, navigate: () => {}, setParams: () => {} };
  return { router, useRouter: () => router, useLocalSearchParams: () => ({}), useGlobalSearchParams: () => ({}), usePathname: () => route.path, useSegments: () => [], useFocusEffect: () => {}, Redirect: () => null, Link: () => null };
});
vi.mock('react-native-safe-area-context', async () => {
  const { View } = await import('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: route.top, right: 0, bottom: 0, left: 0 }) };
});
vi.mock('../../services/auth/auth-service', () => ({
  authService: {
    getSession: () => ({ kind: 'email', email: 'asha@seed.ayoreni.test', fullName: 'Asha Test', accessToken: 'a' }),
    subscribe: () => () => {},
    logout: async () => {},
  },
}));

const win = globalThis as { __rnWindow?: { height?: number }; __rnScrollToEnd?: () => void };
afterEach(async () => {
  await cleanup();
  win.__rnWindow = undefined;
  win.__rnScrollToEnd = undefined;
  route.path = '/';
  route.top = 0;
});
const noop = () => {};

describe('T01-14: S01 on a short phone', () => {
  const s01 = <S01MobileNumber region="IN" phone="" onPhoneChange={noop} termsAccepted={false} onToggleTerms={noop} status="idle" onContinue={noop} />;
  it('leaves the illustration out at 800 dp so Continue stays on screen, and draws it on a tall phone', async () => {
    await render(s01);
    expect(screen.queryByTestId('s01-illustration', { includeHiddenElements: true })).toBeNull();
    await cleanup();
    win.__rnWindow = { height: 915 };
    await render(s01);
    expect(screen.getByTestId('s01-illustration', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('T01-08: a middle digit of the code can be corrected', () => {
  function Code() {
    const [code, setCode] = useState('123456');
    return (
      <S02Code region="IN" phone="9876543210" channel="WHATSAPP" smsAvailable={false} code={code} onCodeChange={setCode} onPaste={noop}
        status={{ kind: 'idle' }} resendSecondsLeft={30} onResend={noop} onVerify={noop} onBack={noop} onChangeNumber={noop} />
    );
  }
  it('tapping box 3 selects it, and the next digit replaces only it', async () => {
    await render(<Code />);
    const input = () => screen.getByTestId('s02-code');
    await fireEvent.press(screen.getByTestId('s02-box-2'));
    expect(input().props.selection).toEqual({ start: 2, end: 3 });
    await fireEvent.changeText(input(), '129456');
    expect(input().props.value).toBe('129456');
    expect(input().props.selection).toEqual({ start: 6, end: 6 });
  });
  it('replaces the tapped box even when the platform puts the caret at the end', async () => {
    await render(<Code />);
    await fireEvent.press(screen.getByTestId('s02-box-2'));
    await fireEvent.changeText(screen.getByTestId('s02-code'), '1234569');
    expect(screen.getByTestId('s02-code').props.value).toBe('129456');
  });
  it('a deletion or a pasted message is read as usual', () => {
    expect(codeFromBoxEdit('123456', '12456', 2)).toBe('12456');
    expect(codeFromBoxEdit('123456', 'Your code is 654 321', 2)).toBe('654321');
    expect(codeFromBoxEdit('123456', '123456', 2)).toBe('123456');
  });
});

describe('T01-09: S03 points at what is missing', () => {
  it('Continue can be tapped with gender and consent empty, and the line by the button names them', async () => {
    const form = { ...EMPTY_S03, fullName: 'Asha Test', dateOfBirth: { year: 1990, month: 1, day: 1 } };
    const onContinue = vi.fn();
    const at = (showErrors: boolean) => (
      <S03CreateAccount phone="9876543210" form={form} onChange={noop} showErrors={showErrors} status="idle" onContinue={onContinue} today={{ year: 2026, month: 12, day: 24 }} />
    );
    await render(at(false));
    expect(screen.queryByTestId('s03-missing')).toBeNull();
    await fireEvent.press(screen.getByTestId('s03-continue'));
    expect(onContinue).toHaveBeenCalled();
    await screen.rerender(at(true));
    expect(screen.getByTestId('s03-missing')).toHaveTextContent('Still needed: Gender, your consent');
    expect(screen.getByTestId('s03-gender-error')).toBeTruthy();
    expect(screen.getByTestId('s03-consent-error')).toBeTruthy();
  });
});

describe('T01-26: the change-number rate limit shows the real wait', () => {
  it('words the wait, never "{wait}"', async () => {
    const deps: Partial<ChangeNumberDeps> = {
      client: {
        account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: true })),
        startChange: vi.fn(async () => { throw new PhoneAuthError('RATE_LIMITED', 429, { reason: 'RESEND_TOO_SOON', retryAfterSeconds: 27 }); }),
      } as never,
      recheck: async () => 'ok',
      installId: async () => '00000000-0000-4000-8000-000000000001',
      phone: () => '+919876543210',
    };
    await render(<ChangeNumberFlow deps={deps} onExit={noop} />);
    await fireEvent.press(await screen.findByTestId('cn-send'));
    expect(await screen.findByTestId('cn-rate-limited')).toHaveTextContent('Please wait 27 seconds before asking for another code.');
    expect(rateLimitMessage()).not.toContain('{wait}');
  });
});

describe('T01-15: the sign-out question opens in view', () => {
  it('scrolls to the end of Profile when it opens, not before', async () => {
    const scrollToEnd = vi.fn();
    win.__rnScrollToEnd = scrollToEnd;
    await render(<AccountContent />);
    const grow = () => act(async () => { screen.getByTestId('account-scroll').props.onContentSizeChange(360, 1200); });
    await grow();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('profile-sign-out'));
    await waitFor(() => expect(screen.getByTestId('profile-sign-out-confirm')).toBeTruthy());
    await grow();
    expect(scrollToEnd).toHaveBeenCalled();
  });
});

describe('T01-32: the header stays below the status bar when offline', () => {
  const header = () => (
    <ConnectivityContext.Provider value={{ status: 'offline', refresh: async () => {}, refreshing: false }}>
      <ScreenHeader title="Today" testID="header" />
    </ConnectivityContext.Provider>
  );
  const top = () => StyleSheet.flatten(screen.getByTestId('header-inset').props.style).paddingTop;
  it('Today has no banner above it, so it keeps the status-bar space', async () => {
    route.top = 32;
    await render(header());
    expect(top()).toBe(32);
  });
  it('elsewhere the banner covers the status bar, so the header adds none', async () => {
    route.top = 32;
    route.path = '/medications';
    await render(header());
    expect(top()).toBe(0);
  });
});
