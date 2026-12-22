// Today's reminder to set up a recovery code (owner, 21 Dec 2026). Sign-up never blocks on it: a new account may
// skip the code, and this small card stays on Today until one is set. Not now hides it until the app is closed
// (kept in memory only, so it comes back next time). It changes nothing on the account.
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { t } from '../../design/strings';
import { accountSecurity, recoveryCodeOf } from '../../services/auth/account-security-client';
import { authService } from '../../services/auth/auth-service';
import type { RecoveryCodeInfo } from '../../services/auth/phone-auth-client';
import { AmberCard } from '../notifications/NotificationsParts';

// Who said "Not now" in this app run; another person signing in is reminded (T3-33).
let hiddenFor: string | null = null;
const currentUser = () => authService.getSession()?.userId ?? '';

/** Only for tests: a new app session. */
export function resetRecoveryReminderSession(): void {
  hiddenFor = null;
}

/** The card shows until the recovery code is set (none, not confirmed as saved, or used up). */
export function needsRecoveryReminder(state: RecoveryCodeInfo['state']): boolean {
  return state !== 'set';
}

export function useRecoveryReminder(api: { account: () => Promise<Parameters<typeof recoveryCodeOf>[0]> } = accountSecurity, enabled = true) {
  const [needed, setNeeded] = useState(false);
  const [hidden, setHidden] = useState(() => hiddenFor === currentUser());
  const load = useCallback(() => {
    if (!enabled) return;
    void api
      .account()
      .then((a) => setNeeded(needsRecoveryReminder(recoveryCodeOf(a).state)))
      // Unknown (offline, signed out): no card. A failed read must not invent a problem.
      .catch(() => setNeeded(false));
  }, [api, enabled]);
  useEffect(load, [load]);
  // Back from setting it up: read the account again so the card goes.
  useFocusEffect(load);
  const dismiss = useCallback(() => {
    hiddenFor = currentUser();
    setHidden(true);
  }, []);
  return { show: enabled && needed && !hidden, dismiss };
}

export function RecoveryReminderCard({ onSetUp, onNotNow }: { onSetUp: () => void; onNotNow: () => void }) {
  return (
    <AmberCard
      testID="today-recovery-card"
      title={t('rcr.title')}
      body={t('rcr.body')}
      actionLabel={t('rcr.action')}
      onAction={onSetUp}
      secondaryLabel={t('rcr.later')}
      onSecondary={onNotNow}
    />
  );
}
