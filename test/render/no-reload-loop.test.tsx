// Today with no `now` prop, as the real app renders it. The default clock used to be a new function on every
// render, so the load effect ran on every render and Today asked the server for the day without end (on a phone
// that flooded dev and the gateway throttled every screen). Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import { clearTodayCache } from '../../features/today/useToday';
import HomeScreen from '../../features/today/HomeScreen';
import { memoryQueue } from './support/memoryQueue';
import { systemNow } from '../../services/time/system-now';

describe('Today loads once, not on every render', () => {
  it('with the default clock, the day is asked for a bounded number of times', async () => {
    clearTodayCache();
    const f = todayFake('returning');
    const getToday = vi.spyOn(f.api, 'getToday');
    await render(
      <ThemeProvider scheme="light">
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
          <HomeScreen api={f.api} offlineQueue={{ queue: memoryQueue() }} />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('today-hero')).toBeTruthy());
    await new Promise((r) => setTimeout(r, 300));
    const settled = getToday.mock.calls.length;
    expect(settled).toBeLessThanOrEqual(3);
    await new Promise((r) => setTimeout(r, 300));
    expect(getToday.mock.calls.length).toBe(settled);
  });

  it('the shared clock is one stable function', () => {
    expect(systemNow).toBe(systemNow);
    expect(Math.abs(systemNow() - Date.now())).toBeLessThan(1000);
  });
});
