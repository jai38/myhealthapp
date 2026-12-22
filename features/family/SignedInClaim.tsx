// A turning-18 handover offered to someone who is already signed in (sign-in has its own claim step). The account is
// read when the app opens and each time it comes back; `claimAvailable` opens the same claim form. The server still
// makes every check when the form is sent.
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, StyleSheet, View } from 'react-native';
import { LockAware } from '../../design/components/Containers/LockAware';
import { MeshBackground } from '../../design/components/Foundations/MeshBackground';
import { useTheme } from '../../design/theme';
import { notifyAccountChanged } from '../../services/auth/account-changes';
import { accountSecurity } from '../../services/auth/account-security-client';
import { authService, type UserSession } from '../../services/auth/auth-service';
import type { Account } from '../../services/auth/phone-auth-client';
import { clearClaimOffer, dismissClaimOffer, isClaimOfferDismissed } from '../../services/family/claim-offer';
import type { ClaimResult } from '../../services/family/family-types';
import { AfterClaimStep } from './AfterClaimStep';
import { ClaimStep } from './ClaimStep';
import { claimedSession } from './claimSession';

export interface SignedInClaimProps {
  /** Tests give fakes. */
  account?: () => Promise<Pick<Account, 'claimAvailable'>>;
  auth?: {
    getSession(): Pick<UserSession, 'kind' | 'userId' | 'phone'> | null;
    signInWithPhone(input: ReturnType<typeof claimedSession> | (Omit<ReturnType<typeof claimedSession>, 'onboarding'> & { onboarding: 'done' })): Promise<unknown>;
  };
}

const readAccount = () => accountSecurity.account();

export function SignedInClaim({ account = readAccount, auth = authService }: SignedInClaimProps) {
  const { color: c } = useTheme();
  const [stage, setStage] = useState<'closed' | 'claim' | 'claimed'>('closed');
  const session = auth.getSession();
  const userId = session?.kind === 'phone' ? session.userId : null;

  const check = useCallback(async () => {
    if (!userId) return;
    try {
      const a = await account();
      // The person may have signed out, or in as someone else, while this was on its way.
      if (auth.getSession()?.userId !== userId) return;
      if (!a.claimAvailable) clearClaimOffer(userId);
      // An open form is left alone: sending it gets the server's answer.
      else if (!isClaimOfferDismissed(userId)) setStage((s) => (s === 'closed' ? 'claim' : s));
    } catch {
      // Offline or unreachable: asked again on the next return to the app.
    }
  }, [account, auth, userId]);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => sub?.remove();
  }, [check]);

  const skip = () => {
    if (userId) dismissClaimOffer(userId);
    setStage('closed');
  };

  const claimed = async (r: ClaimResult) => {
    const current = auth.getSession();
    if (!current) return;
    // New tokens and the handed-over profile. The person is already set up, so the app stays open.
    await auth.signInWithPhone({ ...claimedSession(current, r), onboarding: 'done' });
    notifyAccountChanged();
    setStage('claimed');
  };

  if (!userId || stage === 'closed') return null;
  const close = stage === 'claim' ? skip : () => setStage('closed');
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <LockAware>
        <View style={[styles.fill, { backgroundColor: c.bg.screen }]} testID="signed-in-claim">
          <MeshBackground />
          {stage === 'claim' ? <ClaimStep onSkip={skip} onClaimed={claimed} /> : <AfterClaimStep onDone={close} />}
        </View>
      </LockAware>
    </Modal>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
