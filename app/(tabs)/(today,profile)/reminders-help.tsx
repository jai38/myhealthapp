import React from 'react';
import { ReminderHelpContainer, useNotificationsNav } from '../../../features/notifications/NotificationsScreen';

// PR-05 Screen C, from Notifications and from the Today card's Fix This.
export default function RemindersHelpRoute() {
  return <ReminderHelpContainer nav={useNotificationsNav()} />;
}
