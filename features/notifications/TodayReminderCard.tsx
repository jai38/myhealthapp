// D12 / PR-05 section 4a: the Today card "Reminders can't reach you" (Phase 8 T3). Shows when a medicine has
// reminders on and this phone can't ring: notifications blocked, or Reminders on this phone off while it is
// the only phone. Not Now hides it for 7 days (kept on this phone). It changes no dose and no reminder.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../../design/strings';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { dismissTodayCard, readTodayCardDismissed, todayCardReason } from '../../services/reminders';
import type { TodayCardReason } from '../../services/reminders';
import { AmberCard } from './NotificationsParts';
import { listedCourses, onCount } from './notificationsModel';
import { usePhoneCount, useReminderStatus, useThisPhoneReminders } from './useReminderData';

export function TodayReminderCardView({ reason, onFix, onNotNow }: { reason: TodayCardReason; onFix: () => void; onNotNow: () => void }) {
  return (
    <AmberCard
      testID="today-reminders-card"
      title={t('pn.card.title')}
      body={t(reason === 'notifications_off' ? 'pn.card.bodyOff' : 'pn.card.bodyPhone')}
      actionLabel={t('pn.card.fix')}
      onAction={onFix}
      secondaryLabel={t('pn.card.notNow')}
      onSecondary={onNotNow}
    />
  );
}

/** Works the card out from the phone and the course list. Returns the reason to show, or null. */
export function useTodayReminderCard(api: Pick<MedicinesApi, 'listCourses'> = medicinesApi, now: () => number = Date.now) {
  const { status } = useReminderStatus();
  const phoneCount = usePhoneCount();
  const thisPhone = useThisPhoneReminders();
  const [any, setAny] = useState(false);
  const [dismissed, setDismissed] = useState(true); // hidden until the stored choice is read
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    void (async () => {
      const hidden = await readTodayCardDismissed(now());
      if (alive.current) setDismissed(hidden);
    })();
    void (async () => {
      try {
        const list = await api.listCourses('scheduled', 'all');
        if (alive.current) setAny(onCount(listedCourses(list.courses)) > 0);
      } catch {
        // Unknown: no card. A failed read must not invent a problem.
      }
    })();
    return () => {
      alive.current = false;
    };
  }, [api, now]);

  const reason =
    status && !dismissed
      ? todayCardReason({ status, anyRemindersOn: any, remindersOnThisPhone: thisPhone.on ?? true, phoneCount })
      : null;
  const dismiss = useCallback(async () => {
    setDismissed(true);
    await dismissTodayCard(now());
  }, [now]);
  return { reason, dismiss };
}
