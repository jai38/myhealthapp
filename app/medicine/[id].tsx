// Thin Expo Router route: M02 Medicine detail. The screen lives in features/medicines/.
import { useLocalSearchParams } from 'expo-router';
import MedicineDetailScreen from '../../features/medicines/MedicineDetailScreen';

export default function MedicineRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MedicineDetailScreen id={String(id)} />;
}
