import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { LinkSettingsScreen } from '../features/family/LinkSettingsScreen';
import { useFamilyNav } from '../features/family/familyNav';

// Settings for one profile you manage. The profile id is only a way to find the row in the signed-in person's own list.
export default function FamilyLinkRoute() {
  const { profileId } = useLocalSearchParams<{ profileId?: string }>();
  const nav = useFamilyNav();
  if (typeof profileId !== 'string') return null;
  return <LinkSettingsScreen nav={nav} profileId={profileId} />;
}
