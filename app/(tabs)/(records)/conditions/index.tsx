import React from 'react';
import { useRouter } from 'expo-router';
import ConditionsRouteScreen from '../../../../features/conditions/Conditions';

// R-CON-01 Medical Conditions, from Records home (Plan v2 Phase 9 T7). Param `id` opens one condition.
export default function ConditionsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/records'));
  return <ConditionsRouteScreen onBack={leave} />;
}
