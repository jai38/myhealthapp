import React from 'react';
import { WhoCanSeeScreen } from '../features/family/WhoCanSeeScreen';
import { useFamilyNav } from '../features/family/familyNav';

export default function FamilyWhoRoute() {
  return <WhoCanSeeScreen nav={useFamilyNav()} />;
}
