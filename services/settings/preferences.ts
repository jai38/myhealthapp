// Display preferences (Plan v2 Phase 3 T5, decision D2): units and appearance, kept on this phone
// only. Nothing here is sent to the server. The server keeps metric; these settings only change
// what is shown and what the Health Details and S04 unit switches start on.
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type HeightPreference = 'cm' | 'in';
export type WeightPreference = 'kg' | 'lb';
export type AppearancePreference = 'system' | 'light' | 'dark';

export interface Preferences {
  heightUnit: HeightPreference;
  weightUnit: WeightPreference;
  appearance: AppearancePreference;
}

export const DEFAULT_PREFERENCES: Preferences = { heightUnit: 'cm', weightUnit: 'kg', appearance: 'system' };

export const PREFERENCES_KEY = '@myhealthapp/preferences';

/** Reads a stored value. Anything unreadable or unknown falls back to the defaults. Never throws. */
export function parsePreferences(raw: string | null | undefined): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return DEFAULT_PREFERENCES;
    const o = v as Partial<Record<keyof Preferences, unknown>>;
    return {
      heightUnit: o.heightUnit === 'in' ? 'in' : 'cm',
      weightUnit: o.weightUnit === 'lb' ? 'lb' : 'kg',
      appearance: o.appearance === 'light' || o.appearance === 'dark' ? o.appearance : 'system',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

let current: Preferences = DEFAULT_PREFERENCES;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

export function currentPreferences(): Preferences {
  return current;
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reads the saved preferences into memory. Called once at launch; storage errors keep the defaults. */
export async function loadPreferences(): Promise<Preferences> {
  try {
    current = parsePreferences(await AsyncStorage.getItem(PREFERENCES_KEY));
  } catch {
    current = DEFAULT_PREFERENCES;
  }
  emit();
  return current;
}

/** Saves a change. The new value applies at once; if storage fails it lasts until the app closes. */
export async function updatePreferences(patch: Partial<Preferences>): Promise<Preferences> {
  current = { ...current, ...patch };
  emit();
  try {
    await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable: the choice still applies for this session.
  }
  return current;
}

/** The preferences, re-rendering when they change. */
export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribePreferences, currentPreferences, currentPreferences);
}
