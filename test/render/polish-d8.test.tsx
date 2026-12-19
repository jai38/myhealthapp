// D8 (re-audit Small items): Keep Checking beside Save & Verify Later, schedule times in the phone's zone on one
// formatter, the legal list's short dates, the year in "Made on", the timeline number tiles. Synthetic data only.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { scheduleSummary } from '../../features/medicines/medicineModel';
import { timesLine } from '../../features/notifications/notificationsModel';
import { courseSubtitle } from '../../features/emergency/cardModel';
import { shownTimesLine } from '../../features/medicines/medicineFormat';
import { dateWithYear } from '../../features/security/securityModel';
import type { Schedule } from '../../services/medicines/medicine-types';

const schedule = (times: string[]): Schedule =>
  ({ asNeeded: false, times, days: [], intervalDays: null, everyHours: null, timeZone: 'Asia/Kolkata' }) as unknown as Schedule;

describe('S-RX-03: Keep Checking', () => {
  it('shows with nothing confirmed, and not once something is confirmed', async () => {
    await render(<LibraryPreview state="rd3c-prescription" theme="light" />);
    await screen.findByTestId('check-prescription');
    expect(screen.getByTestId('check-keep-checking').props.accessibilityLabel).toBe('Keep Checking');
  });
  it('is absent on the Save & Continue footer', async () => {
    await render(<LibraryPreview state="rd3c-prescription-checked" theme="light" />);
    await screen.findByTestId('check-prescription');
    expect(screen.queryByTestId('check-keep-checking')).toBeNull();
  });
});

describe('M02: one time formatter (D8)', () => {
  const zones = { deviceZone: 'UTC', today: '2026-12-19' };
  it('reminder rows, the edit card and the summary show the phone time with the schedule time as a note', () => {
    const s = schedule(['07:30']);
    expect(timesLine(s, zones)).toBe('2:00 AM (7:30 AM India time)');
    expect(scheduleSummary(s, zones)).toBe('Every day · 2:00 AM (7:30 AM India time)');
    expect(courseSubtitle({ strength: '500 mg', whenNeeded: false, schedule: s }, 'UTC')).toBe('500 mg · Every day · 2:00 AM (7:30 AM India time)');
  });
  it('no note when the zones agree, and the plain wall clock when no zone is known', () => {
    expect(timesLine(schedule(['07:30']), { deviceZone: 'Asia/Kolkata', today: '2026-12-19' })).toBe('7:30 AM');
    expect(timesLine(schedule(['07:30']))).toBe('7:30 AM');
    expect(shownTimesLine(['07:30', '19:00'], null, null, '')).toBe('7:30 AM · 7:00 PM');
  });
});

describe('PR-04: the date a recovery code was made', () => {
  it('always has the year', () => {
    expect(dateWithYear('2026-11-21T09:00:00Z')).toMatch(/^2[01] Nov 2026$/);
    expect(dateWithYear(null)).toBeNull();
  });
});
