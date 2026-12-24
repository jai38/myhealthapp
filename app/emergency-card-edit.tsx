import React from 'react';
import { useRouter } from 'expo-router';
import { gated } from '../features/family/ViewOnlyGate';
import { EditCardScreen } from '../features/emergency/EmergencyCardScreen';

// EM-01 Screen B, Edit Card ("Choose what shows"), from the card.
function EmergencyCardEditRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/emergency-card'));
  return <EditCardScreen onBack={leave} />;
}

export default gated(EmergencyCardEditRoute);
