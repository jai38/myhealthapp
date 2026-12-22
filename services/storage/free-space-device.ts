import { Platform } from 'react-native';
// The phone's free space, from expo-file-system (ED-01 §5). Imported when the person starts something that
// writes a file, not at launch. Returns null when the phone will not say, which never blocks anything.
export async function freeDiskBytes(): Promise<number | null> {
  // A browser has no figure to give and reads as 0, which would call every phone full.
  if (Platform.OS === 'web') return null;
  try {
    const { Paths } = await import('expo-file-system');
    const free = Paths.availableDiskSpace;
    return typeof free === 'number' && Number.isFinite(free) ? free : null;
  } catch {
    return null;
  }
}
