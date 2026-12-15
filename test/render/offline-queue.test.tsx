// Phase 10 T11 (D14, ED-01 §6): the offline dose queue on Today. AT-ED-06, 07, 08 and the invariants for
// rules 14 and 15, light and dark. Synthetic data only (Asha Test, "Testmed A 500 mg").
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { installPreviewApi } from '../../features/dev-preview/previewApi';
import { previewScenario } from '../../features/dev-preview/fixtures';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import { FAKE_NOW_ISO } from '../../features/dev-preview/medicinesFake';
import { clearTodayCache } from '../../features/today/useToday';
import HomeScreen from '../../features/today/HomeScreen';
import { memoryQueue } from './support/memoryQueue';
import { renderPreview } from './support/renderPreview';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;
const DAY = '2026-11-06';
const DUE = `tm-b-${DAY}-1000`; // Testmed B 20 mg, Due now
const NC = `tm-a-${DAY}-0800`; // Testmed A 500 mg, Not confirmed
const press = async (id: string) => void (await fireEvent.press(screen.getByTestId(id)));
const status = (id: string) => screen.getByTestId(`today-row-${id}-status`);
const intakeCalls = (f: ReturnType<typeof todayFake>) => f.calls.filter((c) => c.method === 'recordIntake');

let restore: (() => void) | null = null;
beforeEach(() => {
  clearTodayCache();
  restore = installPreviewApi(previewScenario('today', 'returning'));
});
afterEach(() => {
  restore?.();
  restore = null;
});

type Q = ReturnType<typeof memoryQueue>;
const tree = (f: ReturnType<typeof todayFake>, queue: Q, offline: boolean, theme: 'light' | 'dark') => (
  <ThemeProvider scheme={theme}>
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
      <HomeScreen api={f.api} now={now} offlineQueue={{ queue }} />
    </ConnectivityContext.Provider>
  </ThemeProvider>
);
async function mount(opts: { offline?: boolean; theme?: 'light' | 'dark'; f?: ReturnType<typeof todayFake>; queue?: Q } = {}) {
  const f = opts.f ?? todayFake('returning');
  const queue = opts.queue ?? memoryQueue();
  const view = await render(tree(f, queue, opts.offline ?? false, opts.theme ?? 'light'));
  await waitFor(() => expect(screen.getByTestId('today-hero')).toBeTruthy());
  return {
    f,
    queue,
    goOnline: () => view.rerender(tree(f, queue, false, opts.theme ?? 'light')),
  };
}

