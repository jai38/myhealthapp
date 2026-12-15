// DEV ONLY. The real Today screen (S06, S07) over the in-memory medicines API, with synthetic data
// and a fixed clock of 10:30 on 6 November 2026 (Asia/Kolkata).
import React, { useMemo } from 'react';
import HomeScreen from '../today/HomeScreen';
import { FAKE_NOW_ISO } from './medicinesFake';
import { todayFake } from './todayFixtures';
import { scheduleItem } from './notificationCentreFake';
import { feedStore } from '../../services/notifications/feed-store';
import type { NotificationsApi } from '../../services/notifications/notifications-client';

const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;

export function TodayStatePreview({ state }: { state: string }) {
  const f = useMemo(() => todayFake(state), [state]);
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
  return <HomeScreen api={f.api} now={now} notifications={notifications} />;
}
