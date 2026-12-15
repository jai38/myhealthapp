// Asks for health data consent again when the server's recorded version is older than this app's text (D7).
// Phone sessions only. A failed read shows nothing: the person is never blocked by a guess.
import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { accountSecurity, type AccountSecurityClient } from '../../services/auth/account-security-client';
import { authService } from '../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../services/config/phoneSignIn';
import { HEALTH_DATA_CONSENT_VERSION, isOlderThanCurrent } from './consentModel';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';
import { ReconsentSheet } from './ReconsentSheet';

export function ReconsentGate({ client = accountSecurity, onWithdrawn }: {
  client?: Pick<AccountSecurityClient, 'account' | 'grantHealthDataConsent' | 'withdrawHealthDataConsent'>;
  onWithdrawn?: () => void | Promise<void>;
}) {
  const [session, setSession] = useState(authService.getSession());
  const [older, setOlder] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reading, setReading] = useState(false);
  const [work, setWork] = useState<'idle' | 'working' | 'failed'>('idle');
  const phone = isPhoneSignInEnabled() && session?.kind === 'phone' && session.profileComplete !== false && session.onboarding !== 'pending';

  useEffect(() => authService.subscribe(setSession), []);
  useEffect(() => {
    if (!phone) {
      setOlder(false);
      return undefined;
    }
    let alive = true;
    client
      .account()
      .then((a) => alive && setOlder(isOlderThanCurrent(a.healthDataConsent?.version)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [phone, client]);

  const agree = () => {
    setWork('working');
    client
      .grantHealthDataConsent(HEALTH_DATA_CONSENT_VERSION)
      .then(() => {
        setOlder(false);
        setWork('idle');
      })
      .catch(() => setWork('failed'));
  };
  const withdraw = () => {
    setWork('working');
    client
      .withdrawHealthDataConsent()
      .then(async () => {
        setOlder(false);
        setDeclining(false);
        setWork('idle');
        await onWithdrawn?.();
      })
      .catch(() => setWork('failed'));
  };

  return (
    <>
    <ReconsentSheet
      visible={older && !reading}
      declining={declining}
      work={work}
      onAgree={agree}
      onDecline={() => {
        setWork('idle');
        setDeclining(true);
      }}
      onRead={() => setReading(true)}
      onWithdraw={withdraw}
      onBackToConsent={() => setDeclining(false)}
    />
    <LegalPrivacySheet visible={reading} initialDocumentId="health-data-consent" onClose={() => setReading(false)} />
    </>
  );
}

/** The gate wired for the app: Withdraw signs out after the server deactivates the account. */
export function AppReconsentGate() {
  const router = useRouter();
  return (
    <ReconsentGate
      onWithdrawn={async () => {
        // The server deactivated the account and signed out every phone: this phone deletes its data and cancels its
        // reminders (D12, D5). The next sign-in asks "Reactivate your account?" (Phase 10 T10).
        await authService.endAccountSession();
        router.replace('/');
      }}
    />
  );
}
