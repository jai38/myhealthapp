// Thin Expo Router route: M02 Medicine detail. The screen lives in features/medicines/.
import { useLocalSearchParams } from 'expo-router';
import MedicineDetailScreen from '../../../../features/medicines/MedicineDetailScreen';

export default function MedicineRoute() {
  const { id, sheet } = useLocalSearchParams<{ id: string; sheet?: string }>();
  // The Notifications centre's Extend button opens M02 with its Extend sheet already up (NB-01 v1.2).
  return <MedicineDetailScreen id={String(id)} openExtend={sheet === 'extend'} />;
}
