// Phase 10 T11 (D15, ED-01 §7): "Updated on another device". Every covered edit screen sends the updatedAt of its
// last read as If-Match; a save answered 409 CHANGED_ELSEWHERE writes nothing, shows the banner with Refresh, and a
// refresh with unsaved changes asks first. AT-ED-10. Light and dark. Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { MedicineDetailContainer } from '../../features/medicines/MedicineDetailScreen';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const press = async (id: string) => void (await fireEvent.press(screen.getByTestId(id)));
const has = (id: string) => screen.queryByTestId(id) !== null;
const THEMES = ['light', 'dark'] as const;
const wrap = (node: React.ReactNode, theme: 'light' | 'dark') => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;
const OTHER_DEVICE = '2026-11-06T04:00:00.000Z';

describe.each(THEMES)('Edit Details (%s)', (theme) => {
  const open = async () => {
    const f = createFakeMedicines();
    const nav = { back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() };
    await render(wrap(<MedicineDetailContainer id="c1" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} />, theme));
    await screen.findByTestId('med-detail-name');
    await press('med-action-editDetails');
    await screen.findByTestId('med-edit-sheet');
    return f;
  };

  it('sends the updatedAt of the last read; a fresh one saves', async () => {
    const f = await open();
    const read = f.courses.find((c) => c.id === 'c1')!.updatedAt;
    await fireEvent.changeText(screen.getByTestId('med-edit-notes'), 'Take after food');
    await press('med-edit-sheet-confirm');
    await waitFor(() => expect(f.ifMatches).toEqual([read]));
    await waitFor(() => expect(has('med-edit-sheet')).toBe(false));
  });

  it('AT-ED-10: changed on another device: nothing written, the banner, the sheet asks, Refresh loads the newer one', async () => {
    const f = await open();
    const course = f.courses.find((c) => c.id === 'c1')!;
    // Another device edits it after this screen read it.
    course.updatedAt = OTHER_DEVICE;
    course.notes = 'Changed on the other phone';
    await fireEvent.changeText(screen.getByTestId('med-edit-notes'), 'My own note');
    await press('med-edit-sheet-confirm');
    expect(await screen.findByTestId('med-edit-changed')).toHaveTextContent(new RegExp(t('edge.changedElsewhere')));
    // Nothing written, and what was typed is still in the form.
    expect(course.notes).toBe('Changed on the other phone');
    expect(screen.getByDisplayValue('My own note')).toBeTruthy();
    // Unsaved changes: Refresh asks first. Keep editing keeps them.
    await press('med-edit-refresh');
    expect(await screen.findByTestId('med-edit-refresh-sheet')).toBeTruthy();
    await press('med-edit-keep-editing');
    expect(has('med-edit-refresh-sheet')).toBe(false);
    expect(screen.getByDisplayValue('My own note')).toBeTruthy();
    // Refresh loses them and loads the newer version.
    await press('med-edit-refresh');
    await press('med-edit-refresh-confirm');
    await waitFor(() => expect(screen.getByDisplayValue('Changed on the other phone')).toBeTruthy());
    expect(has('med-edit-changed')).toBe(false);
    // The next save carries the newer updatedAt.
    await fireEvent.changeText(screen.getByTestId('med-edit-notes'), 'Now saved');
    await press('med-edit-sheet-confirm');
    await waitFor(() => expect(f.ifMatches.at(-1)).toBe(OTHER_DEVICE));
    await waitFor(() => expect(course.notes).toBe('Now saved'));
  });
});

describe.each(THEMES)('Edit Schedule (%s)', (theme) => {
  const open = async () => {
    const f = createFakeMedicines();
    const nav = { leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() };
    await render(wrap(<ScheduleContainer mode="edit" courseId="c1" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" />, theme));
    await screen.findByTestId('med-m03-page2');
    return { f, nav };
  };

  it('sends If-Match, and a stale one shows the banner and writes nothing', async () => {
    const { f, nav } = await open();
    const course = f.courses.find((c) => c.id === 'c1')!;
    const read = course.updatedAt;
    course.updatedAt = OTHER_DEVICE;
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    expect(await screen.findByTestId('med-m03-changed')).toBeTruthy();
    expect(f.ifMatches).toEqual([read]);
    expect(f.scheduleBodies).toHaveLength(1);
    expect(nav.leave).not.toHaveBeenCalled();
    // No edits were made on this screen: Refresh just refreshes, with no sheet.
    await press('med-m03-refresh');
    await waitFor(() => expect(has('med-m03-changed')).toBe(false));
    expect(has('med-m03-refresh-sheet')).toBe(false);
  });
});
