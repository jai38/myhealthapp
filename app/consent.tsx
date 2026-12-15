import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { ConsentScreen } from '../features/settings/ConsentScreen';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';

// Consent & permissions (T5, T9), from Settings. A phone session only, like Privacy & Security.
export default function ConsentRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <ConsentScreen
      onBack={leave}
      // The server deactivated the account. Sign out wipes this phone's data and reminders (D12).
      // TODO(T10): the "Your account is deactivated" message at the next sign-in.
      onWithdrawn={async () => {
        await authService.logout();
        router.replace('/');
      }}
    />
  );
}
