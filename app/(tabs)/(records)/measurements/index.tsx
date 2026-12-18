import React from 'react';
import { useRouter } from 'expo-router';
import MeasurementsRouteScreen from '../../../../features/measurements/Measurements';

// HM-01 Health Measurements (H1), from Records home. Param `type` opens one type's history (H2).
export default function MeasurementsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/records'));
  return <MeasurementsRouteScreen onBack={leave} />;
}