describe.each(['light', 'dark'] as const)('offline dose updates (%s)', (theme) => {
  it('AT-ED-06: Mark as Taken offline shows "Not sent yet" and the Today line, then sends once when online', async () => {
    const { f, queue, goOnline } = await mount({ offline: true, theme });
    await press('today-mark-taken');
    expect(await screen.findByTestId(`today-row-${DUE}-unsent`)).toHaveTextContent(/Not sent yet/);
    expect(screen.getByTestId('today-unsent-line')).toHaveTextContent(new RegExp(t('edge.updateWaiting')));
    expect(intakeCalls(f)).toHaveLength(0);
    // The queued entry holds the tap time and no names.
    const [entry] = await queue.list();
    expect(entry).toMatchObject({ courseId: 'tm-b', scheduledDate: DAY, scheduledTime: '10:00', status: 'taken', actualAt: new Date(NOW).toISOString() });
    expect(JSON.stringify(entry)).not.toMatch(/Testmed/);

    await goOnline();
    await waitFor(() => expect(screen.queryByTestId('today-unsent-line')).toBeNull());
    expect(screen.queryByTestId(`today-row-${DUE}-unsent`)).toBeNull();
    // One entry on the server, sent with the tap time and the client id.
    expect(intakeCalls(f)).toHaveLength(1);
    expect(f.intakeBodies[0]).toMatchObject({ status: 'taken', actualAt: new Date(NOW).toISOString(), clientEntryId: entry?.id });
    expect(f.courses.find((c) => c.id === 'tm-b')?.history.filter((h) => h.scheduledTime === '10:00')).toHaveLength(1);
    expect(status(DUE)).toHaveTextContent(/Taken/);
    expect(await queue.count()).toBe(0);
  });

  it('two updates read "2 updates waiting to send"', async () => {
    const { queue } = await mount({ offline: true, theme });
    await press('today-mark-taken');
    await screen.findByTestId('today-unsent-line');
    await queue.enqueueRecord({ courseId: 'tm-a', scheduledDate: DAY, scheduledTime: '08:00', status: 'skipped' }, new Date(NOW));
    await waitFor(() => expect(screen.getByTestId('today-unsent-line')).toHaveTextContent(/2 updates waiting to send/));
  });

  it('AT-ED-07: Taken then Undo offline sends nothing, now or later', async () => {
    const { f, queue, goOnline } = await mount({ offline: true, theme });
    await press('today-mark-taken');
    await screen.findByTestId('today-undo-toast');
    await fireEvent.press(screen.getByTestId('today-undo-toast-undo'));
    await waitFor(() => expect(screen.queryByTestId(`today-row-${DUE}-unsent`)).toBeNull());
    expect(screen.queryByTestId('today-unsent-line')).toBeNull();
    expect(status(DUE)).toHaveTextContent(/Due now/);
    expect(await queue.count()).toBe(0);
    await goOnline();
    await new Promise((r) => setTimeout(r, 30));
    expect(intakeCalls(f)).toHaveLength(0);
    expect(f.calls.filter((c) => c.method === 'deleteIntake')).toHaveLength(0);
  });

  it('AT-ED-08: the other phone recorded the dose first: a refused item, the server entry wins, nothing is overwritten', async () => {
    const f = todayFake('returning');
    // The other phone skipped the 8:00 dose of Testmed A.
    await f.api.recordIntake('tm-a', { status: 'skipped', scheduledDate: DAY, scheduledTime: '08:00' });
    const queue = memoryQueue();
    await queue.enqueueRecord({ courseId: 'tm-a', scheduledDate: DAY, scheduledTime: '08:00', status: 'taken' }, new Date(NOW));
    await mount({ f, queue, theme, offline: false });
    const item = await screen.findByTestId(/^today-refused-(?!ok)/);
    expect(item).toHaveTextContent(new RegExp(t('edge.refusedTitle')));
    expect(item).toHaveTextContent(/Testmed A 500 mg/);
    expect(item).toHaveTextContent(/8:00 AM/);
    // The server's entry shows; the phone's Taken was dropped.
    await waitFor(() => expect(status(NC)).toHaveTextContent(/Skipped/));
    expect(f.courses.find((c) => c.id === 'tm-a')?.history.filter((h) => h.scheduledTime === '08:00')).toHaveLength(1);
    expect(screen.queryByTestId('today-unsent-line')).toBeNull();
    // It stays until the person says OK.
    expect((await queue.refused()).length).toBe(1);
    await fireEvent.press(screen.getByTestId(/^today-refused-ok-/));
    await waitFor(() => expect(screen.queryByText(t('edge.refusedTitle'))).toBeNull());
    expect((await queue.refused()).length).toBe(0);
  });

  it('a gone medicine (404) is also a refused item, with a plain name', async () => {
    const f = todayFake('returning');
    const queue = memoryQueue();
    await queue.enqueueRecord({ courseId: 'tm-gone', scheduledDate: DAY, scheduledTime: '12:00', status: 'taken' }, new Date(NOW));
    await mount({ f, queue, theme });
    const item = await screen.findByTestId(/^today-refused-(?!ok)/);
    expect(item).toHaveTextContent(/^.*Medicine · 12:00 PM/);
    expect(item).not.toHaveTextContent(/Testmed/);
  });

  it('a connection that drops mid-request keeps the tap with the same client id, so a send that got through is one entry', async () => {
    const f = todayFake('returning');
    f.failIntake = new ApiError(0, 'NETWORK_ERROR', 'lost');
    const { queue } = await mount({ f, theme });
    await press('today-mark-taken');
    await waitFor(() => expect(screen.getByTestId(`today-row-${DUE}-unsent`)).toBeTruthy());
    const [kept] = await queue.list();
    expect(kept?.id).toBe(f.intakeBodies[0]?.clientEntryId);
  });
});

