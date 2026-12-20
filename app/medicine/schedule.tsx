// Thin Expo Router route: M03 Schedule a Medicine or Supplement (params: mode, id). Not opened on a profile that is View only.
import ScheduleScreen from '../../features/medicines/ScheduleScreen';
import { gated } from '../../features/family/ViewOnlyGate';

export default gated(ScheduleScreen);
