import React from 'react';
import { useRouter } from 'expo-router';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';

// Settings (T5), from the Profile tab's ACCOUNT group. Units and appearance stay on this phone.
// The consent row shows for phone sessions only.
export default function SettingsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const phone = isPhoneSignInEnabled() && authService.getSession()?.kind === 'phone';
  return <SettingsScreen onBack={leave} onConsent={phone ? () => router.push('/consent') : undefined} onNotifications={() => router.push('/notifications')} onUnits={() => router.push('/units')} />;
}
