// The M03 reminders switch: on by default for a newly scheduled medicine (owner, 22 Dec 2026), the person's own
// choice, stored on the schedule. Editing keeps what was stored; record-only entries never remind (rule 11).
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { fakeNotifications } from '../reminders/support';
import { draftFromCourse, emptyDraft, scheduleInput } from '../../features/medicines/scheduleModel';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });

describe('scheduleInput and remindersOn', () => {
  it('is on for a new scheduled medicine, off when the person turns it off, and never on for a when-needed one', () => {
    const d = emptyDraft('2026-11-06');
    expect(d.remindersOn).toBe(true);
    expect(scheduleInput({ ...d, remindersOn: false, times: [{ hour: 8, minute: 0 }] }, 'Asia/Kolkata').remindersOn).toBe(false);
    expect(scheduleInput({ ...d, remindersOn: true, times: [{ hour: 8, minute: 0 }] }, 'Asia/Kolkata').remindersOn).toBe(true);
    expect(scheduleInput({ ...d, remindersOn: true, how: 'whenNeeded' }, 'Asia/Kolkata').remindersOn).toBe(false);
  });

  it('Edit Schedule starts from the stored value', () => {
    const f = createFakeMedicines();
    const c = { ...f.courses[0]!, schedule: { ...f.courses[0]!.schedule!, remindersOn: true } };
    expect(draftFromCourse(c, '2026-11-06').remindersOn).toBe(true);
  });
});

describe('M03 reminders switch', () => {
  it('starts off, switches on, is stored on Confirm, and shows no in-app permission text', async () => {
    const f = createFakeMedicines();
    const n = nav();
    await render(
      <ThemeProvider scheme="light">
        <ScheduleContainer mode="edit" courseId="c1" nav={n} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" />
      </ThemeProvider>,
    );
    await screen.findByTestId('med-m03-page2');
    const sw = () => screen.getByTestId('med-reminders');
    expect(sw().props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('med-reminders-note')).toHaveTextContent(t('med.m03.remindersNote'));
    await press('med-reminders');
    expect(sw().props.accessibilityState.checked).toBe(true);
    // No in-app permission text (the system prompt is the phone's own).
    expect(screen.queryByText(/permission|allow notifications/i)).toBeNull();
    expect(screen.getByTestId('med-reminders-note')).toHaveTextContent(t('med.m03.remindersNote'));
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(1));
    expect(f.courses.find((c) => c.id === 'c1')!.schedule?.remindersOn).toBe(true);
  });

  it('a new schedule stays off when the person never touches the switch', async () => {
    const f = createFakeMedicines();
    await render(
      <ThemeProvider scheme="dark">
        <ScheduleContainer mode="edit" courseId="c1" nav={nav()} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" />
      </ThemeProvider>,
    );
    await screen.findByTestId('med-m03-page2');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(1));
    expect(f.courses.find((c) => c.id === 'c1')!.schedule?.remindersOn).toBe(false);
  });
});

describe('M03 reminders switch and the permission prompt (D5)', () => {
  it('asks the system once, the first time the switch goes on, and keeps the choice when declined', async () => {
    const n = fakeNotifications({ status: 'undetermined' });
    let asked = 0;
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: asked ? 'denied' : 'undetermined', canAskAgain: true }));
    n.mod.requestPermissionsAsync.mockImplementation(async () => {
      asked++;
      return { status: 'denied', canAskAgain: true };
    });
    setNotificationsModuleForTesting(n.mod);
    try {
      const f = createFakeMedicines();
      await render(
        <ThemeProvider scheme="light">
          <ScheduleContainer mode="edit" courseId="c1" nav={nav()} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" />
        </ThemeProvider>,
      );
      await screen.findByTestId('med-m03-page2');
      // Opening the screen and leaving the switch alone asks nothing.
      expect(n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
      await press('med-reminders');
      await waitFor(() => expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1));
      // Declined: the switch stays as the person chose.
      expect(screen.getByTestId('med-reminders').props.accessibilityState.checked).toBe(true);
      await press('med-reminders');
      await press('med-reminders');
      expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    } finally {
      setNotificationsModuleForTesting(null);
    }
  });
});
