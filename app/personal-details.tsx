import React from 'react';
import { Linking } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { PersonalDetailsScreen } from '../features/personal/PersonalDetailsScreen';
import { supportMailto } from '../features/help/supportMail';
import { authService } from '../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../services/config/phoneSignIn';
import { t } from '../design/strings';

// Personal details (PR-01 §8, T9), from the Profile header's Edit. A phone session only, like Privacy & Security.
// Under 18 leads to Contact Support: a plain email with no health data.
export default function PersonalDetailsRoute() {
  const router = useRouter();
  if (!isPhoneSignInEnabled() || authService.getSession()?.kind !== 'phone') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <PersonalDetailsScreen
      onBack={leave}
      onContactSupport={() => void Linking.openURL(supportMailto({ subject: t('personal.supportSubject'), lines: [] })).catch(() => {})}
    />
  );
}
