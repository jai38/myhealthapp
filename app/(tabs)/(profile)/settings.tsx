import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SettingsScreen } from '../../../features/settings/SettingsScreen';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// Settings (T5, T9), from the Profile tab's ACCOUNT group. Units, notifications and appearance stay on this phone.
// YOUR DATA and CLOSE ACCOUNT show for phone sessions only. ?section=data opens scrolled to YOUR DATA;
// ?action=delete (from the account deletion information page) starts Delete account.
export default function SettingsRoute() {
  const router = useRouter();
  const { section, action } = useLocalSearchParams<{ section?: string; action?: string }>();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const phone = isPhoneSignInEnabled() && authService.getSession()?.kind === 'phone';
  return (
    <SettingsScreen
      onBack={leave}
      onConsent={phone ? () => router.push('/consent') : undefined}
      onDownload={phone ? () => router.push('/download-data') : undefined}
      onNotifications={() => router.push('/notifications')}
      onUnits={() => router.push('/units')}
      initialSection={section === 'data' || action === 'delete' ? 'data' : undefined}
      initialRequest={action === 'delete' ? 'delete' : undefined}
    />
  );
}
