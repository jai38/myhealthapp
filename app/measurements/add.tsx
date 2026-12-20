import AddReadingRouteScreen from '../../features/measurements/AddReading';
import { gated } from '../../features/family/ViewOnlyGate';

// HM-01 H3 Add Reading: from Today's Quick Action, Health Measurements, Health Details. Params `type`, `edit`.
// Phase 12: not opened on a profile that is View only.
export default gated(AddReadingRouteScreen);
