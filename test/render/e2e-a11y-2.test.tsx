// End-to-end run of 24 Dec, T10: accessibility and look. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { t } from '../../design/strings';
import { TopBar } from '../../design/components/Navigation/TopBar';
import { AddItemSheet } from '../../features/reading/AddItemSheet';
import { PRESCRIPTION_GROUPS } from '../../features/reading/typeRegistry';
import { CONDITIONS_PREVIEW_STATES } from '../../features/dev-preview/ConditionsPreview';
import { MEASUREMENTS_STATES } from '../../features/dev-preview/MeasurementsPreview';
import { PROFILE_SCREEN_STATES } from '../../features/dev-preview/ProfileScreensPreview';

const back = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../features/shell/useHardwareBack', () => ({ useHardwareBack: () => void back.count++ }));

const win = globalThis as { __rnWindow?: { width?: number; fontScale?: number } };
afterEach(async () => {
  await cleanup();
  win.__rnWindow = undefined;
  back.count = 0;
});

const id = (s: string) => screen.getAllByTestId(s).at(-1)!;
const inside = (node: ReturnType<typeof id> | null, ancestor: ReturnType<typeof id>): boolean => (!node ? false : node === ancestor || inside(node.parent, ancestor));

describe('Android Back goes back one level inside a screen (T10-01)', () => {
  it.each([
    ['a condition', () => CONDITIONS_PREVIEW_STATES['detail-docs']!()],
    ["a measurement's history", () => MEASUREMENTS_STATES['h2-bp']!()],
    ['an allergy', () => PROFILE_SCREEN_STATES['al-detail']!.render()],
  ])('%s takes Back itself', async (_name, make) => {
    await render(make());
    await waitFor(() => expect(back.count).toBeGreaterThan(0));
  });
});

describe('Add an item (T10-02, T10-05)', () => {
  const sheet = (onClose: () => void) => <AddItemSheet group={PRESCRIPTION_GROUPS[0]!} busy={false} error={null} onClose={onClose} onAdd={() => {}} />;

  it('keeps Add under the scrolling fields, above the keyboard', async () => {
    await render(sheet(() => {}));
    expect(inside(id('add-sheet-save'), id('add-sheet-pinned'))).toBe(true);
    expect(inside(id('add-sheet-save'), id('add-sheet-body'))).toBe(false);
  });

  it('closes at once when nothing is typed, and asks when something is', async () => {
    const close = vi.fn();
    await render(sheet(close));
    await fireEvent.press(id('add-sheet-close'));
    expect(close).toHaveBeenCalledTimes(1);
    const field = screen.getAllByTestId(/^add-field-/)[0]!;
    await act(async () => void fireEvent.changeText(field, 'Testmed A 500 mg'));
    await fireEvent.press(id('add-sheet-close'));
    expect(close).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText(t('form.discard.confirm')));
    expect(close).toHaveBeenCalledTimes(2);
  });
});

describe('titles at large text (T10-06)', () => {
  it('wraps the title and puts the actions under it', async () => {
    win.__rnWindow = { width: 360, fontScale: 2 };
    await render(<TopBar testID="bar" title="Check your results" onBack={() => {}} right={<></>} />);
    expect(id('bar-title').props.numberOfLines).toBe(3);
  });
});

describe('Health Measurements (T10-03)', () => {
  it('has no fixed footer: Add Reading scrolls with the list', async () => {
    await render(MEASUREMENTS_STATES['h1-list']!());
    await waitFor(() => expect(screen.queryByTestId('hm-add')).not.toBeNull());
    expect(screen.queryByTestId('hm-list-footer')).toBeNull();
    expect(inside(id('hm-add'), id('hm-list-scroll'))).toBe(true);
  });
});
