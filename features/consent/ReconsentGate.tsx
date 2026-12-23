// Asks for health data consent again when the server's recorded version is older than this app's text (D7).
// Phone sessions only. A failed read shows nothing: the person is never blocked by a guess.
import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { onConsentRequired } from '../../services/consent/consentSignal';
import { doseReplayer } from '../../services/offline/dose-replay';
import { notifyCoursesChanged } from '../../services/reminders/changes';
import { accountSecurity, type AccountSecurityClient } from '../../services/auth/account-security-client';
import { authService } from '../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../services/config/phoneSignIn';
import { setConsentGateState } from './consentGateState';
import { HEALTH_DATA_CONSENT_VERSION, isOlderThanCurrent } from './consentModel';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';
import { ReconsentSheet } from './ReconsentSheet';

export function ReconsentGate({ client = accountSecurity, onWithdrawn }: {
  client?: Pick<AccountSecurityClient, 'account' | 'grantHealthDataConsent' | 'withdrawHealthDataConsent'>;
  onWithdrawn?: () => void | Promise<void>;
}) {
  const [session, setSession] = useState(authService.getSession());
  const [older, setOlder] = useState(false);
  // T5-02: there is no consent on record (withdrawn, then reactivated): ask again, in words that say so.
  const [withdrawn, setWithdrawn] = useState(false);
  // The account has been read (or the read failed), so the sheet is known to be due or not.
  const [read, setRead] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reading, setReading] = useState(false);
  const [work, setWork] = useState<'idle' | 'working' | 'failed'>('idle');
  const phone = isPhoneSignInEnabled() && session?.kind === 'phone' && session.profileComplete !== false && session.onboarding !== 'pending';

  useEffect(() => authService.subscribe(setSession), []);
  useEffect(() => {
    setRead(false);
    if (!phone) {
      setOlder(false);
      setWithdrawn(false);
      return undefined;
    }
    let alive = true;
    client
      .account()
      .then((a) => {
        if (!alive) return;
        // api.md: the field is left out while the latest answer is a withdrawal.
        setWithdrawn(a.profileComplete === true && !a.healthDataConsent);
        setOlder(isOlderThanCurrent(a.healthDataConsent?.version));
        setRead(true);
      })
      .catch(() => alive && setRead(true));
    // Any screen's 403 CONSENT_REQUIRED asks too.
    const off = onConsentRequired(() => alive && setWithdrawn(true));
    return () => {
      alive = false;
      off();
    };
  }, [phone, client]);

  // Tells "Allow reminders" when it may show. A sheet that is due counts while its text is being read too.
  const gateState = !phone ? 'clear' : older || withdrawn ? 'asking' : read ? 'clear' : 'unknown';
  useEffect(() => setConsentGateState(gateState), [gateState]);
  useEffect(() => () => setConsentGateState('unknown'), []);

  const agree = () => {
    setWork('working');
    client
      .grantHealthDataConsent(HEALTH_DATA_CONSENT_VERSION)
      .then(() => {
        setOlder(false);
        setWithdrawn(false);
        setWork('idle');
        // What was refused is asked for again: reminders, and dose updates that waited.
        notifyCoursesChanged();
        void doseReplayer.replay().catch(() => undefined);
      })
      .catch(() => setWork('failed'));
  };
  const withdraw = () => {
    setWork('working');
    client
      .withdrawHealthDataConsent()
      .then(async () => {
        setOlder(false);
        setWithdrawn(false);
        setDeclining(false);
        setWork('idle');
        await onWithdrawn?.();
      })
      .catch(() => setWork('failed'));
  };

  return (
    <>
    <ReconsentSheet
      visible={(older || withdrawn) && !reading}
      again={withdrawn}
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
