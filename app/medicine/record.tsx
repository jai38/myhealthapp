// Thin Expo Router route: M04 Record a Medicine Taken (param: from). Not opened on a profile that is View only.
import RecordScreen from '../../features/medicines/RecordScreen';
import { gated } from '../../features/family/ViewOnlyGate';

export default gated(RecordScreen);
