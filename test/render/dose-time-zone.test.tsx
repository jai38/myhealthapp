// D7 NEW-02: one dose, one time on every screen. A schedule is wall-clock in its own zone (Asia/Kolkata 07:30);
// every screen shows the dose at the moment it is due in the PHONE's zone, and adds the schedule's own time as a
// ONE note per list when the two zones differ (never a second time on a row; owner, 21 Dec 2026). Today, S07, M01
// and M02 use one formatter. Status words and dose identity are untouched.
// Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { fakeCourse } from '../../features/dev-preview/medicinesFake';
import { DoseRow } from '../../features/today/TodayParts';
import { DoseUpdateSheet } from '../../features/today/DoseUpdateSheet';
import { clockIn, doseKey } from '../../features/today/todayModel';
import { MedicationsView, type MedicationsViewProps } from '../../features/medicines/MedicationsView';
import { MedicineDetailView } from '../../features/medicines/MedicineDetailView';
import { nextWhen, shownDoseTime, shownScheduleTime } from '../../features/medicines/medicineFormat';
import type { Dose } from '../../services/medicines/medicine-types';

const IST = 'Asia/Kolkata';
const UTC = 'UTC';
const NOTE_UTC = 'India time';
const ZONE_NOTE = 'Times are shown in this phone’s time zone. Doses stay at the moment they were set for.';
// 07:30 India time on 7 Nov 2026 is 02:00 UTC the same day.
const AT = '2026-11-07T02:00:00.000Z';
const NOW = Date.parse('2026-11-07T00:30:00.000Z');

const dose: Dose = {
  courseId: 'c1',
  nameAsWritten: 'Testmed D',
  kind: 'medicine',
  strength: '500 mg',
  form: 'Tablet',
  amountPerDose: '1 tablet',
  amount: '1 tablet',
  scheduledDate: '2026-11-07',
  scheduledTime: '07:30',
  scheduledAt: AT,
  displayTime: '02:00',
  group: 'morning',
  status: 'UPCOMING',
  entry: null,
};
const doseFor = (zone: string): Dose => (zone === IST ? { ...dose, displayTime: '07:30' } : dose);
const wrap = (n: React.ReactNode) => <ThemeProvider scheme="light">{n}</ThemeProvider>;
const text = () => JSON.stringify(screen.toJSON());

describe('the shared formatter', () => {
  it('shows the phone clock only, and says when the zones differ', () => {
    expect(shownDoseTime(dose, UTC)).toEqual({ time: '2:00 AM', date: '2026-11-07', differs: true });
    expect(shownDoseTime(dose, IST)).toEqual({ time: '7:30 AM', date: '2026-11-07', differs: false });
  });
  it('a dose near midnight keeps its day in the phone zone', () => {
    const late = { scheduledDate: '2026-11-07', scheduledTime: '24:00', scheduledAt: '2026-11-07T18:30:00.000Z' };
    expect(shownDoseTime(late, IST)).toMatchObject({ time: '12:00 AM', date: '2026-11-08', differs: false });
    expect(shownDoseTime(late, UTC)).toMatchObject({ time: '6:30 PM', date: '2026-11-07', differs: true });
  });
  it('a schedule time reads the same through the schedule formatter', () => {
    expect(shownScheduleTime('07:30', IST, UTC, '2026-11-07')).toMatchObject({ time: '2:00 AM', differs: true });
    expect(shownScheduleTime('07:30', IST, IST, '2026-11-07')).toMatchObject({ time: '7:30 AM', differs: false });
  });
  it('the Next line uses the phone day and clock', () => {
    const next = { scheduledDate: '2026-11-07', scheduledTime: '07:30', scheduledAt: AT };
    expect(nextWhen(next, '2026-11-07', UTC)).toBe('2:00 AM');
    expect(nextWhen(next, '2026-11-07', IST)).toBe('7:30 AM');
    expect(nextWhen(next, '2026-11-06', IST)).toBe('tomorrow, 7:30 AM');
  });
});

