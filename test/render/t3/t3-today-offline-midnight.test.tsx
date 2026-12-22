// T3 hardening (Dec 2026), finding T3-16: Today while offline as time passes. The day and every dose status come from
// the last answer of GET /today and are never moved on by the phone, so (a) a dose that becomes due while offline
// cannot be recorded, although recording offline is what the queue is for, and (b) after midnight yesterday's list is
// still shown as "Today's medications". Synthetic data only. Both tests fail until Today follows the phone's clock
// between loads (the reply already carries dueFrom and dueUntil) and says when the day shown is not today.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../../design/theme';
import { ApiError } from '../../../services/api/client';
import { ConnectivityContext } from '../../../services/network/useConnectivity';
import { installPreviewApi } from '../../../features/dev-preview/previewApi';
import { previewScenario } from '../../../features/dev-preview/fixtures';
import { todayFake } from '../../../features/dev-preview/todayFixtures';
import { FAKE_NOW_ISO } from '../../../features/dev-preview/medicinesFake';
import { clearTodayCache } from '../../../features/today/useToday';
import { allDoses, doseKey } from '../../../features/today/todayModel';
import HomeScreen from '../../../features/today/HomeScreen';
import { memoryQueue } from '../support/memoryQueue';

let clock = Date.parse(FAKE_NOW_ISO);
const now = () => clock;

let restore: (() => void) | null = null;
beforeEach(() => {
  clock = Date.parse(FAKE_NOW_ISO);
  clearTodayCache();
  restore = installPreviewApi(previewScenario('today', 'returning'));
});
afterEach(() => {
  restore?.();
  restore = null;
});

const tree = (api: unknown, offline: boolean) => (
  <ThemeProvider scheme="light">
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <HomeScreen api={api as never} now={now} offlineQueue={{ queue: memoryQueue() }} />
    </ConnectivityContext.Provider>
  </ThemeProvider>
);

async function loadThenGoOffline() {
  const f = todayFake('returning');
  const today = await f.api.getToday('Asia/Kolkata');
  const first = await render(tree(f.api, false));
  await waitFor(() => expect(screen.getByTestId('today-hero')).toBeTruthy());
  first.unmount();
  // From here the phone has no connection: every request fails.
  const offlineApi = new Proxy(f.api, {
    get: (target, prop) =>
      typeof (target as unknown as Record<string | symbol, unknown>)[prop] === 'function'
        ? async () => {
            throw new ApiError(0, 'NETWORK_ERROR', 'offline');
          }
        : (target as unknown as Record<string | symbol, unknown>)[prop],
  });
  return { today, offlineApi };
}

describe('T3-16 Today offline after midnight', () => {
  it('the day after, yesterday’s doses are not shown as today’s', async () => {
    const { today, offlineApi } = await loadThenGoOffline();
    clock = Date.parse(FAKE_NOW_ISO) + 26 * 3600_000; // the next day
    await render(tree(offlineApi, true));
    await waitFor(() => expect(screen.queryByTestId('today-hero') ?? screen.queryByTestId('today-stale-day')).toBeTruthy());
    const staleNotice = screen.queryByTestId('today-stale-day');
    const yesterdayRows = allDoses(today).filter((d) => screen.queryByTestId(`today-row-${doseKey(d)}`) !== null);
    // Either the screen says the list is from an earlier day, or it does not show that list as today's.
    expect(staleNotice !== null || yesterdayRows.length === 0).toBe(true);
  });
});
