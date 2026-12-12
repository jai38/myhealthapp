// Phase 8 T4: the places the Notifications centre sends a person. Not Me opens that phone's sign-out sheet, and
// the bell sits in Today's header (and only there). Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { PrivacySecurityFlow, type PrivacyDeps } from '../../features/security/PrivacySecurityFlow';
import type { SignedInDevice } from '../../services/auth/account-security-client';
import { ScreenHeader } from '../../features/shell/ScreenHeader';
import { feedStore } from '../../services/notifications/feed-store';
import { courseItem, feedOf, phoneItem, readyItem, scanItem, NB_NOW } from '../../features/dev-preview/notificationCentreFake';

const dev = (id: string, label: string, over: Partial<SignedInDevice> = {}): SignedInDevice => ({
  id, name: label, label, platform: 'android', createdAt: '2026-11-16T09:00:00Z', lastSeenAt: '2026-12-02T08:00:00Z', current: false, ...over,
});
const devices = [dev('d1', 'iPhone 15', { platform: 'ios', current: true }), dev('dev-7', 'Pixel 7')];

function privacy(): Partial<PrivacyDeps> {
  return {
    client: {
      account: vi.fn(async () => ({ phone: '+919876543210', profileComplete: true, hasRecoveryCode: true, recoveryCode: { state: 'set', madeAt: '2026-11-21T09:00:00Z' } as never })),
      devices: vi.fn(async () => devices),
      signOutDevice: vi.fn(async () => {}),
      signOutOtherDevices: vi.fn(async () => 1),
      makeRecoveryCode: vi.fn(async () => 'K7QF-29XD-M4PN-8RWC'),
      confirmRecoveryCode: vi.fn(async () => {}),
    } as never,
    lock: { after: async () => 'now' as const, setAfter: async () => {}, isOn: async () => false, set: async () => {}, canUse: async () => true, method: async () => 'pin' as const },
    recheck: async () => 'ok',
    writeClipboard: async () => true,
    phone: () => '+919876543210',
    now: () => new Date(2026, 11, 11, 10, 0),
    openPhoneSettings: () => {},
  };
}
const exit = () => {};

beforeEach(() => feedStore.clear());
afterEach(async () => {
  await cleanup();
  feedStore.clear();
});

describe('AT-NB-17: Not Me opens that phone\'s sign-out sheet', () => {
  it('opens Signed-in phones with the new phone selected', async () => {
    await render(<PrivacySecurityFlow deps={privacy()} onExit={exit} onChangeNumber={exit} initialScreen="phones" initialDeviceId="dev-7" />);
    expect(await screen.findByTestId('dev-sheet')).toBeTruthy();
    expect(screen.getByTestId('dev-sheet-risk')).toBeTruthy();
  });

  it('opens only the list when that phone is already gone, and never selects this phone', async () => {
    await render(<PrivacySecurityFlow deps={privacy()} onExit={exit} onChangeNumber={exit} initialScreen="phones" initialDeviceId="gone" />);
    await screen.findByTestId('dev-list');
    expect(screen.queryByTestId('dev-sheet')).toBeNull();
    await cleanup();
    await render(<PrivacySecurityFlow deps={privacy()} onExit={exit} onChangeNumber={exit} initialScreen="phones" initialDeviceId="d1" />);
    await screen.findByTestId('dev-list');
    expect(screen.queryByTestId('dev-sheet')).toBeNull();
  });

  it('signs nothing out by itself: the sheet still needs the person\'s taps', async () => {
    const deps = privacy();
    await render(<PrivacySecurityFlow deps={deps} onExit={exit} onChangeNumber={exit} initialScreen="phones" initialDeviceId="dev-7" />);
    await screen.findByTestId('dev-sheet');
    expect((deps.client as unknown as { signOutDevice: ReturnType<typeof vi.fn> }).signOutDevice).not.toHaveBeenCalled();
  });
});

describe('the bell is in Today\'s header only', () => {
  const header = (variant: 'brand' | 'title') => render(<ThemeProvider scheme="light"><ScreenHeader title="Records" variant={variant} testID="hdr" /></ThemeProvider>);

  it('Today shows the count from the feed and the phone-side item', async () => {
    feedStore.setFeed(feedOf([readyItem(), courseItem(), phoneItem(), scanItem()]), NB_NOW);
    await header('brand');
    expect(screen.getByTestId('today-bell').props.accessibilityLabel).toBe('Notifications, 3 things to sort out');
    expect(screen.getByTestId('today-bell-badge', { includeHiddenElements: true })).toHaveTextContent('3');
    await act(async () => {
      feedStore.setPhoneProblem('notifications_off');
    });
    await waitFor(() => expect(screen.getByTestId('today-bell').props.accessibilityLabel).toBe('Notifications, 4 things to sort out'));
  });

  it('the brand lockup stays a header element and the bell is not inside it', async () => {
    await header('brand');
    expect(screen.getByTestId('hdr').props.accessibilityRole).toBe('header');
    expect(screen.getByTestId('today-bell')).toBeTruthy();
  });

  it('other tabs have no bell', async () => {
    await header('title');
    expect(screen.queryByTestId('today-bell')).toBeNull();
  });

  it('with nothing to sort out there is no number; unread Updates give a dot', async () => {
    await header('brand');
    expect(screen.queryByTestId('today-bell-badge', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('today-bell-dot', { includeHiddenElements: true })).toBeNull();
    await act(async () => {
      feedStore.setFeed(feedOf([scanItem()]), NB_NOW);
    });
    await waitFor(() => expect(screen.getByTestId('today-bell-dot', { includeHiddenElements: true })).toBeTruthy());
    expect(screen.getByTestId('today-bell').props.accessibilityLabel).toBe('Notifications, new updates');
  });
});
