// Container for the consent screen: reads GET /auth/account (phone sessions only).
import React, { useCallback, useEffect, useState } from 'react';
import { accountSecurity } from '../../services/auth/account-security-client';
import { ConsentLoad, ConsentView } from './ConsentView';

export function ConsentScreen({ onBack }: { onBack: () => void }) {
  const [load, setLoad] = useState<ConsentLoad>('loading');
  const [agreed, setAgreed] = useState<boolean>(false);

  const run = useCallback(() => {
    setLoad('loading');
    accountSecurity
      .account()
      .then((account) => {
        setAgreed(account.profileComplete);
        setLoad('ready');
      })
      .catch(() => setLoad('failed'));
  }, []);

  useEffect(() => {
    run();
  }, [run]);

  return <ConsentView load={load} agreed={agreed} onRetry={run} onBack={onBack} />;
}
