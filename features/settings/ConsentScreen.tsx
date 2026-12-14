// Container for Consent & permissions (PR-01 §5.2, D7): reads GET /auth/account, turns AI reading on or off,
// asks again for a newer consent text, and withdraws health data consent (which deactivates the account).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { accountSecurity, type AccountSecurityClient } from '../../services/auth/account-security-client';
import type { Account } from '../../services/auth/phone-auth-client';
import { openPhoneSettingsScreen, readPhonePermissions, type PhonePermissions } from '../../services/security/phone-permissions';
import { HEALTH_DATA_CONSENT_VERSION } from '../consent/consentModel';
import { ConsentView, type ConsentLoad, type ConsentWork } from './ConsentView';

export interface ConsentScreenProps {
  onBack: () => void;
  /** After the server deactivated the account: the phone wipes and signs out (the route does it). */
  onWithdrawn?: () => void | Promise<void>;
  client?: Pick<AccountSecurityClient, 'account' | 'setAiReading' | 'grantHealthDataConsent' | 'withdrawHealthDataConsent'>;
  readPermissions?: () => Promise<PhonePermissions>;
  openSettings?: () => void | Promise<void>;
}

export function ConsentScreen({ onBack, onWithdrawn, client = accountSecurity, readPermissions = readPhonePermissions, openSettings = openPhoneSettingsScreen }: ConsentScreenProps) {
  const [load, setLoad] = useState<ConsentLoad>('loading');
  const [account, setAccount] = useState<Account | null>(null);
  const [permissions, setPermissions] = useState<PhonePermissions | null>(null);
  const [aiWork, setAiWork] = useState<ConsentWork>('idle');
  const [aiOffOpen, setAiOffOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawWork, setWithdrawWork] = useState<ConsentWork>('idle');
  const [agreeWork, setAgreeWork] = useState<ConsentWork>('idle');
  const alive = useRef(true);

  const run = useCallback(() => {
    setLoad('loading');
    client
      .account()
      .then((a) => {
        if (!alive.current) return;
        setAccount(a);
        setLoad('ready');
      })
      .catch(() => alive.current && setLoad('failed'));
    readPermissions().then((p) => alive.current && setPermissions(p)).catch(() => {});
  }, [client, readPermissions]);

  useEffect(() => {
    alive.current = true;
    run();
    return () => {
      alive.current = false;
    };
  }, [run]);

  const setAi = (enabled: boolean) => {
    setAiWork('working');
    client
      .setAiReading(enabled)
      .then((aiReading) => {
        if (!alive.current) return;
        setAccount((a) => (a ? { ...a, aiReading } : a));
        setAiWork('idle');
      })
      .catch(() => alive.current && setAiWork('failed'));
  };

  const withdraw = () => {
    setWithdrawWork('working');
    client
      .withdrawHealthDataConsent()
      .then(async () => {
        if (!alive.current) return;
        setWithdrawOpen(false);
        setWithdrawWork('idle');
        await onWithdrawn?.();
      })
      .catch(() => {
        if (!alive.current) return;
        setWithdrawOpen(false);
        setWithdrawWork('failed');
      });
  };

  const agreeAgain = () => {
    setAgreeWork('working');
    client
      .grantHealthDataConsent(HEALTH_DATA_CONSENT_VERSION)
      .then((healthDataConsent) => {
        if (!alive.current) return;
        setAccount((a) => (a ? { ...a, healthDataConsent } : a));
        setAgreeWork('idle');
      })
      .catch(() => alive.current && setAgreeWork('failed'));
  };

  return (
    <ConsentView
      load={load}
      account={account}
      permissions={permissions}
      currentVersion={HEALTH_DATA_CONSENT_VERSION}
      aiWork={aiWork}
      withdrawOpen={withdrawOpen}
      withdrawWork={withdrawWork}
      aiOffOpen={aiOffOpen}
      agreeWork={agreeWork}
      // Turning it on is one tap. Turning it off explains first (PR-01 §5.2).
      onToggleAi={(next) => (next ? setAi(true) : setAiOffOpen(true))}
      onAskWithdraw={() => {
        setWithdrawWork('idle');
        setWithdrawOpen(true);
      }}
      onCancelWithdraw={() => setWithdrawOpen(false)}
      onConfirmWithdraw={withdraw}
      onCancelAiOff={() => setAiOffOpen(false)}
      onConfirmAiOff={() => {
        setAiOffOpen(false);
        setAi(false);
      }}
      onAgreeAgain={agreeAgain}
      onOpenSettings={() => void openSettings()}
      onRetry={run}
      onBack={onBack}
    />
  );
}
