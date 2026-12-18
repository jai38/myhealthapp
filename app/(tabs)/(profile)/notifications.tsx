import React from 'react';
import { NotificationsContainer, useNotificationsNav } from '../../../features/notifications/NotificationsScreen';

// PR-05 Screen A, from Profile → Settings → Notifications.
export default function NotificationsRoute() {
  return <NotificationsContainer nav={useNotificationsNav()} />;
}
