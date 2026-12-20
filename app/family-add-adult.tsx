import React from 'react';
import { AddAdultScreen } from '../features/family/AddAdultScreen';
import { useFamilyNav } from '../features/family/familyNav';

export default function AddAdultRoute() {
  return <AddAdultScreen nav={useFamilyNav()} />;
}
