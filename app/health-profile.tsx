import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { HealthProfileFlow } from '../features/healthProfile/HealthProfileFlow';
import { isHealthProfileEnabled } from '../services/config/healthProfile';

// Phase 6: S04 opened from S05's profile card (?mode=missing) or the Profile tab (?mode=edit).
// Behind the dev switch; otherwise it goes home.
export default function HealthProfileRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  if (!isHealthProfileEnabled()) return <Redirect href="/" />;
  const mode = params.mode === 'missing' ? 'missing' : 'edit';
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <HealthProfileFlow mode={mode} onDone={leave} onBack={leave} />;
}
