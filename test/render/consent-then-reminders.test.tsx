// Signed in, an account on an older consent text whose phone has not allowed reminders: the consent sheet and
// "Allow reminders" are both full screens. Consent first, then "Allow reminders", never both. Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

vi.mock('../../services/config/phoneSignIn', () => ({ isPhoneSignInEnabled: () => true }));

import { ThemeProvider } from '../../design/theme';
import { ReconsentGate } from '../../features/consent/ReconsentGate';
import { AllowRemindersGate } from '../../features/notifications/AllowReminders';
import { authService } from '../../services/auth/auth-service';
import { setDeviceRemindersSource } from '../../services/reminders/device';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { fakeNotifications } from '../reminders/support';

const ANDROID_14 = { os: 'android', version: 34 };
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(async () => {
  await AsyncStorage.clear();
  await resetPermissionAskedForTesting();
  setDeviceRemindersSource(null);
  setNotificationsModuleForTesting(fakeNotifications({ status: 'undetermined' }).mod);
  await authService.signInWithPhone({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 900_000, userId: 'usr_order', patientProfileId: 'pat_order', profileComplete: true, onboarding: 'done' });
});
afterEach(async () => {
  cleanup();
  setNotificationsModuleForTesting(null);
  await authService.logout();
});

const both = (client: unknown) => (
  <ThemeProvider scheme="light">
    <ReconsentGate client={client as never} />
    <AllowRemindersGate userId="usr_order" phone={ANDROID_14} deps={{}} afterConsent />
  </ThemeProvider>
);
const client = (account: () => Promise<unknown>) => ({ account, grantHealthDataConsent: vi.fn(async () => ({})), withdrawHealthDataConsent: vi.fn() });

describe('consent first, then Allow reminders', () => {
  it('waits for the account read, then for the answer to the consent sheet', async () => {
    let answer: (a: unknown) => void = () => {};
    await render(both(client(() => new Promise((r) => { answer = r; }))));
    await tick();
    // Not read yet: it could still be due, so nothing is drawn for it to land on.
    expect(screen.queryByTestId('allow-reminders')).toBeNull();
    await act(async () => answer({ profileComplete: true, healthDataConsent: { version: '1' } }));
    expect(screen.getByTestId('reconsent-agree')).toBeTruthy();
    expect(screen.queryByTestId('allow-reminders')).toBeNull();
    await fireEvent.press(screen.getByTestId('reconsent-agree'));
    await waitFor(() => expect(screen.getByTestId('allow-reminders')).toBeTruthy());
    expect(screen.queryByTestId('reconsent-agree')).toBeNull();
  });

  it('a failed account read does not hold reminders back', async () => {
    await render(both(client(async () => { throw new Error('offline'); })));
    await waitFor(() => expect(screen.getByTestId('allow-reminders')).toBeTruthy());
  });
});
