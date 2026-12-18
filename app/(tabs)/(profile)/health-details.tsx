import React from 'react';
import { useRouter } from 'expo-router';
import { HealthDetailsScreen } from '../../../features/profile/HealthDetails';

// PR-03 Health Details, from the Profile tab. The weight row opens Health Measurements (the weight
// history); Update opens Add Reading for weight (Plan v2 Phase 9, D12).
export default function HealthDetailsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <HealthDetailsScreen
      onBack={leave}
      onOpenImplants={() => router.push('/implants')}
      onOpenWeight={() => router.push({ pathname: '/measurements', params: { type: 'WEIGHT' } })}
      onAddWeight={() => router.push({ pathname: '/measurements/add', params: { type: 'WEIGHT' } })}
    />
  );
}
