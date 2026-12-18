import React from 'react';
import { useRouter } from 'expo-router';
import { HelpScreen } from '../../../features/settings/HelpScreen';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// Help & support (T5, T9), from the Profile tab's HELP & LEGAL group.
export default function HelpRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const phone = isPhoneSignInEnabled() && authService.getSession()?.kind === 'phone';
  return <HelpScreen onBack={leave} phoneSession={phone} />;
}
