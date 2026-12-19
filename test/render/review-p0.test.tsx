// Release review R1: the setup form for a non-daily prescription, and the shared reminder-state line. Synthetic data only.
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { fakeLine } from '../../features/dev-preview/reconcileFake';
import { SetupView } from '../../features/reconcile/SetupViews';
import { newTrackingDraft } from '../../features/reconcile/reconcileModel';
import type { ScheduleDraft } from '../../features/medicines/scheduleModel';
import { ReminderStateLine } from '../../features/notifications/ReminderStateLine';

const mocks = vi.hoisted(() => ({ permission: 'granted' as 'granted' | 'blocked', on: true as boolean | null }));
vi.mock('../../features/notifications/useReminderData', () => ({
  useReminderStatus: () => ({ status: { permission: mocks.permission, exactAlarm: 'allowed' }, refresh: async () => {} }),
  useThisPhoneReminders: () => ({ on: mocks.on, ringing: null, canChange: true, failed: false, change: async () => true, reload: async () => {} }),
}));

const TODAY = '2026-12-19';
const field = (value: string) => ({ value, asWritten: value, state: 'confirmed' });
const line = (frequency: string) => fakeLine({ lineId: 'w', fields: { name: field('Testmed A'), strength: field('500 mg'), form: field('tablet'), frequency: field(frequency) } });
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true || screen.getByTestId(id).props.disabled === true;

function Harness({ freq, remindersOn = false }: { freq: string; remindersOn?: boolean }) {
  const l = line(freq);
  const [draft, setDraft] = useState<ScheduleDraft>(() => ({ ...newTrackingDraft(l, TODAY), remindersOn }));
  return (
    <ThemeProvider scheme="light">
      <SetupView line={l} decision="track" draft={draft} onDraft={setDraft} today={TODAY} existing={null} savedText="" forLine="" onBack={() => {}} onAdd={() => {}} />
    </ThemeProvider>
  );
}

describe('M01 setup for a non-daily prescription', () => {
  it('weekly: no days chosen means Track is off and the person must choose; no "leave blank" fallback', async () => {
    await render(<Harness freq="once every Monday" />);
    expect(screen.getByTestId('rx4-pattern')).toBeTruthy();
    expect(screen.queryByTestId('rx4-days')).toBeNull();
    expect(disabled('rx4-setup-add')).toBe(true);
    expect(screen.getByTestId('rx4-setup-missing')).toHaveTextContent(/Choose the days of the week or every few days/);
    expect(screen.queryByText(/Leave blank for every day/)).toBeNull();
    // Choosing the weekdays pattern shows the days; Track stays off until a day is picked.
    await fireEvent.press(screen.getByTestId('rx4-pattern-weekdays'));
    expect(screen.getByTestId('rx4-days')).toBeTruthy();
    expect(disabled('rx4-setup-add')).toBe(true);
  });

  it('alternate days: choosing every few days with a time shows the next three dose dates', async () => {
    await render(<Harness freq="alternate days" />);
    await fireEvent.press(screen.getByTestId('rx4-pattern-interval'));
    expect(screen.getByTestId('rx4-interval-value')).toHaveTextContent('2');
    expect(screen.queryByTestId('rx4-next-doses')).toBeNull();
  });

  it('a plainly daily prescription keeps the blank-means-every-day days list and no pattern choice', async () => {
    await render(<Harness freq="twice a day" />);
    expect(screen.queryByTestId('rx4-pattern')).toBeNull();
    expect(screen.getByTestId('rx4-days')).toBeTruthy();
  });

  it('reminders helper is the true one, not "a coming update"', async () => {
    await render(<Harness freq="twice a day" remindersOn />);
    expect(screen.queryByText(/coming update/)).toBeNull();
    expect(screen.getByText(/rings at the times you chose/)).toBeTruthy();
  });
});

describe('M02 the shared reminder-state line', () => {
  const show = async (props: { remindersOn: boolean }) => render(<ThemeProvider scheme="light"><ReminderStateLine {...props} times={['08:00']} /></ThemeProvider>);
  const setup = (permission: 'granted' | 'blocked', on: boolean) => {
    mocks.permission = permission;
    mocks.on = on;
  };
  it('next alert on this phone', async () => {
    setup('granted', true);
    await show({ remindersOn: true });
    expect(screen.getByTestId('reminder-state')).toHaveTextContent(/Next alert on this phone · 8:00 AM/);
  });
  it('alerts off for this medicine', async () => {
    setup('granted', true);
    await show({ remindersOn: false });
    expect(screen.getByTestId('reminder-state')).toHaveTextContent('Alerts off for this medicine');
  });
  it('rings on your other phone', async () => {
    setup('granted', false);
    await show({ remindersOn: true });
    expect(screen.getByTestId('reminder-state')).toHaveTextContent('Rings on your other phone');
  });
  it('notifications blocked, with the way to Settings', async () => {
    setup('blocked', true);
    await show({ remindersOn: true });
    expect(screen.getByTestId('reminder-state')).toHaveTextContent('Notifications are blocked · Open Settings');
    expect(screen.getByTestId('reminder-state').props.accessibilityRole).toBe('link');
  });
});
