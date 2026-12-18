import React from 'react';
import { useRouter } from 'expo-router';
import LabTestRouteScreen from '../../../../features/measurements/Lab';

// HM-01 lab test screen, from the Lab results group on Health Measurements. Param `key` is the test's group key.
export default function LabTestRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/measurements'));
  return <LabTestRouteScreen onBack={leave} />;
}
