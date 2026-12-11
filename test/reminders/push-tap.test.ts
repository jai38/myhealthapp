// Plan v2 Phase 8 AT-NB-14: a tap on a phone notification that carries `data.notificationId` marks that bell item
// read (best effort, a 404 or any failure ignored) before opening its place, and without the id nothing extra
// happens. It writes no intake and no course change (rules 14 and 15). Synthetic ids only.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { ApiError } from '../../services/api/client';
import { handleReminderResponse, registerReminderResponses, resetHandledResponsesForTesting } from '../../services/reminders/engine';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { createNotificationsApi } from '../../services/notifications/notifications-client';
import { fakeNotifications, response } from './support';

const DEFAULT = 'expo.modules.notifications.actions.DEFAULT';
const DISMISS = 'expo.modules.notifications.actions.DISMISS';
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('AT-NB-14: a tap on a server push marks its item read, then opens its place', () => {
  let order: string[];
  let places: { phones: () => void; centre: () => void; markRead: ReturnType<typeof vi.fn> };
  let today: () => void;
  beforeEach(() => {
    resetHandledResponsesForTesting();
    order = [];
    today = vi.fn(() => void order.push('today'));
    places = {
      phones: vi.fn(() => void order.push('phones')),
      centre: vi.fn(() => void order.push('centre')),
      markRead: vi.fn(async (id: string) => void order.push(`read:${id}`)),
    };
  });

  it('new-phone push with a notificationId: read first, then Signed-in phones', async () => {
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone', notificationId: 'n-1' }, undefined, 'a'), today, undefined, places);
    expect(places.markRead).toHaveBeenCalledWith('n-1');
    expect(order).toEqual(['read:n-1', 'phones']);
    expect(today).not.toHaveBeenCalled();
  });

  it('without a notificationId nothing extra happens (no read, no place)', async () => {
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone' }, undefined, 'b'), today, undefined, places);
    expect(places.markRead).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it('an empty or non-text id counts as absent', async () => {
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone', notificationId: '' }, undefined, 'c'), today, undefined, places);
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone', notificationId: 7 }, undefined, 'd'), today, undefined, places);
    expect(places.markRead).not.toHaveBeenCalled();
  });

  it('a dismiss reads nothing and opens nothing', async () => {
    await handleReminderResponse(response(DISMISS, { type: 'new_phone', notificationId: 'n-2' }, undefined, 'e'), today, undefined, places);
    expect(places.markRead).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it('a push of another kind with an id marks it read and opens the Notifications centre', async () => {
    await handleReminderResponse(response(DEFAULT, { type: 'record_ready', notificationId: 'n-3' }, undefined, 'f'), today, undefined, places);
    expect(order).toEqual(['read:n-3', 'centre']);
  });

  it('a 404 from the read, or any failure, is ignored and the place still opens', async () => {
    places.markRead = vi.fn(async () => {
      throw new ApiError(404, 'NOT_FOUND', 'gone');
    });
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone', notificationId: 'n-4' }, undefined, 'g'), today, undefined, places);
    places.markRead = vi.fn(() => {
      throw new Error('offline');
    });
    await handleReminderResponse(response(DEFAULT, { type: 'new_phone', notificationId: 'n-5' }, undefined, 'h'), today, undefined, places);
    await tick();
    expect(order).toEqual(['phones', 'phones']);
  });

  it('the same response delivered twice (listener and cold start) reads once', async () => {
    const r = response(DEFAULT, { type: 'new_phone', notificationId: 'n-6' }, undefined, 'i');
    await handleReminderResponse(r, today, undefined, places);
    await handleReminderResponse(r, today, undefined, places);
    expect(places.markRead).toHaveBeenCalledTimes(1);
  });

  it('the registered listener passes the places through, and the read is POST /notifications/:id/read', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    const post = vi.fn(async () => ({ data: {} }));
    const api = createNotificationsApi({ get: vi.fn(), post } as never);
    const stop = registerReminderResponses(today, undefined, { ...places, markRead: (id) => api.markRead(id).catch(() => undefined) });
    n.fire(response(DEFAULT, { type: 'new_phone', notificationId: 'n/7' }, undefined, 'j'));
    await tick();
    expect(post).toHaveBeenCalledWith('/notifications/n%2F7/read');
    expect(places.phones).toHaveBeenCalledTimes(1);
    stop();
    setNotificationsModuleForTesting(null);
  });

  it('a medicine reminder tap is unchanged: it opens Today and reads nothing', async () => {
    await handleReminderResponse(response(DEFAULT, { type: 'medicine_reminder', courseIds: ['c1'] }, undefined, 'k'), today, undefined, places);
    expect(order).toEqual(['today']);
    expect(places.markRead).not.toHaveBeenCalled();
  });
});
