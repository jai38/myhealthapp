import React from 'react';
import { useRouter } from 'expo-router';
import { gated } from '../../../../features/family/ViewOnlyGate';
import SuggestionsRouteScreen from '../../../../features/conditions/Suggestions';

// R-CON-01 Screen C, "Check what your doctors wrote" (Plan v2 Phase 9 T8). The "N to review" card opens this
// route. Reading it writes nothing; a condition is created only by Add as Condition and the form's Save.
function ConditionSuggestionsRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/conditions'));
  return <SuggestionsRouteScreen onBack={leave} />;
}

export default gated(ConditionSuggestionsRoute);
