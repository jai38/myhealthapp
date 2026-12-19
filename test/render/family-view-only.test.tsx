// Phase 12 A1: a profile that is View only records and confirms nothing, even before the new screens exist.
// Today (Mark as Taken, the dose sheet, the queue) and the reading flow's Confirm buttons. Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { installPreviewApi } from '../../features/dev-preview/previewApi';
import { previewScenario } from '../../features/dev-preview/fixtures';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import { FAKE_NOW_ISO } from '../../features/dev-preview/medicinesFake';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import { clearTodayCache, useToday } from '../../features/today/useToday';
import { allDoses } from '../../features/today/todayModel';
import HomeScreen from '../../features/today/HomeScreen';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { setActingProfile, type ActingProfile } from '../../services/profile/acting-profile';
import { memoryQueue } from './support/memoryQueue';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;
const DAY = '2026-11-06';
const NC = `tm-a-${DAY}-0800`;

const profile = (level: 'OWNER' | 'FULL' | 'VIEW'): ActingProfile => ({
  userId: 'usr_t_1',
  ownProfileId: 'profile-own-0001',
  profileId: level === 'OWNER' ? 'profile-own-0001' : 'profile-mom-0001',
  kind: level === 'OWNER' ? 'self' : 'managed',
  accessLevel: level,
  name: level === 'OWNER' ? 'Asha Test' : 'Mom Test',
  grantId: null,
});

let restore: (() => void) | null = null;
beforeEach(() => {
  clearTodayCache();
  restore = installPreviewApi(previewScenario('today', 'returning'));
});
afterEach(() => {
  restore?.();
  restore = null;
  setActingProfile(null);
});

async function mountToday(f: ReturnType<typeof todayFake>, queue = memoryQueue()) {
  await render(
    <ThemeProvider scheme="light">
      <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <HomeScreen api={f.api} now={now} offlineQueue={{ queue }} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
}
const settled = () => waitFor(() => expect(['today-hero', 'today-notice-error'].some((id) => screen.queryByTestId(id) !== null)).toBe(true));
const intakeCalls = (f: ReturnType<typeof todayFake>) => f.calls.filter((c) => c.method === 'recordIntake');

describe('Today on a View only profile', () => {
  it('shows no Mark as Taken, opens no dose sheet, and sends nothing', async () => {
    setActingProfile(profile('VIEW'));
    const f = todayFake('returning');
    await mountToday(f);
    await settled();
    expect(screen.queryByTestId('today-mark-taken')).toBeNull();
    await fireEvent.press(await screen.findByTestId(`today-row-${NC}-open`));
    expect(screen.queryByTestId('dose-update')).toBeNull();
    expect(intakeCalls(f)).toHaveLength(0);
  });

  it.each(['FULL', 'OWNER'] as const)('with %s access Mark as Taken is there', async (level) => {
    setActingProfile(profile(level));
    await mountToday(todayFake('returning'));
    await settled();
    expect(screen.getAllByTestId('today-mark-taken').length).toBeGreaterThan(0);
  });

  it('even if a write were reached, nothing is sent or queued', async () => {
    setActingProfile(profile('VIEW'));
    const f = todayFake('returning');
    const queue = memoryQueue();
    let hook!: ReturnType<typeof useToday>;
    const Probe = () => {
      hook = useToday(f.api, now, { queue });
      return null;
    };
    await render(
      <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <Probe />
      </ConnectivityContext.Provider>,
    );
    await waitFor(() => expect(hook.today).not.toBeNull());
    const dose = allDoses(hook.today!)[0]!;
    await expect(hook.markTaken(dose)).rejects.toMatchObject({ code: 'VIEW_ONLY' });
    await expect(hook.saveUpdate(dose, { status: 'taken', scheduledDate: dose.scheduledDate, scheduledTime: dose.scheduledTime })).rejects.toMatchObject({ code: 'VIEW_ONLY' });
    await expect(hook.undoTaken('entry-1', dose)).rejects.toMatchObject({ code: 'VIEW_ONLY' });
    expect(intakeCalls(f)).toHaveLength(0);
    expect(await queue.listAll()).toEqual([]);
  });
});

describe('record Confirm on a View only profile', () => {
  const called = (api: { calls: string[] }, prefix: string) => api.calls.some((c) => c.startsWith(prefix));

  async function mountReading(level: 'VIEW' | 'FULL') {
    setActingProfile(profile(level));
    const api = fakeReadingApi('prescription', {});
    await render(
      <ThemeProvider scheme="light">
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
          <ReadingFlow id="rec-new" nav={{ back: vi.fn(), goHome: vi.fn(), openRecord: vi.fn(), openReview: vi.fn() } as never} api={api} pollMs={3600000} />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );
    return api;
  }

  it('Confirm Type changes nothing for View only', async () => {
    const api = await mountReading('VIEW');
    await fireEvent.press(await screen.findByTestId('reading-confirm-type', {}, { timeout: 3000 }));
    await new Promise((r) => setTimeout(r, 50));
    expect(called(api, 'confirmType')).toBe(false);
    expect(api.snapshot().record.typeConfirmed ?? false).toBe(false);
  });

  it('Confirm Type works with Full access', async () => {
    const api = await mountReading('FULL');
    await fireEvent.press(await screen.findByTestId('reading-confirm-type', {}, { timeout: 3000 }));
    await waitFor(() => expect(called(api, 'confirmType:prescription')).toBe(true));
  });
});
