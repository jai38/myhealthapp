// Start Taking (M02 §3, side track D6): Sheet U, then Set up tracking, then one POST /courses/:id/start.
// Rule 11: nothing becomes Active, and no reminder exists, until the person confirms. Times start empty and are never
// defaulted; reminders are off unless the person turns them on; a when-needed medicine never has reminders.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { createMedicinesApi } from '../../services/medicines/medicines-service';
import { createFakeMedicines, fakeCourse, fakeSeed } from '../../features/dev-preview/medicinesFake';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { DetailSheets } from '../../features/medicines/DetailSheets';
import { detailActions } from '../../features/medicines/medicineModel';
import { startBody, emptyDraft } from '../../features/medicines/scheduleModel';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const pickTime = async (id: string, hour: number, minute: number, pm: boolean) => {
  await press(id);
  await press(`${id}-wheel-period-${pm ? 1 : 0}`);
  await press(`${id}-wheel-hour-${hour}`);
  await press(`${id}-wheel-minute-${minute}`);
  await press(`${id}-done`);
};
const wrap = (node: React.ReactNode, scheme: 'light' | 'dark' = 'light') => <ThemeProvider scheme={scheme}>{node}</ThemeProvider>;
const nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });
const inactive = () => fakeCourse({ id: 'c8', nameAsWritten: 'Testmed F prescribed', status: 'INACTIVE', schedule: null, strength: '500 mg' });
const seeded = () => createFakeMedicines([...fakeSeed(), inactive()]);

afterEach(() => cleanup());

describe('Which actions M02 offers (Start Taking)', () => {
  it('a Prescribed, not started course offers Start Taking; no other status does', () => {
    expect(detailActions(inactive())).toContain('startTaking');
    for (const status of ['ACTIVE', 'PAUSED', 'DISCONTINUED', 'COMPLETED'] as const) {
      expect(detailActions(fakeCourse({ id: 'x', nameAsWritten: 'Testmed A', status }))).not.toContain('startTaking');
    }
  });

  it('a reaction on record blocks it (M02 §8)', () => {
    expect(detailActions({ ...inactive(), reactionOnRecord: true })).not.toContain('startTaking');
  });
});

describe('POST /courses/:id/start from the service', () => {
  it('sends the schedule only, with If-Match as the other course writes do, and refreshes reminders after', async () => {
    const post = vi.fn(async () => ({ data: { ...inactive(), status: 'ACTIVE' } }));
    const api = createMedicinesApi({ post } as never);
    const body = startBody({ ...emptyDraft('2026-11-06'), times: [{ hour: 8, minute: 30 }] }, 'Asia/Kolkata');
    await api.startCourse('c8', body, '2026-11-01T00:00:00.000Z').catch(() => undefined);
    expect(post).toHaveBeenCalledTimes(1);
    const [path, sent, , ifMatch] = post.mock.calls[0] as unknown as [string, Record<string, unknown>, unknown, string];
    expect(path).toBe('/courses/c8/start');
    expect(ifMatch).toBe('2026-11-01T00:00:00.000Z');
    // Strict on the server: no name, kind or patient id can be in the body.
    expect(Object.keys(sent)).toEqual(['schedule']);
    expect((sent.schedule as { times: string[]; remindersOn: boolean }).times).toEqual(['08:30']);
    expect((sent.schedule as { remindersOn: boolean }).remindersOn).toBe(false);
  });
});

describe('Sheet U', () => {
  const props = (over: Partial<React.ComponentProps<typeof DetailSheets>> = {}) => ({
    sheet: 'startQuestion' as const,
    course: inactive(),
    today: '2026-11-06',
    nowMs: NOW,
    working: false,
    failed: false,
    onClose: vi.fn(),
    onPause: vi.fn(),
    onStop: vi.fn(),
    onExtend: vi.fn(),
    onComplete: vi.fn(),
    onEdit: vi.fn(),
    onLog: vi.fn(),
    onDelete: vi.fn(),
    onStartYes: vi.fn(),
    ...over,
  });

  it('asks "Are you taking it now?"; Yes goes on, No and Not Sure only close it', async () => {
    const p = props();
    await render(wrap(<DetailSheets {...p} />));
    expect(screen.getByText(t('med.startQ.title', { name: 'Testmed F prescribed' }))).toBeTruthy();
    await press('med-start-no');
    await press('med-start-notsure');
    expect(p.onClose).toHaveBeenCalledTimes(2);
    expect(p.onStartYes).not.toHaveBeenCalled();
    await press('med-start-yes');
    expect(p.onStartYes).toHaveBeenCalledTimes(1);
  });
});

