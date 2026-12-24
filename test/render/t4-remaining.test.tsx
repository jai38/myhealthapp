// T4 look-and-feel findings finished after #83. Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { dayGroups } from '../../features/today/todayModel';
import type { Today } from '../../services/medicines/medicine-types';

describe('T4-17: search beside Cancel', () => {
  it('draws no second ✕ inside the field', async () => {
    await render(<SearchField testID="s" value="Testmed" onChangeText={vi.fn()} hideClear />);
    expect(screen.queryByTestId('s-clear')).toBeNull();
  });
});

// T4-27: the server groups by the schedule's clock; on a phone elsewhere the rows show another time.
describe('T4-27: day parts follow the time the row shows', () => {
  const dose = (scheduledTime: string, scheduledAt: string, status = 'UPCOMING') => ({ scheduledDate: '2026-12-22', scheduledTime, scheduledAt, status });
  const morning = dose('07:30', '2026-12-22T02:00:00Z');
  const evening = dose('20:00', '2026-12-22T14:30:00Z', 'TAKEN');
  const today = (timeZone: string) =>
    ({ timeZone, groups: [{ group: 'morning', doses: [morning] }, { group: 'evening', doses: [evening] }] }) as unknown as Today;

  it('keeps the server’s groups in the schedule’s own zone', () => {
    expect(dayGroups(today('Asia/Kolkata')).map((g) => g.part)).toEqual(['morning', 'evening']);
  });

  it('regroups by the phone’s time, keeping each dose and its status', () => {
    const groups = dayGroups(today('Asia/Tokyo'));
    // 07:30 in India is 11:00 in Tokyo; 20:00 is 23:30.
    expect(groups.map((g) => [g.part, g.doses.length, g.taken])).toEqual([['morning', 1, 0], ['evening', 1, 1]]);
    const utc = dayGroups(today('UTC'));
    // 2:00 AM is Night, not Morning (T02-06).
    expect(utc.map((g) => g.part)).toEqual(['night', 'afternoon']);
    expect(utc[1].doses[0]).toBe(evening);
  });
});
