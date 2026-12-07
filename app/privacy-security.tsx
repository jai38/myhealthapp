import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { PrivacySecurityFlow } from '../features/security/PrivacySecurityFlow';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';

// PR-04 Privacy & Security, from the Profile tab. A phone session only, behind the phone sign-in
// switch; anyone else goes home.
export default function PrivacySecurityRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <PrivacySecurityFlow onExit={leave} onChangeNumber={() => router.push('/change-number')} />;
}
