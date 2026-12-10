import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { ConsentScreen } from '../features/settings/ConsentScreen';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';

// Health data consent (T5), from Settings. A phone session only, like Privacy & Security.
export default function ConsentRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <ConsentScreen onBack={leave} />;
}
