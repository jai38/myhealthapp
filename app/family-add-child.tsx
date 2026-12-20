import React from 'react';
import { AddChildScreen } from '../features/family/AddChildScreen';
import { useFamilyNav } from '../features/family/familyNav';

export default function AddChildRoute() {
  return <AddChildScreen nav={useFamilyNav()} />;
}