describe('invariants: rules 14 and 15', () => {
  it('opening Today, a reload or coming back online with an empty queue records nothing', async () => {
    const { f, goOnline } = await mount({ offline: true });
    await goOnline();
    await new Promise((r) => setTimeout(r, 30));
    expect(intakeCalls(f)).toHaveLength(0);
    expect(status(NC)).toHaveTextContent(/Not confirmed/);
  });

  it('a signed-out phone queues nothing', async () => {
    const queue = memoryQueue(null);
    const { f } = await mount({ offline: true, queue });
    await press('today-mark-taken');
    await new Promise((r) => setTimeout(r, 30));
    expect(await queue.count()).toBe(0);
    expect(intakeCalls(f)).toHaveLength(0);
    expect(screen.queryByTestId('today-unsent-line')).toBeNull();
  });

  it('reminders, notifications and the app status code never touch the queue or write an intake', () => {
    const root = path.resolve(__dirname, '../..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) files.push(p);
      }
    };
    for (const d of ['services/reminders', 'services/notifications', 'features/notifications', 'features/notificationCentre', 'services/app-status']) walk(path.join(root, d));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/offline\/dose-queue|enqueueRecord|recordIntake|clientEntryId/);
    }
  });

  it('only the explicit taps enqueue: enqueueRecord is called from the Today actions and nowhere else in the app', () => {
    const root = path.resolve(__dirname, '../..');
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name === 'test' || e.name === '.git') continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name) && /\.enqueue(Record|Undo)\(/.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(root, p));
      }
    };
    for (const d of ['app', 'features', 'services']) walk(path.join(root, d));
    // The dev preview seeds its synthetic states; the real callers are the Today actions.
    expect(hits.filter((h) => !h.startsWith('features/dev-preview')).sort()).toEqual(['features/today/useToday.ts']);
  });
});

describe.each(['light', 'dark'] as const)('the preview states render (%s)', (theme) => {
  it('queued: rows say "Not sent yet" and the Today line shows', async () => {
    const queue = memoryQueue();
    await queue.enqueueRecord({ courseId: 'tm-b', scheduledDate: DAY, scheduledTime: '10:00', status: 'taken', actualAt: new Date(NOW).toISOString() }, new Date(NOW));
    await queue.enqueueRecord({ courseId: 'tm-a', scheduledDate: DAY, scheduledTime: '08:00', status: 'skipped' }, new Date(NOW));
    await mount({ offline: true, theme, queue });
    expect(await screen.findByTestId('today-unsent-line')).toHaveTextContent(/2 updates waiting to send/);
    expect(screen.getByTestId(`today-row-${DUE}-unsent`)).toBeTruthy();
    expect(screen.getByTestId(`today-row-${NC}-unsent`)).toBeTruthy();
  });
});

describe('the dev preview states', () => {
  it('offline-queued: two updates waiting, both rows "Not sent yet"', async () => {
    await renderPreview('today', 'offline-queued');
    expect(await screen.findByTestId('today-unsent-line')).toHaveTextContent(/2 updates waiting to send/);
    expect(screen.getByTestId(`today-row-${DUE}-unsent`)).toBeTruthy();
    expect(screen.getByTestId(`today-row-${NC}-unsent`)).toBeTruthy();
  });

  it('refused: both refused items show until OK', async () => {
    await renderPreview('today', 'refused');
    await waitFor(() => expect(screen.getAllByText(t('edge.refusedTitle'))).toHaveLength(2));
    expect(screen.queryByTestId('today-unsent-line')).toBeNull();
  });
});
