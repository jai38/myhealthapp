import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { IncomingRequestScreen } from '../features/family/IncomingRequestScreen';
import { useFamilyNav } from '../features/family/familyNav';

// A request for you (the bell item `family_request`, or Profile → Family → Requests for you). ?grantId= opens that one.
export default function FamilyRequestRoute() {
  const { grantId } = useLocalSearchParams<{ grantId?: string }>();
  return <IncomingRequestScreen nav={useFamilyNav()} grantId={typeof grantId === 'string' ? grantId : undefined} />;
}
