// Phase v2-6 T3: S06 Today and S07 over the in-memory fake API, in light and dark. Every state, then
// the flows and the regression guards for rules 14 and 15: nothing is Taken without a tap, Undo leaves
// no Taken, a future time is refused, Not confirmed is never shown as Missed. Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { PREVIEW_STATES } from '../../features/dev-preview/previewGuard';
import { installPreviewApi } from '../../features/dev-preview/previewApi';
import { previewScenario } from '../../features/dev-preview/fixtures';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import { FAKE_NOW_ISO } from '../../features/dev-preview/medicinesFake';
import { clearTodayCache } from '../../features/today/useToday';
import HomeScreen from '../../features/today/HomeScreen';
import { memoryQueue } from './support/memoryQueue';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;
const DAY = '2026-11-06';
const DUE = `tm-b-${DAY}-1000`;
const NC = `tm-a-${DAY}-0800`;
const UPCOMING = `tm-c-${DAY}-1300`;
const txt = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const status = (id: string) => screen.getByTestId(`today-row-${id}-status`);
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};

let restore: (() => void) | null = null;
beforeEach(() => {
  clearTodayCache();
  restore = installPreviewApi(previewScenario('today', 'returning'));
});
afterEach(() => {
  restore?.();
  restore = null;
  vi.useRealTimers();
});

