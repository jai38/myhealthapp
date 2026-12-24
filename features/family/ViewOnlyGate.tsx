// A screen that records or changes something is not opened on a profile that is View only: it says so and goes back.
// The calls are refused by the app's API client too (A1); this is the screen the person sees instead of a failure.
import React from 'react';
import { t } from '../../design/strings';
import { InfoNote } from '../signin/SigninParts';
import { useCanWrite, useCurrentProfile } from './CurrentProfileProvider';
import { FamilyScreen } from './FamilyParts';
import { useFamilyNav } from './familyNav';

export function ViewOnlyGate({ children }: { children: React.ReactNode }) {
  const canWrite = useCanWrite();
  const { current } = useCurrentProfile();
  const nav = useFamilyNav();
  if (canWrite) return <>{children}</>;
  return (
    <FamilyScreen testID="view-only-gate" title={t('fam.viewingBadge')} lead={t('fam.viewOnlyLead', { name: current?.name ?? t('fam.switchYouFallback') })} onBack={nav.back}>
      <InfoNote body={t('family.viewOnly')} testID="view-only-note" />
    </FamilyScreen>
  );
}

/** Wraps a route's screen so it opens only with Full access (or on your own profile). */
export function gated<P extends object>(Screen: React.ComponentType<P>): React.ComponentType<P> {
  function Gated(props: P) {
    return (
      <ViewOnlyGate>
        <Screen {...props} />
      </ViewOnlyGate>
    );
  }
  return Gated;
}

/** The "View only" line a screen shows in place of its actions (T07-02). */
export function ViewOnlyNote() {
  return <InfoNote body={t('family.viewOnly')} testID="view-only-note" />;
}
