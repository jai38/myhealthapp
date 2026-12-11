// The bell in Today's header (NB-01 section 2). It opens the Notifications screen. The number and the dot show
// only here, inside the app.
import React from 'react';
import { useRouter } from 'expo-router';
import { NotificationBell } from '../../design/components/Navigation/NotificationBell';
import { useBellState } from './useBell';

export function TodayBell({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  const { count, updatesDot } = useBellState();
  return <NotificationBell testID="today-bell" count={count} updatesDot={updatesDot} onPress={onPress ?? (() => router.push('/notification-centre'))} />;
}
