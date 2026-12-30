// Two navigation follow-ups after the 30 Dec 2026 audit. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as expoRouter from 'expo-router';
import { ThemeProvider } from '../../design/theme';
import { popLeftTab, TabsNavigatorLayout } from '../../features/shell/leaveTab';
import AddReadingRouteScreen from '../../features/measurements/AddReading';
import { measurementsApi } from '../../services/measurements/measurements-service';
import { searchParams } from './support/router';

const light = (node: React.ReactElement) => render(<ThemeProvider scheme="light">{node}</ThemeProvider>);

afterEach(async () => {
  searchParams.current = {};
  vi.restoreAllMocks();
  await cleanup();
});

const tabs = (index: number, todayDepth: number) => ({
  index,
  routes: [
    { key: 'today', state: { key: 'stack-today', type: 'stack', index: todayDepth } },
    { key: 'profile', state: { key: 'stack-profile', type: 'stack', index: 1 } },
  ],
});

describe('a jump to another tab from code closes the pushed screens of the tab left', () => {
  it('pops the left tab only, and only when something is pushed in it', () => {
    expect(popLeftTab(tabs(1, 1), 'today')).toEqual({ type: 'POP_TO_TOP', target: 'stack-today' });
    expect(popLeftTab(tabs(1, 0), 'today')).toBeNull();
    expect(popLeftTab({ index: 0, routes: [{ key: 'records' }] }, 'records')).toBeNull();
  });

  it('runs as soon as the tab in front changes, without a tap, and not for changes inside a tab', async () => {
    const dispatch = vi.fn();
    const layout = (state: ReturnType<typeof tabs>) => (
      <TabsNavigatorLayout state={state} navigation={{ dispatch }}>
        {null}
      </TabsNavigatorLayout>
    );
    const view = await render(layout(tabs(0, 0)));
    await view.rerender(layout(tabs(0, 1)));
    expect(dispatch).not.toHaveBeenCalled();
    // "Not Me" in the notification centre: Profile comes to the front while Today still holds the centre.
    await view.rerender(layout(tabs(1, 1)));
    await view.rerender(layout(tabs(1, 1)));
    expect(dispatch.mock.calls).toEqual([[{ type: 'POP_TO_TOP', target: 'stack-today' }]]);
  });
});

describe('Add Reading, Change units', () => {
  it('opens Units over the form; back on the form the typed value stays and the new unit is read', async () => {
    searchParams.current = { type: 'WEIGHT' };
    const focus = new Set<() => void>();
    vi.spyOn(expoRouter, 'useFocusEffect').mockImplementation((cb: () => void) => {
      focus.add(cb);
      // The first focus, as the router runs it on mount.
      React.useEffect(() => cb(), [cb]);
    });
    const units = vi.spyOn(measurementsApi, 'units').mockResolvedValue({ weight: null, bloodSugar: 'mg/dL', temperature: '°C' });
    const push = vi.spyOn(expoRouter.router, 'push');
    const dismissTo = vi.spyOn(expoRouter.router, 'dismissTo');

    await light(<AddReadingRouteScreen />);
    await fireEvent.changeText(await screen.findByTestId('hm-add-value'), '70');
    await fireEvent.press(await screen.findByTestId('hm-add-change-units'));
    expect(push).toHaveBeenCalledWith('/measurements/units');
    expect(dismissTo).not.toHaveBeenCalled();

    units.mockResolvedValue({ weight: 'lb', bloodSugar: 'mg/dL', temperature: '°C' });
    await act(async () => focus.forEach((cb) => cb()));
    expect(await screen.findByText('lb')).toBeTruthy();
    expect(screen.getByTestId('hm-add-value').props.value).toBe('70');
  });
});