describe('Set up tracking, then Start Tracking', () => {
  const open = async (f = seeded(), n = nav(), notices = new MedicineNoticeStore()) => {
    await render(wrap(<ScheduleContainer mode="start" courseId="c8" nav={n} api={f.api} notices={notices} now={() => NOW} firstName="Asha" />));
    await screen.findByTestId('med-m03-page2');
    return { f, n, notices };
  };

  it('opens with empty times and reminders off, and sends nothing until Start Tracking', async () => {
    const { f } = await open();
    expect(screen.getByTestId('med-time-0-value')).toHaveTextContent(t('med.m03.pickTime'));
    expect(screen.getByTestId('med-reminders').props.accessibilityState.checked).toBe(false);
    // No time is filled in: the next step stays off until the person picks one.
    expect(screen.getByTestId('med-m03-missing')).toBeTruthy();
    expect(f.calls.filter((c) => c.method === 'startCourse')).toHaveLength(0);
    expect(f.courses.find((c) => c.id === 'c8')!.status).toBe('INACTIVE');
  });

  it('makes the same course Active with the times picked, reminders off, once, and says so', async () => {
    const { f, n, notices } = await open();
    await pickTime('med-time-0', 8, 30, false);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    expect(screen.getByText(t('med.m03.reviewStartTitle', { name: 'Testmed F prescribed' }))).toBeTruthy();
    expect(screen.getByTestId('med-start-note')).toBeTruthy();
    expect(f.calls.filter((c) => c.method === 'startCourse')).toHaveLength(0);
    await press('med-m03-confirm');
    await press('med-m03-confirm');
    await waitFor(() => expect(n.leave).toHaveBeenCalled());
    expect(f.calls.filter((c) => c.method === 'startCourse')).toHaveLength(1);
    const made = f.courses.find((c) => c.id === 'c8')!;
    expect(made.status).toBe('ACTIVE');
    expect(made.schedule?.times).toEqual(['08:30']);
    expect(made.schedule?.remindersOn).toBe(false);
    expect(f.courses).toHaveLength(8);
    expect(notices.getState()?.message).toBe(t('med.m03.startedTaking', { name: 'Testmed F prescribed' }));
    const sent = f.startBodies[0] as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(['schedule']);
    // The course's updatedAt as read is the If-Match.
    expect(f.ifMatches[f.ifMatches.length - 1]).toBe(inactive().updatedAt);
  });

  it('reminders are on only when the person turned them on', async () => {
    const { f } = await open();
    await pickTime('med-time-0', 9, 0, true);
    await press('med-reminders');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'startCourse')).toHaveLength(1));
    expect(f.courses.find((c) => c.id === 'c8')!.schedule?.remindersOn).toBe(true);
  });

  it('a when-needed medicine is started with no times and never with reminders', async () => {
    const { f } = await open();
    await press('med-howoften');
    await press('med-how-whenNeeded');
    await press('med-how-apply');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'startCourse')).toHaveLength(1));
    const sched = f.courses.find((c) => c.id === 'c8')!.schedule!;
    expect(sched.asNeeded).toBe(true);
    expect(sched.remindersOn).toBe(false);
  });

  it('409 COURSE_NOT_INACTIVE refreshes: the course opens as it is now, and nothing is sent again', async () => {
    const f = seeded();
    const n = nav();
    await open(f, n);
    await pickTime('med-time-0', 8, 0, false);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    // Another phone started it first.
    const original = f.api.startCourse;
    f.api.startCourse = vi.fn(async () => {
      throw new ApiError(409, 'COURSE_NOT_INACTIVE', 'Not inactive');
    }) as typeof original;
    await press('med-m03-confirm');
    await waitFor(() => expect(n.openCourse).toHaveBeenCalledWith('c8'));
    expect(f.api.startCourse).toHaveBeenCalledTimes(1);
    expect(n.leave).not.toHaveBeenCalled();
  });
});
