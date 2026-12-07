import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { ChangeNumberFlow } from '../features/security/ChangeNumberFlow';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';

// P01 Change phone number, from Privacy & Security. A phone session only, behind the phone
// sign-in switch; anyone else goes home.
export default function ChangeNumberRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <ChangeNumberFlow onExit={leave} />;
}
