import React from 'react';
import { useRouter } from 'expo-router';
import { EditCardScreen } from '../features/emergency/EmergencyCardScreen';

// EM-01 Screen B, Edit Card ("Choose what shows"), from the card.
export default function EmergencyCardEditRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/emergency-card'));
  return <EditCardScreen onBack={leave} />;
}
