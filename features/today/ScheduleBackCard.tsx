// PR-01 §5.5 (Phase 10 D5, T10): the Today card "Your schedule is back. Check your times." after Reactivate or Restore.
// It shows while the server's `schedule_back` item is unfinished. Reminders stay off until the person taps: Check Schedule
// opens Medications · Scheduled, Turn On All switches every listed medicine on. Nothing is turned on, and no dose is made
// or marked, by showing the card (rules 14 and 15).
import { useCallback, useState } from 'react';
import { t } from '../../design/strings';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { feedStore } from '../../services/notifications/feed-store';
import { notificationsApi, type NotificationsApi } from '../../services/notifications/notifications-client';
import type { NotificationItem } from '../../services/notifications/notifications-types';
import { patchFeed } from '../notificationCentre/centreModel';
import { listedCourses } from '../notifications/notificationsModel';
import { setCourseReminders } from '../notifications/useReminderData';
import { AmberCard } from '../notifications/NotificationsParts';

/** The unfinished "Your schedule is back" item in the last feed this phone read, or null. */
export function scheduleBackItem(): NotificationItem | null {
  const feed = feedStore.getFeed()?.feed;
  return feed?.attention.find((i) => i.type === 'schedule_back' && !i.done && !i.dismissed) ?? null;
}

export function ScheduleBackCardView({ busy, failed, onCheck, onTurnOnAll }: { busy: boolean; failed: boolean; onCheck: () => void; onTurnOnAll: () => void }) {
  return (
    <AmberCard
      testID="today-schedule-back"
      title={t('pause.scheduleBackTitle')}
      body={failed ? t('pause.turnOnAllFailed') : t('pn.b.backBody')}
      actionLabel={t('pause.checkSchedule')}
      onAction={onCheck}
      secondaryLabel={busy ? t('comeback.working') : t('pause.turnOnAll')}
      onSecondary={busy ? undefined : onTurnOnAll}
    />
  );
}

export function useScheduleBack(deps: { api?: Pick<NotificationsApi, 'dismiss'>; medicines?: Pick<MedicinesApi, 'listCourses' | 'setReminders'> } = {}) {
  const api = deps.api ?? notificationsApi;
  const medicines = deps.medicines ?? medicinesApi;
  const [item, setItem] = useState<NotificationItem | null>(scheduleBackItem);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  /** Reads the item again from the feed Today just refreshed. */
  const reload = useCallback(() => setItem(scheduleBackItem()), []);

  /** The person acted on it: the server hides the item (a dismissed item is never made again by the same event). */
  const finish = useCallback(async () => {
    const current = item;
    setItem(null);
    if (!current) return;
    const cached = feedStore.getFeed();
    if (cached) feedStore.setFeed(patchFeed(cached.feed, current.id, null), cached.at);
    try {
      await api.dismiss(current.id);
    } catch {
      // It shows again at the next read; nothing was turned on or off by this.
    }
  }, [item, api]);

  const turnOnAll = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    try {
      const list = await medicines.listCourses('scheduled', 'all');
      const listed = listedCourses(list.courses);
      let bad = false;
      for (const course of listed.filter((c) => !c.schedule?.remindersOn)) {
        const { result } = await setCourseReminders(medicines, course, true);
        if (result === 'failed' || result === 'conflict') bad = true;
      }
      if (bad) setFailed(true);
      else {
        // Every listed medicine is on now (a refused phone permission keeps the person's choice on the server).
        await finish();
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [medicines, finish]);

  return { item, busy, failed, reload, finish, turnOnAll };
}
