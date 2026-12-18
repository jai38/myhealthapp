import React from 'react';
import { useRouter } from 'expo-router';
import TimelineRouteScreen from '../../../features/timeline/Timeline';

// R-TL-01 Medical Timeline, from Records home. Param `conditionId` opens it filtered to one condition.
export default function TimelineRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/records'));
  return <TimelineRouteScreen onBack={leave} />;
}
