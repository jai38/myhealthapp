import React from 'react';
import { useRouter } from 'expo-router';
import AllergiesRouteScreen from '../../../features/profile/Allergies';

// PR-02 Allergies & Reactions, from the Profile tab, and View Reaction from a medicine (param: id).
export default function AllergiesRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <AllergiesRouteScreen onBack={leave} />;
}
