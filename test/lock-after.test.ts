// Phase 10 D13 / PR-04 Screen B: Lock after, and "leaving for something Ayoreni opened doesn't count".
// AT-PR4-03 and AT-PR4-11. The clock is passed in, so nothing here waits.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stored = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (k: string) => stored.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => void stored.set(k, v)),
    removeItem: vi.fn(async (k: string) => void stored.delete(k)),
  },
}));

import {
  getLockAfter,
  isAyoreniOpenedUiActive,
  lockAfterMs,
  parseLockAfter,
  setLockAfter,
  shouldLockOnReturn,
  withAyoreniOpenedUi,
} from '../services/security/app-lock';

const T0 = 1_800_000_000_000;

describe('Lock after: the choices', () => {
  beforeEach(() => stored.clear());

  it('is Right away unless the person chose otherwise, and unknown values fall back to it', async () => {
    expect(await getLockAfter()).toBe('now');
    expect(parseLockAfter('15m')).toBe('now');
    expect(parseLockAfter(null)).toBe('now');
    expect(parseLockAfter('1m')).toBe('1m');
    expect(parseLockAfter('5m')).toBe('5m');
  });

  it('stores the choice on this phone', async () => {
    await setLockAfter('5m');
    expect(await getLockAfter()).toBe('5m');
    await setLockAfter('now');
    expect(await getLockAfter()).toBe('now');
  });

  it('is 0, 1 and 5 minutes', () => {
    expect([lockAfterMs('now'), lockAfterMs('1m'), lockAfterMs('5m')]).toEqual([0, 60_000, 300_000]);
  });
});

describe('Lock after: when the app comes back (AT-PR4-03)', () => {
  const back = (choice: 'now' | '1m' | '5m', awayMs: number, over: Partial<Parameters<typeof shouldLockOnReturn>[0]> = {}) =>
    shouldLockOnReturn({ enabled: true, choice, leftAt: T0, now: T0 + awayMs, ...over });

  it('1 minute: 30 seconds away opens without the lock screen; 61 seconds locks', () => {
    expect(back('1m', 30_000)).toBe(false);
    expect(back('1m', 61_000)).toBe(true);
    expect(back('1m', 60_000)).toBe(true);
  });

  it('5 minutes: 4 minutes opens; 5 minutes locks', () => {
    expect(back('5m', 4 * 60_000)).toBe(false);
    expect(back('5m', 5 * 60_000)).toBe(true);
  });

  it('Right away locks however short the time away', () => {
    expect(back('now', 0)).toBe(true);
    expect(back('now', 500)).toBe(true);
  });

  it('never locks with app lock off, or when the move away did not count', () => {
    expect(back('now', 600_000, { enabled: false })).toBe(false);
    expect(back('1m', 600_000, { leftAt: null })).toBe(false);
  });

  it('a clock that moved backwards locks rather than guess the person was away briefly', () => {
    expect(back('5m', -10_000)).toBe(true);
  });
});

describe('withAyoreniOpenedUi (AT-PR4-11)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is open while the wrapped call runs, and a moment after, then closes', async () => {
    expect(isAyoreniOpenedUiActive()).toBe(false);
    let release!: () => void;
    const pending = withAyoreniOpenedUi(() => new Promise<string>((resolve) => (release = () => resolve('photo'))));
    expect(isAyoreniOpenedUiActive()).toBe(true);
    release();
    expect(await pending).toBe('photo');
    // The foreground event can land just after the call settles.
    expect(isAyoreniOpenedUiActive()).toBe(true);
    await vi.advanceTimersByTimeAsync(1100);
    expect(isAyoreniOpenedUiActive()).toBe(false);
  });

  it('closes even when the wrapped call throws, and passes the error on', async () => {
    await expect(withAyoreniOpenedUi(async () => Promise.reject(new Error('camera failed')))).rejects.toThrow('camera failed');
    await vi.advanceTimersByTimeAsync(1100);
    expect(isAyoreniOpenedUiActive()).toBe(false);
  });

  it('nested calls keep it open until the last one is done', async () => {
    const a = withAyoreniOpenedUi(async () => 1);
    const b = withAyoreniOpenedUi(async () => 2);
    await Promise.all([a, b]);
    await vi.advanceTimersByTimeAsync(500);
    expect(isAyoreniOpenedUiActive()).toBe(true);
    await vi.advanceTimersByTimeAsync(700);
    expect(isAyoreniOpenedUiActive()).toBe(false);
  });
});

describe('Release review S06: own pickers get a brief grace only', () => {
  const back = (choice: 'now' | '1m' | '5m', awayMs: number) =>
    shouldLockOnReturn({ enabled: true, choice, leftAt: T0, now: T0 + awayMs, ownUi: true });

  it('Right away: 20 seconds in the camera opens, 61 seconds locks', () => {
    expect(back('now', 20_000)).toBe(false);
    expect(back('now', 61_000)).toBe(true);
  });

  it('never waits less than the chosen time, and never lets a long stay through', () => {
    expect(back('5m', 4 * 60_000)).toBe(false);
    expect(back('5m', 5 * 60_000)).toBe(true);
    expect(back('1m', 61_000)).toBe(true);
  });

  it('a clock that went backwards locks', () => {
    expect(shouldLockOnReturn({ enabled: true, choice: 'now', leftAt: T0, now: T0 - 1, ownUi: true })).toBe(true);
  });
});
