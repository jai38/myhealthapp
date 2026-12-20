import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { HandoverScreen } from '../features/family/HandoverScreen';
import { useFamilyNav } from '../features/family/familyNav';

export default function FamilyHandoverRoute() {
  const { profileId } = useLocalSearchParams<{ profileId?: string }>();
  const nav = useFamilyNav();
  if (typeof profileId !== 'string') return null;
  return <HandoverScreen nav={nav} profileId={profileId} />;
}
