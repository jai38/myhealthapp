import React from 'react';
import { useRouter } from 'expo-router';
import { AllergiesScreen } from '../features/profile/Allergies';

// PR-02 Allergies & Reactions, from the Profile tab.
export default function AllergiesRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <AllergiesScreen onBack={leave} />;
}
