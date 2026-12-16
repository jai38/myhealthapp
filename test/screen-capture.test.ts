// Phase v2-11 T1: the pure and stored parts of the phone protections (screenshots setting, rooted state).
import { afterEach, describe, expect, it, vi } from 'vitest';

const stored = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (k: string) => stored.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => void stored.set(k, v)),
    removeItem: vi.fn(async (k: string) => void stored.delete(k)),
  },
}));

import * as Device from 'expo-device';
import { Platform } from 'react-native';
import {
  IOS_CAPTURE_BLOCK_CONFIRMED,
  captureBlockable,
  getAllowScreenshots,
  setAllowScreenshots,
  shouldBlockHealthScreens,
  subscribeAllowScreenshots,
} from '../services/security/screen-capture';
import { dismissRootedCard, getRootedState, rootedStateOf } from '../services/security/rooted';

const device = Device as unknown as { __setRooted: (v: boolean | Error) => void };
const platform = Platform as { OS: string };
const realOS = platform.OS;
afterEach(() => {
  stored.clear();
  platform.OS = realOS;
  device.__setRooted(false);
});

describe('screenshots setting', () => {
  it('is off by default, so health screens are blocked', async () => {
    expect(await getAllowScreenshots()).toBe(false);
    expect(shouldBlockHealthScreens(await getAllowScreenshots())).toBe(true);
  });

  it('is remembered on this phone and tells its listeners', async () => {
    const seen: boolean[] = [];
    const off = subscribeAllowScreenshots((on) => seen.push(on));
    await setAllowScreenshots(true);
    expect(await getAllowScreenshots()).toBe(true);
    expect(shouldBlockHealthScreens(true)).toBe(false);
    off();
    await setAllowScreenshots(false);
    expect(seen).toEqual([true]);
    expect(await getAllowScreenshots()).toBe(false);
  });

  it('shows the row on Android and, while the iPhone check holds, on iPhone; never on the web', () => {
    expect(captureBlockable('android')).toBe(true);
    expect(captureBlockable('ios')).toBe(IOS_CAPTURE_BLOCK_CONFIRMED);
    expect(captureBlockable('web')).toBe(false);
  });
});

describe('rooted phone', () => {
  it('is hidden, card or line by what was found and whether OK was pressed', () => {
    expect(rootedStateOf(false, false)).toBe('hidden');
    expect(rootedStateOf(false, true)).toBe('hidden');
    expect(rootedStateOf(true, false)).toBe('card');
    expect(rootedStateOf(true, true)).toBe('line');
  });

  it('shows the card once, then only the line after OK, for good', async () => {
    platform.OS = 'android';
    device.__setRooted(true);
    expect(await getRootedState()).toBe('card');
    await dismissRootedCard();
    expect(await getRootedState()).toBe('line');
  });

  it('a check that fails or a phone that is not changed says nothing', async () => {
    platform.OS = 'android';
    device.__setRooted(new Error('unsupported'));
    expect(await getRootedState()).toBe('hidden');
    device.__setRooted(false);
    expect(await getRootedState()).toBe('hidden');
  });

  it('is not asked on the web', async () => {
    platform.OS = 'web';
    device.__setRooted(true);
    expect(await getRootedState()).toBe('hidden');
  });
});
