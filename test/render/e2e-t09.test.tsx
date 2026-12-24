// End-to-end run of 24 Dec, T09 and T10: Android Back in sign-in, the code screen, touch targets, narrow phones,
// the sheet backdrop. Synthetic numbers only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as RN from 'react-native';
import { StyleSheet, Text } from 'react-native';
import { SigninFlow } from '../../features/signin/SigninFlow';
import type { SigninDeps } from '../../features/signin/SigninFlow';
import { S02Code } from '../../features/signin/S02Code';
import type { S02Props } from '../../features/signin/S02Code';
import { S01MobileNumber } from '../../features/signin/S01MobileNumber';
import { S03CreateAccount } from '../../features/signin/S03CreateAccount';
import { EMPTY_S03 } from '../../features/signin/signinModel';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { TodayQuickActionsV4 } from '../../features/today/TodayParts';
import { ThemeProvider } from '../../design/theme';
import { themes } from '../../design/tokens';
import { HealthPreview } from '../../features/dev-preview/HealthPreview';

const stub = RN as unknown as { emitHardwareBack: () => boolean; emitKeyboard: (type: string) => void };
const win = globalThis as { __rnWindow?: { width?: number; fontScale?: number } };
afterEach(async () => {
  await cleanup();
  win.__rnWindow = undefined;
});

/** Presses Android Back; false means the app would be left. */
async function androidBack(): Promise<boolean> {
  let handled = false;
  await act(async () => {
    handled = stub.emitHardwareBack();
  });
  return handled;
}

const NOW = new Date(2026, 10, 27, 10, 0).getTime();
const SIGNED_IN = { status: 'SIGNED_IN' as const, isNewUser: true, profileComplete: false, accessToken: 'a', refreshToken: 'r', expiresAt: NOW + 900_000, deviceId: 'd' };