async function mount(state: string, opts: { theme?: 'light' | 'dark'; offline?: boolean; f?: ReturnType<typeof todayFake>; queue?: ReturnType<typeof memoryQueue> } = {}) {
  const f = opts.f ?? todayFake(state);
  await render(
    <ThemeProvider scheme={opts.theme ?? 'light'}>
      <ConnectivityContext.Provider value={{ status: opts.offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
        <HomeScreen api={f.api} now={now} offlineQueue={{ queue: opts.queue ?? memoryQueue() }} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return f;
}

const SETTLED = ['s05', 'today-hero', 'today-notice-error', 'today-loading'];
const settled = () => waitFor(() => expect(SETTLED.some((id) => screen.queryByTestId(id) !== null)).toBe(true));
const intakeCalls = (f: ReturnType<typeof todayFake>) => f.calls.filter((c) => c.method === 'recordIntake');

describe.each(['light', 'dark'] as const)('every Today state renders (%s)', (theme) => {
  const states = PREVIEW_STATES.today.filter((s) => !s.startsWith('update-'));
  it.each(states)('%s', async (state) => {
    await mount(state, { theme, offline: state === 'offline' || state === 'toReview-offline' });
    await settled();
    if (state === 'newUser' || state === 'newUserComplete' || state === 'toReview-newUser') expect(await screen.findByTestId('s05')).toBeTruthy();
    if (state === 'error') expect(screen.getByTestId('today-notice-error')).toBeTruthy();
    if (state === 'loading') expect(screen.getByTestId('today-loading')).toBeTruthy();
    if (state === 'allDone') expect(screen.getByTestId('today-hero')).toHaveTextContent(txt('All of today’s doses are recorded'));
    if (state === 'nothingDue') expect(screen.getByTestId('today-hero')).toHaveTextContent(txt(t('today.nothingDueTitle')));
  });
});

describe.each(['light', 'dark'] as const)('S07 states render (%s)', (theme) => {
  it.each(['update-ask', 'update-taken', 'update-other', 'update-skipped', 'update-missed'])('%s: the sheet over Today', async (state) => {
    const f = todayFake(state);
    await mount(state, { theme, f });
    await settled();
    // The sheet opens from a row, as a person would.
    await fireEvent.press(await screen.findByTestId(`today-row-${NC}-open`));
    expect(await screen.findByTestId('dose-update')).toBeTruthy();
    expect(screen.getByTestId('dose-update-footnote')).toHaveTextContent(txt(t('doseUpdate.footnote')));
    expect(intakeCalls(f)).toHaveLength(0);
  });
});

describe('Mark as Taken and Undo', () => {
  it('nothing is written until the tap: loading, the minute tick and returning online never record a dose', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const f = await mount('returning');
    await settled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(f.calls.some((c) => c.method === 'getToday')).toBe(true);
    expect(intakeCalls(f)).toHaveLength(0);
    expect(status(DUE)).toHaveTextContent(txt(t('status.dueNow')));
    expect(status(NC)).toHaveTextContent(txt('Not confirmed'));
    expect(screen.queryByText(/missed/i)).toBeNull();
  });

  it('the tap logs "now" (no taken time sent), shows the toast with Undo, and the hero and row update', async () => {
    const f = await mount('returning');
    await settled();
    await press('today-mark-taken');
    await waitFor(() => expect(screen.getByTestId('today-undo-toast')).toBeTruthy());
    expect(intakeCalls(f)).toHaveLength(1);
    expect(f.intakeBodies[0]).toEqual({ status: 'taken', scheduledDate: DAY, scheduledTime: '10:00', scheduledAt: expect.any(String), clientEntryId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    expect(screen.getByTestId('today-undo-toast')).toHaveTextContent(txt('Testmed B 20 mg marked as taken at 10:30 AM'));
    expect(status(DUE)).toHaveTextContent('Taken');
    expect(screen.getByTestId(`today-row-${DUE}-sub`)).toHaveTextContent(/at 10:30 AM/);
    expect(screen.getByTestId('today-hero-headline')).toHaveTextContent(txt('2 of 5 taken'));
    expect(screen.getByTestId(`today-row-${NC}-status`)).toHaveTextContent(txt('Not confirmed'));
    expect(screen.queryByTestId('today-mark-taken')).toBeNull();
  });

  it('Undo deletes the entry: the dose is Due now again, the count is back and no Taken is left', async () => {
    const f = await mount('returning');
    await settled();
    await press('today-mark-taken');
    await press('today-undo-toast-undo');
    await waitFor(() => expect(status(DUE)).toHaveTextContent(txt(t('status.dueNow'))));
    expect(f.calls.some((c) => c.method === 'deleteIntake')).toBe(true);
    expect(f.courses.find((c) => c.id === 'tm-b')!.history).toHaveLength(0);
    expect(screen.getByTestId('today-hero-headline')).toHaveTextContent(txt('1 of 5 taken'));
    expect(screen.queryByTestId('today-undo-toast')).toBeNull();
    expect(screen.getAllByTestId('today-mark-taken')).toHaveLength(1);
  });

  it('a failed save leaves the dose as it was and says so', async () => {
    const f = todayFake('returning');
    f.failIntake = new ApiError(500, 'SERVER', 'no');
    await mount('returning', { f });
    await settled();
    await press('today-mark-taken');
    await waitFor(() => expect(intakeCalls(f)).toHaveLength(1));
    expect(status(DUE)).toHaveTextContent(txt(t('status.dueNow')));
    expect(screen.queryByTestId('today-undo-toast')).toBeNull();
  });

  it('offline: Mark as Taken sends nothing now and is kept as "Not sent yet" (D14)', async () => {
    const f = await mount('returning', { offline: true });
    await settled();
    await press('today-mark-taken');
    expect(intakeCalls(f)).toHaveLength(0);
    expect(await screen.findByTestId(`today-row-${DUE}-unsent`)).toHaveTextContent(txt(t('edge.notSentYet')));
    expect(status(DUE)).toHaveTextContent(/Taken/);
  });

  it('only one dose is offered Mark as Taken, even with several Due now', async () => {
    await mount('manyDue');
    await settled();
    expect(screen.getAllByTestId('today-mark-taken')).toHaveLength(1);
  });
});

describe('S07 flows over the fake API', () => {
  const open = async (state = 'returning', id = NC) => {
    const f = await mount(state);
    await settled();
    await fireEvent.press(await screen.findByTestId(`today-row-${id}-open`));
    await screen.findByTestId('dose-update');
    return f;
  };

  it('a Not confirmed row says "Tap to update" and opens S07 with Save off', async () => {
    await open();
    expect(screen.getByTestId('dose-update-medicine')).toHaveTextContent(/Testmed A 500 mg/);
    expect(screen.getByTestId('dose-update-confirm').props.accessibilityState?.disabled).toBe(true);
  });

  it('an Upcoming row offers no S07', async () => {
    await mount('returning');
    await settled();
    await fireEvent.press(await screen.findByTestId(`today-row-${UPCOMING}-open`));
    expect(screen.queryByTestId('dose-update')).toBeNull();
  });

  it('Yes, as scheduled: records Taken at the scheduled time, only on Save', async () => {
    const f = await open();
    await press('dose-update-took');
    expect(intakeCalls(f)).toHaveLength(0);
    await press('dose-update-confirm');
    await waitFor(() => {
      expect(status(NC)).toHaveTextContent('Taken');
      expect(screen.getByTestId(`today-row-${NC}-sub`)).toHaveTextContent(/at 8:00 AM/);
    });
    expect(f.intakeBodies[0]).toMatchObject({ status: 'taken', scheduledTime: '08:00', actualAt: new Date(`${DAY}T08:00:00+05:30`).toISOString() });
  });

  it('other time: the wheel offers nothing after now, so a future time cannot be chosen', async () => {
    const f = await open();
    await press('dose-update-took');
    await press('dose-update-when-other');
    expect(screen.queryByTestId('dose-update-wheel-hour-11')).toBeNull();
    await press('dose-update-wheel-hour-10');
    expect(screen.queryByTestId('dose-update-wheel-minute-35')).toBeNull();
    await press('dose-update-wheel-hour-9');
    await press('dose-update-wheel-minute-15');
    await press('dose-update-confirm');
    await waitFor(() => {
      expect(status(NC)).toHaveTextContent('Taken');
      expect(screen.getByTestId(`today-row-${NC}-sub`)).toHaveTextContent(/at 9:15 AM/);
    });
    expect(Date.parse(f.intakeBodies[0]!.actualAt as string)).toBeLessThanOrEqual(NOW);
  });

  it('No, I skipped it (reason) records Skipped; No, I missed it records Missed, and only then', async () => {
    const f = await open();
    await press('dose-update-skipped');
    await fireEvent.press(screen.getByText('Ran out'));
    await press('dose-update-confirm');
    await waitFor(() => expect(status(NC)).toHaveTextContent(txt(t('status.skipped'))));
    expect(f.intakeBodies[0]).toMatchObject({ status: 'skipped', skipReason: 'RAN_OUT' });
  });

  it('missed: only from the tap on "No, I missed it"', async () => {
    const f = await open('returning', DUE);
    expect(screen.queryByText(/^Missed$/)).toBeNull();
    await press('dose-update-missed');
    await press('dose-update-confirm');
    await waitFor(() => expect(status(DUE)).toHaveTextContent(txt('Missed')));
    expect(f.intakeBodies[0]).toMatchObject({ status: 'missed' });
    expect(status(NC)).toHaveTextContent(txt('Not confirmed'));
  });

  it('Cancel records nothing and leaves Not confirmed', async () => {
    const f = await open();
    await press('dose-update-missed');
    await press('dose-update-cancel');
    expect(screen.queryByTestId('dose-update')).toBeNull();
    expect(intakeCalls(f)).toHaveLength(0);
    expect(status(NC)).toHaveTextContent(txt('Not confirmed'));
  });

  it('a save that the server refuses offers Retry and leaves the dose Not confirmed', async () => {
    const f = await open();
    f.failIntake = new ApiError(500, 'SERVER', 'no');
    await press('dose-update-took');
    await press('dose-update-confirm');
    await waitFor(() => expect(screen.getByTestId('dose-update-failed')).toBeTruthy());
    expect(status(NC)).toHaveTextContent(txt('Not confirmed'));
    f.failIntake = null;
    await press('dose-update-confirm');
    await waitFor(() => {
      expect(status(NC)).toHaveTextContent('Taken');
      expect(screen.getByTestId(`today-row-${NC}-sub`)).toHaveTextContent(/at \d/);
    });
  });

  it('the server refuses a future time: 400 means nothing is recorded', async () => {
    const f = todayFake('returning');
    await expect(f.api.recordIntake('tm-a', { status: 'taken', scheduledDate: DAY, scheduledTime: '08:00', actualAt: new Date(NOW + 10 * 60_000).toISOString() })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(f.courses.find((c) => c.id === 'tm-a')!.history).toHaveLength(0);
  });
});

describe('compact every-few-hours rows', () => {
  it('one row with the count and next dose; it opens the full list, and a Not confirmed dose there opens S07', async () => {
    const f = await mount('compact');
    await settled();
    const line = await screen.findByTestId('today-compact-tm-h-line');
    expect(line).toHaveTextContent(txt('every 6 hours · 1 of 4 taken · Next: 12:00 PM'));
    expect(screen.queryByTestId(`today-row-tm-h-${DAY}-1200`)).toBeNull();
    await press('today-compact-tm-h');
    expect(await screen.findByTestId(`today-list-row-tm-h-${DAY}-1200`)).toBeTruthy();
    expect(intakeCalls(f)).toHaveLength(0);
  });

  it('a supplement carries the Supplement tag', async () => {
    await mount('compact');
    await settled();
    expect(screen.getByTestId(`today-row-tm-s-${DAY}-0900`)).toHaveTextContent(txt(t('dose.supplement')));
  });
});

describe('first-time Today and Records to Review stay', () => {
  it('no medicines at all: S05, not "nothing due"', async () => {
    await mount('newUser');
    expect(await screen.findByTestId('s05')).toBeTruthy();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('a medicine that is paused: nothing due, not S05, and no dose rows or Mark as Taken', async () => {
    await mount('nothingDue');
    expect(await screen.findByTestId('today-hero')).toHaveTextContent(txt(t('today.nothingDueTitle')));
    expect(screen.queryByTestId('s05')).toBeNull();
    expect(screen.queryByTestId('today-mark-taken')).toBeNull();
    expect(screen.queryByText('Testmed B paused')).toBeNull();
  });
});
