import React from 'react';
import { useRouter } from 'expo-router';
import { ImplantsScreen } from '../../../features/profile/Implants';

// PR-03 Implants and devices, from Health Details.
export default function ImplantsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <ImplantsScreen onBack={leave} />;
}
