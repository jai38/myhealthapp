import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { ConsentScreen } from '../../../features/settings/ConsentScreen';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// Consent & permissions (T5, T9), from Settings. A phone session only, like Privacy & Security.
export default function ConsentRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <ConsentScreen
      onBack={leave}
      // The server deactivated the account and signed out every phone. This phone deletes its data and cancels its
      // reminders (D12, D5). The next sign-in asks "Reactivate your account?" (Phase 10 T10), so nothing comes back silently.
      onWithdrawn={async () => {
        await authService.endAccountSession();
        router.replace('/');
      }}
    />
  );
}
