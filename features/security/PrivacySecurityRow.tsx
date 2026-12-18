// The Profile tab's "Privacy & Security" row (PR-01 §4 / PR-04 §2): its subtitle follows the
// worst state ("App lock on · Recovery code set up", "Recovery code not set up", "App lock off").
// A phone session only, behind the phone sign-in switch.
import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { NavRow } from '../profile/ProfileParts';
import { t } from '../../design/strings';
import { accountSecurity, recoveryCodeOf } from '../../services/auth/account-security-client';
import { isAppLockOn } from '../../services/security/app-lock';
import { profileSecuritySubtitle } from './securityModel';

export function PrivacySecurityRow() {
  const router = useRouter();
  const subtitle = usePrivacySecuritySubtitle();
  return (
    <NavRow
      testID="profile-privacy-security"
      icon="lock-closed-outline"
      title={t('ps.profileRow')}
      subtitle={subtitle}
      onPress={() => router.push('/privacy-security')}
    />
  );
}

function usePrivacySecuritySubtitle(): string | undefined {
  const [subtitle, setSubtitle] = useState<string | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [account, lockOn] = await Promise.all([accountSecurity.account(), isAppLockOn()]);
        if (alive) setSubtitle(profileSecuritySubtitle({ recovery: recoveryCodeOf(account).state, lockOn }));
      } catch {
        // No subtitle until it loads; the row still opens.
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return subtitle;
}
