import React from 'react';
import { useRouter } from 'expo-router';
import { SuggestionsPlaceholder } from '../../features/conditions/SuggestionsPlaceholder';

// R-CON-01 Screen C, "Check what your doctors wrote". The "N to review" card opens this route. T8 fills it;
// until then it says so and nothing is created or changed here.
export default function ConditionSuggestionsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/conditions'));
  return <SuggestionsPlaceholder onBack={leave} />;
}
