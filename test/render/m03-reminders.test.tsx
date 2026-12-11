// Phase v2-6 T3 (with Phase 7 T1's `remindersOn`): the M03 reminders switch is off by default, is the
// person's own choice, is stored on the schedule, and asks for no permission. It sends no reminder yet.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { draftFromCourse, emptyDraft, scheduleInput } from '../../features/medicines/scheduleModel';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });

describe('scheduleInput and remindersOn', () => {
  it('is off unless the person turned it on, and never on for a when-needed medicine', () => {
    const d = emptyDraft('2026-11-06');
    expect(d.remindersOn).toBe(false);
    expect(scheduleInput({ ...d, times: [{ hour: 8, minute: 0 }] }, 'Asia/Kolkata').remindersOn).toBe(false);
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
  it('starts off with the coming-update note, switches on, is stored on Confirm, and shows no permission prompt', async () => {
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
    // No permission prompt, no notification setup.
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
