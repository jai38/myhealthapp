// Phase 8 T2 (D2): the "Show medicine names" setting. Per phone, kept on this phone only, off by default.
// It is never sent to a server. T3's Screen A turns it on or off; each change reschedules at once.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SHOW_NAMES_KEY = '@ayoreni/reminders/show_names';

let showNames = false;
let loaded = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

export function showMedicineNames(): boolean {
  return showNames;
}

export function subscribeShowNames(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useShowMedicineNames(): boolean {
  return useSyncExternalStore(subscribeShowNames, showMedicineNames, showMedicineNames);
}

/** Reads the stored choice once. Anything unreadable stays off. */
export async function loadShowMedicineNames(): Promise<boolean> {
  if (loaded) return showNames;
  try {
    showNames = (await AsyncStorage.getItem(SHOW_NAMES_KEY)) === '1';
  } catch {
    showNames = false;
  }
  loaded = true;
  emit();
  return showNames;
}

export async function setShowMedicineNames(value: boolean): Promise<void> {
  showNames = value;
  loaded = true;
  emit();
  try {
    await AsyncStorage.setItem(SHOW_NAMES_KEY, value ? '1' : '0');
  } catch {
    // The choice still holds until the app closes.
  }
}

/** Back to off. Used when the person leaves, so the next person on this phone starts with names hidden. */
export async function resetShowMedicineNames(): Promise<void> {
  showNames = false;
  loaded = true;
  emit();
  try {
    await AsyncStorage.removeItem(SHOW_NAMES_KEY);
  } catch {
    // ignore
  }
}
