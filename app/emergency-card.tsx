import React from 'react';
import { toTabs } from '../features/shell/tabsNav';
import { useRouter } from 'expo-router';
import { EmergencyCardScreen } from '../features/emergency/EmergencyCardScreen';

// EM-01 Screen A, the emergency card: from the ✚ Emergency button on Profile and from the app-icon shortcut.
// Both arrive here only inside the app lock gate, so the card never shows ahead of the lock (D15).
export default function EmergencyCardRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : toTabs('/profile'));
  return <EmergencyCardScreen onClose={leave} />;
}
