import React from 'react';
import { MedicineRemindersContainer, useNotificationsNav } from '../../../features/notifications/NotificationsScreen';

// PR-05 Screen B, from Notifications → Medicine reminders.
export default function MedicineRemindersRoute() {
  return <MedicineRemindersContainer nav={useNotificationsNav()} />;
}
