import React from 'react';
import { ManageProfilesScreen } from '../features/family/ManageProfilesScreen';
import { useFamilyNav } from '../features/family/familyNav';

// Manage profiles (PR-06): the profiles you manage, requests waiting, Add profile. Reached from Profile → Family.
export default function ManageProfilesRoute() {
  return <ManageProfilesScreen nav={useFamilyNav()} />;
}
