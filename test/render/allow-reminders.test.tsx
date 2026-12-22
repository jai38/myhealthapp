// The "Allow reminders" screen as drawn: what it says, "Not now" still continues, and Today's card afterwards.
import React from 'react';
import { Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { AllowRemindersGate } from '../../features/notifications/AllowReminders';
import { TodayReminderCardView } from '../../features/notifications/TodayReminderCard';
import { declinedAllowStep, openAllowStep } from '../../services/reminders/allowStep';
import { setDeviceRemindersSource } from '../../services/reminders/device';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { fakeNotifications } from '../reminders/support';

const ANDROID_14 = { os: 'android', version: 34 };
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

let n: ReturnType<typeof fakeNotifications>;
beforeEach(async () => {
  await AsyncStorage.clear();
  await resetPermissionAskedForTesting();
  setDeviceRemindersSource(null);
  n = fakeNotifications({ status: 'undetermined' });
  setNotificationsModuleForTesting(n.mod);
});
afterEach(() => {
  cleanup();
  setNotificationsModuleForTesting(null);
});

const gate = (deps = {}) => (
  <ThemeProvider scheme="light">
    <Text>underneath</Text>
    <AllowRemindersGate userId="u1" phone={ANDROID_14} deps={deps} />
  </ThemeProvider>
);

describe('Allow reminders', () => {
  it('asks in one screen, and "Not now" continues without prompting', async () => {
    await render(gate());
    await waitFor(() => expect(screen.getByTestId('allow-reminders')).toBeTruthy());
    expect(screen.getByText(t('pn.allow.notifyTitle'))).toBeTruthy();
    expect(screen.getByText(t('pn.allow.alarmTitle'))).toBeTruthy();
    expect(screen.getByText(t('pn.allow.battery'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('allow-reminders-not-now'));
    await tick();
    expect(screen.queryByTestId('allow-reminders')).toBeNull();
    expect(screen.getByText('underneath')).toBeTruthy();
    expect(n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(await declinedAllowStep('u1')).toBe(true);
    // Today's "Turn On" opens it again.
    await act(async () => openAllowStep());
    expect(screen.getByTestId('allow-reminders')).toBeTruthy();
  });

  it('Allow prompts, opens the alarm page, schedules and closes', async () => {
    const openAlarmPage = vi.fn(async () => {});
    const schedule = vi.fn(async () => {});
    await render(gate({ openAlarmPage, schedule }));
    await waitFor(() => expect(screen.getByTestId('allow-reminders')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('allow-reminders-allow'));
    await waitFor(() => expect(screen.queryByTestId('allow-reminders')).toBeNull());
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledOnce();
    expect(openAlarmPage).toHaveBeenCalledOnce();
    expect(schedule).toHaveBeenCalledOnce();
  });

  it('the declined card says what to do', async () => {
    await render(
      <ThemeProvider scheme="light">
        <TodayReminderCardView reason="not_allowed" onFix={() => {}} onNotNow={() => {}} />
      </ThemeProvider>,
    );
    expect(screen.getByText(t('pn.card.titleAllow'))).toBeTruthy();
    expect(screen.getByText(t('pn.card.turnOn'))).toBeTruthy();
  });
});
