// Owner's phone feedback on the dev app (30 Dec 2026): Today's "Add Medication" Quick Action, the dose sheet's
// Save and Cancel, and the tab bar's selected pill. Synthetic data only (dev-preview fixtures).
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Text } from '../../design/components/Foundations/Text';
import { ThemeProvider } from '../../design/theme';
import { router } from 'expo-router';
import { t } from '../../design/strings';
import { renderPreview } from './support/renderPreview';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Today → Quick Actions → Add Medication', () => {
  it('opens the choice sheet with the Medications tab\'s three choices, not Schedule straight away', async () => {
    const push = vi.spyOn(router, 'push');
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    await fireEvent.press(screen.getByTestId('today-quick-add'));
    const sheet = await screen.findByTestId('today-add-sheet');
    expect(push).not.toHaveBeenCalled();
    expect(within(sheet).getByTestId('today-add-scan')).toHaveTextContent(new RegExp(t('med.add.scan')));
    expect(within(sheet).getByTestId('today-add-schedule')).toHaveTextContent(new RegExp(t('med.add.schedule')));
    expect(within(sheet).getByTestId('today-add-record')).toHaveTextContent(new RegExp(t('med.add.record')));
  });

  it.each([
    ['today-add-scan', '/add-record'],
    ['today-add-schedule', '/medicine/schedule'],
    ['today-add-record', '/medicine/record'],
  ])('%s goes where the Medications tab\'s choice goes (%s)', async (id, href) => {
    const push = vi.spyOn(router, 'push');
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    await fireEvent.press(screen.getByTestId('today-quick-add'));
    await screen.findByTestId('today-add-sheet');
    await fireEvent.press(screen.getByTestId(id));
    await waitFor(() => expect(push).toHaveBeenCalledWith(href));
  });
});

describe('Sheets with Save and Cancel (S07 Update dose and every confirm sheet)', () => {
  const NOT_CONFIRMED = 'tm-a-2026-11-06-0800';

  it('Update dose: Save is a primary button and Cancel a secondary one, under the body, not text in the top corners', async () => {
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    await fireEvent.press(screen.getByTestId(`today-row-${NOT_CONFIRMED}-open`));
    const sheet = await screen.findByTestId('dose-update');
    const actions = within(sheet).getByTestId('dose-update-actions');
    expect(within(actions).getByTestId('dose-update-confirm')).toHaveTextContent(t('doseUpdate.save'));
    expect(within(actions).getByTestId('dose-update-cancel')).toHaveTextContent(t('common.cancel'));
    // The header holds the title only: no corner Save, Cancel or close button.
    expect(within(sheet).queryByTestId('dose-update-close')).toBeNull();
    // The buttons come after the question in the sheet (they sit under it).
    const order = within(sheet).getAllByText(new RegExp(`${t('doseUpdate.question')}|^${t('doseUpdate.save')}$`));
    expect(order.at(-1)).toHaveTextContent(t('doseUpdate.save'));
  });

  it('Save stays off until a choice, Cancel closes without recording', async () => {
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    await fireEvent.press(screen.getByTestId(`today-row-${NOT_CONFIRMED}-open`));
    await screen.findByTestId('dose-update');
    expect(screen.getByTestId('dose-update-confirm').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('dose-update-cancel'));
    await waitFor(() => expect(screen.queryByTestId('dose-update')).toBeNull());
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}-status`)).toHaveTextContent('Not confirmed');
  });

  it.each(['light', 'dark'] as const)('BottomSheet with confirm draws both buttons at the bottom (%s)', async (scheme) => {
    const onPress = vi.fn();
    const onClose = vi.fn();
    await render(
      <ThemeProvider scheme={scheme}>
        <BottomSheet visible onClose={onClose} title="Rename" confirm={{ label: 'Save', onPress }} testID="s">
          <Text>Body</Text>
        </BottomSheet>
      </ThemeProvider>,
    );
    expect(screen.queryByTestId('s-close')).toBeNull();
    await fireEvent.press(screen.getByTestId('s-confirm'));
    await fireEvent.press(screen.getByTestId('s-cancel'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('s-actions')).toBeTruthy();
  });

  it('a sheet without confirm keeps its close button and has no action row', async () => {
    await render(
      <BottomSheet visible onClose={() => {}} title="Filter" testID="s">
        <Text>Body</Text>
      </BottomSheet>,
    );
    expect(screen.getByTestId('s-close')).toBeTruthy();
    expect(screen.queryByTestId('s-actions')).toBeNull();
  });
});

describe('Tab bar: the selected tab is a rounded pill', () => {
  it.each(['light', 'dark'] as const)('a capsule (radius half its height, clipped), tinted only when selected (%s)', async (scheme) => {
    const { TabBar } = await import('../../design/components/Navigation/TabBar');
    const { tabPillLayout } = await import('../../design/components/Navigation/navStyle');
    const { StyleSheet } = await import('react-native');
    await render(
      <ThemeProvider scheme={scheme}>
        <TabBar active="today" onSelect={() => {}} testID="tb" />
      </ThemeProvider>,
    );
    const on = StyleSheet.flatten(screen.getByTestId('tb-today-pill').props.style);
    const off = StyleSheet.flatten(screen.getByTestId('tb-profile-pill').props.style);
    expect(on.height).toBe(tabPillLayout.height);
    expect(on.borderRadius).toBe(tabPillLayout.height / 2);
    expect(on.borderRadius).toBeLessThan(1000);
    expect(on.overflow).toBe('hidden');
    expect(on.backgroundColor).toBeTruthy();
    expect(off.backgroundColor).toBeUndefined();
  });
});
