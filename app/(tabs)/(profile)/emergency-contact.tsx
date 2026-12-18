import React from 'react';
import { useRouter } from 'expo-router';
import { EmergencyContactScreen } from '../../../features/profile/EmergencyContact';

// Emergency contact, from the Profile tab.
export default function EmergencyContactRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <EmergencyContactScreen onBack={leave} />;
}
