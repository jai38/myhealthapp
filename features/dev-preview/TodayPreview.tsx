// DEV ONLY. The real Today screen (S06, S07) over the in-memory medicines API, with synthetic data
// and a fixed clock of 10:30 on 6 November 2026 (Asia/Kolkata).
import React, { useMemo } from 'react';
import HomeScreen from '../today/HomeScreen';
import { FAKE_NOW_ISO, FAKE_TODAY } from './medicinesFake';
import { todayFake } from './todayFixtures';
import { scheduleItem } from './notificationCentreFake';
import { createDoseQueue, type DoseQueue } from '../../services/offline/dose-queue';
import type { SnapshotStorage } from '../../services/emergency/card-snapshot';
import { feedStore } from '../../services/notifications/feed-store';
import type { NotificationsApi } from '../../services/notifications/notifications-client';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;

/** A queue held in memory for one preview state (no secure store, no phone). Synthetic ids and doses only. */
function previewQueue(state: string): DoseQueue {
  const map = new Map<string, string>();
  const storage: SnapshotStorage = {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => void map.set(k, v),
    remove: async (k) => void map.delete(k),
  };
  let n = 0;
  const queue = createDoseQueue({ storage, auth: { getSession: () => ({ userId: 'preview-user' }) }, newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` });
  const tapped = new Date(NOW - 2 * 60_000);
  const key = (courseId: string, scheduledTime: string) => ({ courseId, scheduledDate: FAKE_TODAY, scheduledTime });
  if (state === 'offline-queued') {
    void queue.enqueueRecord({ ...key('tm-b', '10:00'), status: 'taken', actualAt: tapped.toISOString() }, tapped);
    void queue.enqueueRecord({ ...key('tm-a', '08:00'), status: 'skipped', skipReason: 'RAN_OUT' }, tapped);
  }
  if (state === 'refused') {
    void queue.enqueueRecord({ ...key('tm-a', '08:00'), status: 'taken' }, tapped).then((e) => e && queue.settle(e.id, { refused: 'exists' }, tapped));
    void queue.enqueueRecord({ ...key('tm-gone', '12:00'), status: 'taken' }, tapped).then((e) => e && queue.settle(e.id, { refused: 'gone' }, tapped));
  }
  return queue;
}

export function TodayStatePreview({ state }: { state: string }) {
  const f = useMemo(() => todayFake(state), [state]);
  const queue = useMemo(() => previewQueue(state), [state]);
  // The synthetic feed for the state that shows the "Your schedule is back" card; the other states keep their own.
  // The preview has no focus event, so the feed this phone last read is seeded for the state that needs it.
  useMemo(() => {
    if (state === 'scheduleBack') feedStore.setFeed({ count: 1, unreadCount: 1, attention: [scheduleItem()], updates: [] }, NOW);
  }, [state]);
  const notifications = useMemo(
    () =>
      state === 'scheduleBack'
        ? ({
            list: async () => ({ count: 1, unreadCount: 1, attention: [scheduleItem()], updates: [] }),
            dismiss: async (id: string) => ({ ...scheduleItem(), id, dismissed: true }),
          } as Pick<NotificationsApi, 'list' | 'dismiss'>)
        : undefined,
    [state],
  );
  return <HomeScreen api={f.api} now={now} notifications={notifications} offlineQueue={{ queue }} />;
}
