import React from 'react';
import { WhoKeepsAccessScreen } from '../features/family/WhoKeepsAccess';
import { useFamilyNav } from '../features/family/familyNav';

// Who keeps access: the young adult's decision for each former guardian, from Who can see my profile.
export default function FamilyKeepRoute() {
  return <WhoKeepsAccessScreen onBack={useFamilyNav().back} />;
}
