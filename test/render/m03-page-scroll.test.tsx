// M03 Schedule a Medicine: each step opens at its top. The three steps shared one scroll view, so after scrolling
// step 1 down to the amount and its units, step 2 opened part-way down, with "Times" above the screen and the
// footer saying "Pick a time for each dose to continue" (seen on the Android device check at 360 dp, Dec 2026).
// Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { createFakeMedicines, FAKE_NOW_ISO } from '../../features/dev-preview/medicinesFake';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';

const now = () => Date.parse(FAKE_NOW_ISO);

describe('M03 steps and scrolling', () => {
  it('a new step gets its own scroll view, so it starts at the top', async () => {
    const f = createFakeMedicines([]);
    const nav = { leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() };
    await render(
      <ThemeProvider scheme="light">
        <ScheduleContainer mode="add" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />
      </ThemeProvider>,
    );
    await screen.findByTestId('med-m03-page1');
    const first = screen.getByTestId('med-m03-scroll');
    await fireEvent.press(screen.getByTestId('med-kind-medicine'));
    await fireEvent.changeText(screen.getByTestId('med-name'), 'Testmed A 500 mg');
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '1 tablet');
    // Typing keeps the same scroll view: the place on the page is not lost while filling it in.
    expect(screen.getByTestId('med-m03-scroll')).toBe(first);
    await fireEvent.press(screen.getByTestId('med-m03-next'));
    await screen.findByTestId('med-m03-page2');
    expect(screen.getByTestId('med-m03-scroll')).not.toBe(first);
    expect(screen.getByTestId('med-time-0')).toBeTruthy();
  });
});
