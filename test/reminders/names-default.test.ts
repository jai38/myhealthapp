// Release review S06: medicine names on lock-screen reminders are off by default, and stay off when storage fails.
import { describe, expect, it, vi } from 'vitest';

describe('Show medicine names default', () => {
  it('is off before anything is read or saved', async () => {
    vi.resetModules();
    vi.doMock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(async () => null), setItem: vi.fn(), removeItem: vi.fn() } }));
    const s = await import('../../services/reminders/settings');
    expect(s.showMedicineNames()).toBe(false);
    expect(await s.loadShowMedicineNames()).toBe(false);
  });

  it('stays off when the stored value is unreadable or unexpected', async () => {
    vi.resetModules();
    vi.doMock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(async () => { throw new Error('no'); }), setItem: vi.fn(), removeItem: vi.fn() } }));
    const bad = await import('../../services/reminders/settings');
    expect(await bad.loadShowMedicineNames()).toBe(false);
    vi.resetModules();
    vi.doMock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(async () => 'true'), setItem: vi.fn(), removeItem: vi.fn() } }));
    const odd = await import('../../services/reminders/settings');
    expect(await odd.loadShowMedicineNames()).toBe(false);
  });
});
