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

describe('T3-16 Today offline follows the clock', () => {
  it('a dose that became due after the last load can be recorded offline', async () => {
    const { today, offlineApi } = await loadThenGoOffline();
    const upcoming = allDoses(today)
      .filter((d) => d.status === 'UPCOMING')
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
    expect(upcoming, 'the fixture has an upcoming dose').toBeTruthy();
    // Ten minutes after that dose's time. The person takes the medicine and opens Ayoreni, still offline.
    clock = Date.parse(upcoming!.scheduledAt) + 10 * 60_000;
    await render(tree(offlineApi, true));
    await waitFor(() => expect(screen.getByTestId('today-hero')).toBeTruthy());
    const status = screen.getByTestId(`today-row-${doseKey(upcoming!)}-status`);
    expect(status).not.toHaveTextContent(/Upcoming/);
  });
});
