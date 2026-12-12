import React from 'react';
import { useRouter } from 'expo-router';
import { MedicalIdScreen } from '../features/emergency/MedicalId';

// EM-01 Screen C, Add to your phone's Medical ID, from the card.
export default function EmergencyMedicalIdRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/emergency-card'));
  return <MedicalIdScreen onBack={leave} />;
}
