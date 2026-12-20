// Phase 10 D13, PR-04 Screen B: Lock after, through the real gate. AT-PR4-03 (1 minute: 30 seconds away opens,
// 61 seconds locks) and AT-PR4-11 (Right away, but not for the camera, a picker or the share sheet).
// The phone's prompt is a stand-in; the clock is faked.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { AppLockGate, runWhenUnlocked } from '../../features/signin/AppLockGate';
import { setAppLock, setLockAfter, withAyoreniOpenedUi } from '../../services/security/app-lock';
import { emitAppState } from './support/react-native';

const START = new Date('2026-12-12T09:00:00Z').getTime();
const locked = () => screen.queryByTestId('app-lock-screen') !== null;
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(5); });
const goAway = async () => { await act(async () => emitAppState('background')); await settle(); };
const comeBack = async () => { await act(async () => emitAppState('active')); await settle(); };
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(START);
  await setAppLock(true);
  // The cold start is locked (H4): the first unlock succeeds, so each test begins inside the app. Later ones fail.
  let first = true;
  await render(
    <AppLockGate unlock={async () => { const ok = first; first = false; return ok; }}>
      <View testID="the-app" />
    </AppLockGate>,
  );
  await settle();
  await settle();
});

afterEach(async () => {
  // Let any opened-UI grace window close before the next test.
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  await cleanup();
  await setAppLock(false);
  await setLockAfter('now');
  vi.useRealTimers();
});

describe('Lock after 1 minute (AT-PR4-03)', () => {
  beforeEach(async () => {
    await setLockAfter('1m');
  });

  it('30 seconds in the background: opens without the lock screen', async () => {
    await goAway();
    expect(locked()).toBe(false);
    later(30_000);
    await comeBack();
    expect(locked()).toBe(false);
  });

  it('61 seconds in the background: locks', async () => {
    await goAway();
    later(61_000);
    await comeBack();
    expect(locked()).toBe(true);
  });
});

describe('Lock after 5 minutes', () => {
  it('4 minutes opens; 6 minutes locks', async () => {
    await setLockAfter('5m');
    await goAway();
    later(4 * 60_000);
    await comeBack();
    expect(locked()).toBe(false);
    await goAway();
    later(6 * 60_000);
    await comeBack();
    expect(locked()).toBe(true);
  });
});

describe('Right away, the default (AT-PR4-11)', () => {
  it('leaving the app locks it as it goes', async () => {
    await goAway();
    expect(locked()).toBe(true);
  });

  it('opening the camera, a picker or the share sheet does not lock it, and coming back does not either', async () => {
    await act(async () => {
      await withAyoreniOpenedUi(async () => {
        emitAppState('background');
        await Promise.resolve();
        emitAppState('active');
      });
    });
    await settle();
    expect(locked()).toBe(false);
  });

  it('switching to another app does lock it, even straight after the camera', async () => {
    await act(async () => {
      await withAyoreniOpenedUi(async () => {
        emitAppState('background');
        emitAppState('active');
      });
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(locked()).toBe(false);
    await goAway();
    expect(locked()).toBe(true);
  });
});

describe('with app lock off', () => {
  it('nothing locks, whatever the time away', async () => {
    await setAppLock(false);
    await setLockAfter('1m');
    await goAway();
    later(10 * 60_000);
    await comeBack();
    expect(locked()).toBe(false);
  });
});

describe('Release review S06: the lock is re-checked on return from our own pickers', () => {
  const awayInOwnUi = (ms: number) =>
    act(async () => {
      await withAyoreniOpenedUi(async () => {
        emitAppState('background');
        await Promise.resolve();
        later(ms);
        emitAppState('active');
      });
    });

  it('a quick trip to the camera or share sheet still does not lock', async () => {
    await awayInOwnUi(20_000);
    await settle();
    expect(locked()).toBe(false);
  });

  it('a long stay in a picker locks on return, so no health data is left showing', async () => {
    await awayInOwnUi(10 * 60_000);
    await settle();
    expect(locked()).toBe(true);
  });

  it('with Lock after 5 minutes, 4 minutes in a picker opens and 6 locks', async () => {
    await setLockAfter('5m');
    await awayInOwnUi(4 * 60_000);
    await settle();
    expect(locked()).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    await awayInOwnUi(6 * 60_000);
    await settle();
    expect(locked()).toBe(true);
  });
});

// H4 (security review 2026-12): a cold start with the lock on is locked before anything shows, and the app
// behind it is not even mounted.
describe('Cold start (H4)', () => {
  const App = () => <View testID="the-app" />;
  it('lock on: locked at start, app not mounted until the unlock succeeds', async () => {
    await cleanup();
    await setAppLock(true);
    let ok!: (v: boolean) => void;
    await render(<AppLockGate unlock={() => new Promise<boolean>((r) => (ok = r))}><App /></AppLockGate>);
    await settle();
    expect(locked()).toBe(true);
    expect(screen.queryByTestId('the-app')).toBeNull();
    await act(async () => ok(true));
    await settle();
    expect(locked()).toBe(false);
    expect(screen.queryByTestId('the-app')).not.toBeNull();
  });

  it('lock on and a failed unlock: stays locked and unmounted', async () => {
    await cleanup();
    await setAppLock(true);
    await render(<AppLockGate unlock={async () => false}><App /></AppLockGate>);
    await settle();
    expect(locked()).toBe(true);
    expect(screen.queryByTestId('the-app')).toBeNull();
  });

  it('lock off: the app opens without a lock screen', async () => {
    await cleanup();
    await setAppLock(false);
    await render(<AppLockGate unlock={async () => false}><App /></AppLockGate>);
    await settle();
    expect(locked()).toBe(false);
    expect(screen.queryByTestId('the-app')).not.toBeNull();
  });

  it('the lock setting cannot be read: fails closed (locked)', async () => {
    await cleanup();
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    const spy = vi.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('storage down'));
    // isAppLockOn swallows the error as "off", so the gate must treat the read itself as failing closed.
    await render(<AppLockGate unlock={async () => false}><App /></AppLockGate>);
    await settle();
    spy.mockRestore();
    expect(locked()).toBe(true);
    expect(screen.queryByTestId('the-app')).toBeNull();
  });

  it('a navigation asked for while locked waits for the unlock (notification tap on a cold start)', async () => {
    await cleanup();
    await setAppLock(true);
    let ok!: (v: boolean) => void;
    await render(<AppLockGate unlock={() => new Promise<boolean>((r) => (ok = r))}><App /></AppLockGate>);
    await settle();
    const nav = vi.fn();
    runWhenUnlocked(nav);
    expect(nav).not.toHaveBeenCalled();
    await act(async () => ok(true));
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(nav).toHaveBeenCalledTimes(1);
  });
});
