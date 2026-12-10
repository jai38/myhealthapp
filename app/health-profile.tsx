import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { HealthProfileFlow } from '../features/healthProfile/HealthProfileFlow';

// S04 opened from S05's profile card (?mode=missing) or the Profile tab (?mode=edit).
export default function HealthProfileRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = params.mode === 'missing' ? 'missing' : 'edit';
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <HealthProfileFlow mode={mode} onDone={leave} onBack={leave} />;
}
