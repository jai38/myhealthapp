import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { PrivacySecurityFlow } from '../../../features/security/PrivacySecurityFlow';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// PR-04 Privacy & Security, from the Profile tab. A phone session only, behind the phone sign-in
// switch; anyone else goes home. The Notifications centre opens it on a screen: ?view=phones (with
// &device=<id> for Not Me) or ?view=recovery. Not `screen`: React Navigation keeps that name for itself.
export default function PrivacySecurityRoute() {
  const router = useRouter();
  const { view, device } = useLocalSearchParams<{ view?: string; device?: string }>();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const initialScreen = view === 'phones' || view === 'recovery' ? view : undefined;
  return (
    <PrivacySecurityFlow
      key={view ?? 'home'}
      initialScreen={initialScreen}
      initialDeviceId={typeof device === 'string' && initialScreen === 'phones' ? device : undefined}
      onExit={leave}
      onChangeNumber={() => router.push('/change-number')}
      // PR-01 §4: "Download or delete your data" opens Settings at Your data.
      onYourData={() => router.push('/settings?section=data')}
    />
  );
}
