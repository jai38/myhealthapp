import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { PrivacySecurityFlow } from '../../../features/security/PrivacySecurityFlow';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// PR-04 Privacy & Security, from the Profile tab. A phone session only, behind the phone sign-in
// switch; anyone else goes home. The Notifications centre opens it on a screen: ?screen=phones (with
// &device=<id> for Not Me) or ?screen=recovery.
export default function PrivacySecurityRoute() {
  const router = useRouter();
  const { screen, device } = useLocalSearchParams<{ screen?: string; device?: string }>();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const initialScreen = screen === 'phones' || screen === 'recovery' ? screen : undefined;
  return (
    <PrivacySecurityFlow
      initialScreen={initialScreen}
      initialDeviceId={typeof device === 'string' && initialScreen === 'phones' ? device : undefined}
      onExit={leave}
      onChangeNumber={() => router.push('/change-number')}
      // PR-01 §4: "Download or delete your data" opens Settings at Your data.
      onYourData={() => router.push('/settings?section=data')}
    />
  );
}