describe.each([
  [UTC, '2:00 AM', true],
  [IST, '7:30 AM', false],
] as const)('one dose with the phone in %s', (zone, shown, differs) => {
  it('Today row', async () => {
    await render(wrap(<DoseRow dose={doseFor(zone)} formatTime={clockIn(zone)} zone={zone} onOpen={vi.fn()} />));
    expect(text()).toContain(shown);
    expect(text().includes(NOTE_UTC)).toBe(false);
    // The status word is the server's, untouched.
    expect(text()).toContain('Upcoming');
  });

  it('S07 sheet', async () => {
    const d: Dose = { ...doseFor(zone), status: 'DUE_NOW' };
    await render(wrap(<DoseUpdateSheet dose={d} nowMs={NOW} offline={false} formatTime={clockIn(zone)} zone={zone} onClose={vi.fn()} onSave={vi.fn()} />));
    expect(text()).toContain(shown);
    expect(text().includes(NOTE_UTC)).toBe(false);
  });

  it('M01 Next line', async () => {
    const course = fakeCourse({ id: 'c1', nameAsWritten: 'Testmed D', strength: '500 mg', form: 'Tablet', nextDose: { scheduledDate: '2026-11-07', scheduledTime: '07:30', scheduledAt: AT } });
    const p = {
      tab: 'scheduled', onTab: vi.fn(), kind: 'all', onKind: vi.fn(), counts: { scheduled: 1, paused: 0, history: 0 }, courses: [course], failed: false, offline: false,
      today: '2026-11-07', timeZone: zone, search: null, onOpenSearch: vi.fn(), onSearchChange: vi.fn(), onCloseSearch: vi.fn(), earlierExpanded: false, onToggleEarlier: vi.fn(),
      notStartedExpanded: false, onToggleNotStarted: vi.fn(), onOpenCourse: vi.fn(), onTookThis: vi.fn(), onRetry: vi.fn(), addOpen: false, onOpenAdd: vi.fn(), onCloseAdd: vi.fn(), onChoose: vi.fn(),
    } as unknown as MedicationsViewProps;
    await render(wrap(<MedicationsView {...p} />));
    expect(text()).toContain(`Next: ${shown}`);
    expect(text().includes(NOTE_UTC)).toBe(false);
    expect(screen.queryByTestId('zone-note') !== null).toBe(differs);
    if (differs) expect(screen.getByTestId('zone-note')).toHaveTextContent(ZONE_NOTE);
  });

  it('M02 today list and reminders row', async () => {
    const course = fakeCourse({
      id: 'c1',
      nameAsWritten: 'Testmed D',
      todaysDoses: [doseFor(zone)],
      schedule: { version: 1, asNeeded: false, times: ['07:30'], days: [], intervalDays: null, everyHours: null, startDate: '2026-11-01', endDate: null, timeZone: IST, remindersOn: false },
    });
    await render(
      wrap(
        <MedicineDetailView load="ready" course={course} today="2026-11-07" timeZone={zone} onBack={vi.fn()} onRetry={vi.fn()} onAction={vi.fn()} onViewReaction={vi.fn()} />,
      ),
    );
    expect(screen.getByTestId('med-dose-0730')).toBeTruthy();
    expect(screen.getByTestId('med-dose-0730')).toHaveTextContent(new RegExp(shown));
    expect(screen.getByTestId('med-detail-schedule')).toHaveTextContent(new RegExp(shown));
    expect(text().includes(NOTE_UTC)).toBe(false);
    expect(screen.queryByTestId('zone-note') !== null).toBe(differs);
  });
});

describe('only the display changes (rules 14 and 15)', () => {
  it('the same dose keeps its id and its Not confirmed status in any zone', async () => {
    const notConfirmed: Dose = { ...dose, status: 'NOT_CONFIRMED', entry: null };
    expect(doseKey(notConfirmed)).toBe('c1-2026-11-07-0730');
    for (const zone of [IST, UTC, 'America/New_York']) {
      const before = JSON.stringify(notConfirmed);
      await render(wrap(<DoseRow dose={notConfirmed} formatTime={clockIn(zone)} zone={zone} onOpen={vi.fn()} />));
      expect(screen.getByTestId('today-row-c1-2026-11-07-0730')).toBeTruthy();
      expect(text()).toContain('Not confirmed');
      expect(text()).not.toContain('Taken');
      expect(text()).not.toContain('Missed');
      // The dose is shown, never changed.
      expect(JSON.stringify(notConfirmed)).toBe(before);
      await screen.unmount?.();
    }
  });
});
