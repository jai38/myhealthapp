// TEST ONLY: a fake expo-notifications that remembers what was scheduled and lets a test fire responses.
import { vi } from 'vitest';

export interface Req {
  identifier: string;
  content: { title?: string; body?: string; data?: Record<string, unknown>; interruptionLevel?: string; categoryIdentifier?: string };
  trigger: Record<string, unknown>;
}

export function fakeNotifications(opts: { status?: 'granted' | 'denied' | 'undetermined'; canAskAgain?: boolean } = {}) {
  const store = new Map<string, Req>();
  const responseListeners: Array<(r: unknown) => void> = [];
  let status = opts.status ?? 'granted';
  const mod = {
    AndroidImportance: { HIGH: 4, DEFAULT: 3 },
    SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
    getPermissionsAsync: vi.fn(async (): Promise<{ status: string; canAskAgain: boolean }> => ({ status, canAskAgain: opts.canAskAgain ?? true })),
    requestPermissionsAsync: vi.fn(async (): Promise<{ status: string; canAskAgain: boolean }> => {
      status = 'granted';
      return { status, canAskAgain: true };
    }),
    setNotificationChannelAsync: vi.fn(async (_id: string, _cfg: { name: string; importance: number }) => undefined),
    deleteNotificationChannelAsync: vi.fn(async () => undefined),
    setNotificationCategoryAsync: vi.fn(async () => undefined),
    setNotificationHandler: vi.fn(),
    scheduleNotificationAsync: vi.fn(async (r: Req) => {
      store.set(r.identifier, r);
      return r.identifier;
    }),
    cancelScheduledNotificationAsync: vi.fn(async (id: string) => {
      store.delete(id);
    }),
    cancelAllScheduledNotificationsAsync: vi.fn(async () => store.clear()),
    getAllScheduledNotificationsAsync: vi.fn(async () => [...store.values()]),
    dismissAllNotificationsAsync: vi.fn(async () => undefined),
    getLastNotificationResponseAsync: vi.fn(async () => null),
    addNotificationResponseReceivedListener: vi.fn((fn: (r: unknown) => void) => {
      responseListeners.push(fn);
      return { remove: () => undefined };
    }),
  };
  return {
    mod,
    store,
    fire: (r: unknown) => responseListeners.forEach((l) => l(r)),
    setStatus: (s: 'granted' | 'denied' | 'undetermined') => {
      status = s;
    },
  };
}

export const response = (actionIdentifier: string, data: unknown, content: Record<string, unknown> = { title: 'Time for your medicine', body: 'Open Ayoreni to see which ones' }, id = 'n-1') => ({
  actionIdentifier,
  notification: { date: 1, request: { identifier: id, content: { ...content, data } } },
});
