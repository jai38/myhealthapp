import React from 'react';
import { useRouter } from 'expo-router';
import { HealthDetailsScreen } from '../features/profile/HealthDetails';

// PR-03 Health Details, from the Profile tab.
export default function HealthDetailsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <HealthDetailsScreen onBack={leave} onOpenImplants={() => router.push('/implants')} />;
}