function makeDeps() {
  let session: unknown = null;
  const client = {
    requestCode: vi.fn(async () => ({ requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' })),
    delivery: vi.fn(async () => ({ delivery: 'DELIVERED' })),
    verify: vi.fn(async () => SIGNED_IN),
    me: vi.fn(async () => ({ userId: 'u1', patientProfileId: 'p1', phone: '+919876543210', profileComplete: false })),
  };
  const auth = {
    signInWithPhone: vi.fn(async (s: unknown) => (session = s) as never),
    markProfileComplete: vi.fn(async () => {}),
    finishOnboarding: vi.fn(async () => {}),
    getSession: vi.fn(() => session as never),
    logout: vi.fn(async () => {}),
  };
  const deps: Partial<SigninDeps> = {
    client: client as unknown as SigninDeps['client'],
    auth: auth as unknown as SigninDeps['auth'],
    installId: async () => '00000000-0000-4000-8000-000000000001',
    now: () => NOW,
    pollMs: 20,
  };
  return { deps, client, auth };
}

async function toS02(deps: Partial<SigninDeps>) {
  await render(<SigninFlow deps={deps} />);
  await fireEvent.changeText(screen.getByTestId('s01-number'), '9876543210');
  await fireEvent.press(screen.getByTestId('s01-terms'));
  await fireEvent.press(screen.getByTestId('s01-continue'));
  await screen.findByTestId('s02');
}

const typeCode = async (digits: string) => {
  for (let i = 1; i <= digits.length; i++) await fireEvent.changeText(screen.getByTestId('s02-code'), digits.slice(0, i));
};

describe('Android Back in sign-in (T09-03)', () => {
  it('goes from the code to the number, and leaves the app only from the number', async () => {
    const { deps } = makeDeps();
    await toS02(deps);
    expect(await androidBack()).toBe(true);
    expect(screen.getByTestId('s01')).toBeTruthy();
    expect(await androidBack()).toBe(false);
  });

  it('stays on the consent step once the code is accepted, instead of leaving', async () => {
    const { deps } = makeDeps();
    await toS02(deps);
    await typeCode('123456');
    await fireEvent.press(screen.getByTestId('s02-verify'));
    await screen.findByTestId('s03-consent', {}, { timeout: 3000 });
    expect(await androidBack()).toBe(true);
    expect(screen.getByTestId('s03-consent')).toBeTruthy();
  });

  it("goes one step back inside Recover your account", async () => {
    const { deps } = makeDeps();
    await toS02(deps);
    await fireEvent.press(screen.getByTestId('s02-recover'));
    expect(screen.queryByTestId('s02')).toBeNull();
    expect(await androidBack()).toBe(true);
    expect(screen.getByTestId('s02')).toBeTruthy();
  });
});

describe('the code screen (T09-04)', () => {
  it('submits only by Verify, never by the sixth digit (AUTH-039)', async () => {
    const { deps, client } = makeDeps();
    await toS02(deps);
    await typeCode('123456');
    expect(client.verify).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s02-verify'));
    expect(client.verify).toHaveBeenCalledTimes(1);
    expect(client.verify).toHaveBeenCalledWith('req-1', '123456', expect.anything());
  });

  const props: S02Props = {
    region: 'IN', phone: '9876543210', channel: 'WHATSAPP', smsAvailable: false, code: '123', onCodeChange: vi.fn(), onPaste: vi.fn(),
    status: { kind: 'idle' }, resendSecondsLeft: 30, onResend: vi.fn(), onVerify: vi.fn(), onBack: vi.fn(), onChangeNumber: vi.fn(),
  };

  it('at large text with the keyboard up, puts Verify right after the boxes and drops the heading', async () => {
    win.__rnWindow = { fontScale: 2 };
    await render(<S02Code {...props} />);
    expect(within(screen.getByTestId('s02-footer')).getByTestId('s02-verify')).toBeTruthy();
    const input = screen.getByTestId('s02-code');
    await act(async () => stub.emitKeyboard('keyboardDidShow'));
    expect(screen.queryByTestId('hero-icon')).toBeNull();
    expect(screen.queryByTestId('s02-change-number')).toBeNull();
    expect(within(screen.getByTestId('s02-footer')).queryByTestId('s02-verify')).toBeNull();
    const ids = screen.root!.queryAll((n) => ['s02-code', 's02-verify', 's02-timer'].includes(n.props.testID)).map((n) => n.props.testID);
    expect(ids).toEqual(['s02-code', 's02-verify', 's02-timer']);
    // The field is not remounted, or the keyboard would close.
    expect(screen.getByTestId('s02-code')).toBe(input);
  });

  it('keeps its usual layout at normal text', async () => {
    await render(<S02Code {...props} />);
    await act(async () => stub.emitKeyboard('keyboardDidShow'));
    expect(screen.getByTestId('s02-change-number')).toBeTruthy();
    expect(within(screen.getByTestId('s02-footer')).getByTestId('s02-verify')).toBeTruthy();
  });
});

describe('touch targets (T09-07, T09-08)', () => {
  const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as { minHeight?: number; minWidth?: number };

  const s03 = (
    <S03CreateAccount region="IN" phone="9876543210" form={EMPTY_S03} onChange={vi.fn()} showErrors={false} status="idle" onContinue={vi.fn()} today={{ year: 2026, month: 11, day: 27 }} dobOpen={false} onDobOpenChange={vi.fn()} />
  );
  const s01 = (
    <S01MobileNumber region="IN" phone="" onPhoneChange={vi.fn()} termsAccepted={false} onToggleTerms={vi.fn()} status="idle" onContinue={vi.fn()} />
  );

  it.each([
    ['s01-terms-link', s01, 's01-terms'],
    ['s01-privacy-link', s01, 's01-terms'],
    ['s03-learn-more', s03, 's03-consent'],
  ])('%s stays inside its sentence, with a 44 dp touch area', async (id, view, row) => {
    await render(view);
    const link = within(screen.getByTestId(row)).getByTestId(id);
    // Its own box is the target: hitSlop would reach the words on the line above or below.
    expect(flat(id).minHeight).toBeGreaterThanOrEqual(44);
    expect(link.props.hitSlop).toBeUndefined();
  });

  it('names each document once on S01', async () => {
    await render(s01);
    expect(screen.getAllByText('Terms ')).toHaveLength(1);
    expect(screen.getAllByText('Privacy ')).toHaveLength(1);
  });

  it('a small switch has a 48 dp area that toggles it once', async () => {
    const change = vi.fn();
    await render(<TouchSwitch testID="sw" value={false} onValueChange={change} />);
    const area = screen.getByTestId('sw').parent!.parent!;
    expect(StyleSheet.flatten(area.props.style)).toMatchObject({ minWidth: 48, minHeight: 48 });
    await fireEvent.press(area);
    expect(change.mock.calls).toEqual([[true]]);
  });
});

describe('narrow phones (T09-06)', () => {
  it.each([
    [320, '100%'],
    [360, '48%'],
  ])('at %i dp a quick action tile is %s wide', async (width, expected) => {
    win.__rnWindow = { width };
    await render(<TodayQuickActionsV4 onAdd={vi.fn()} disabled={false} />);
    let node = screen.getByTestId('today-quick-add').parent;
    while (node && !(StyleSheet.flatten(node.props.style) as { width?: string })?.width) node = node.parent;
    expect((StyleSheet.flatten(node!.props.style) as { width?: string }).width).toBe(expected);
  });
});

describe('height and weight at 320 dp (T09-05)', () => {
  it.each([
    [320, 'column'],
    [360, 'row'],
  ])('at %i dp the unit switch and field are a %s', async (width, direction) => {
    win.__rnWindow = { width };
    await render(<HealthPreview state="s04-default" theme="light" />);
    expect(StyleSheet.flatten(screen.getByTestId('s04-height-row').props.style)).toMatchObject({ flexDirection: direction });
  });
});

describe('sheet backdrop (T10-09)', () => {
  it.each(['light', 'dark'] as const)('dims the screen in the %s theme', async (theme) => {
    await render(
      <ThemeProvider scheme={theme}>
        <BottomSheet visible onClose={vi.fn()} testID="sheet">
          <Text>Testmed A</Text>
        </BottomSheet>
      </ThemeProvider>,
    );
    expect(StyleSheet.flatten(screen.getByTestId('sheet-backdrop', { includeHiddenElements: true }).props.style)).toMatchObject({ backgroundColor: themes[theme].color.bg.viewer });
  });
});
