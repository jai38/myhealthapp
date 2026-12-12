import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { AppStatusState } from './useAppStatus';
import { MaintenanceScreen, OptionalUpdateCard, RequiredUpdateScreen } from './AppStatusScreens';
import { cardSnapshot } from '../../services/emergency/card-snapshot';

/** The emergency card's saved copy, kept on this phone (P9 D18): the one thing reachable in maintenance. */
export interface MaintenanceEmergency {
  /** True when a saved copy exists for the signed-in person. */
  hasSavedCard?: () => Promise<boolean>;
  /** Opens the card (the signed-in tree's own route). */
  open: () => void;
  /** Where the app is now. Leaving the card brings the maintenance screen back. */
  pathname: string;
}

const EMERGENCY_PREFIX = '/emergency';

const savedCardExists = async () => (await cardSnapshot.read()) !== null;

// Wraps the signed-in and signed-out trees. Required update replaces the children entirely, so nothing
// underneath is reachable. Maintenance covers them but keeps them mounted, so "Try again" returns the person
// to the very screen they were on (ED-01 §3, AT-ED-03). Optional update sits above them.
export function AppStatusGate({
  state,
  children,
  emergency,
}: {
  state: AppStatusState;
  children: React.ReactNode;
  emergency?: MaintenanceEmergency;
}) {
  const inMaintenance = state.decision === 'maintenance';
  const [hasCard, setHasCard] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const check = emergency?.hasSavedCard ?? savedCardExists;
  const hasEmergency = emergency !== undefined;

  // Is there a saved card to offer? Looked up each time maintenance starts.
  useEffect(() => {
    if (!inMaintenance || !hasEmergency) {
      setHasCard(false);
      return;
    }
    let alive = true;
    check()
      .then((yes) => alive && setHasCard(yes))
      .catch(() => alive && setHasCard(false));
    return () => {
      alive = false;
    };
  }, [inMaintenance, hasEmergency, check]);

  // Leaving the card (its own Close, or back) brings the maintenance screen back.
  // The route changes a moment after the tap, so the card must be seen open before leaving it counts.
  const pathname = emergency?.pathname ?? '';
  const sawCard = useRef(false);
  useEffect(() => {
    if (!cardOpen) {
      sawCard.current = false;
    } else if (pathname.startsWith(EMERGENCY_PREFIX)) {
      sawCard.current = true;
    } else if (sawCard.current) {
      setCardOpen(false);
    }
  }, [cardOpen, pathname]);
  useEffect(() => {
    if (!inMaintenance) setCardOpen(false);
  }, [inMaintenance]);

  if (state.decision === 'requiredUpdate') {
    return <RequiredUpdateScreen onUpdate={state.openUpdate} />;
  }
  const covered = inMaintenance && !cardOpen;
  return (
    <View style={{ flex: 1 }}>
      {state.decision === 'optionalUpdate' && (
        <OptionalUpdateCard onUpdate={state.openUpdate} onDismiss={state.dismissOptional} />
      )}
      <View
        style={covered ? { display: 'none' } : { flex: 1 }}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        testID="app-status-content"
      >
        {children}
      </View>
      {covered ? (
        <MaintenanceScreen
          message={state.maintenanceMessage}
          onRetry={state.recheck}
          onOpenEmergencyCard={
            hasCard && emergency
              ? () => {
                  setCardOpen(true);
                  emergency.open();
                }
              : undefined
          }
        />
      ) : null}
    </View>
  );
}
