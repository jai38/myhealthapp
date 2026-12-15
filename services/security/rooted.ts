// Rooted or jailbroken phone (Phase v2-11 T1, PR-04 Screen A card and Screen B line, PR4-OD-5).
// expo-device's check is experimental and can be wrong, so this only informs and never blocks. OK hides the
// card for good on this phone (a flag next to the app lock flag), and a grey line stays on Screen B.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

const KEY = '@myhealthapp/rooted_card_dismissed';

/** 'card': changed phone, not yet acknowledged. 'line': acknowledged. 'hidden': nothing to say. */
export type RootedState = 'hidden' | 'card' | 'line';

export function rootedStateOf(rooted: boolean, dismissed: boolean): RootedState {
  if (!rooted) return 'hidden';
  return dismissed ? 'line' : 'card';
}

export async function detectRooted(): Promise<boolean> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return false;
  try {
    return (await Device.isRootedExperimentalAsync()) === true;
  } catch {
    return false;
  }
}

async function isDismissed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'yes';
  } catch {
    return false;
  }
}

export async function getRootedState(): Promise<RootedState> {
  const rooted = await detectRooted();
  return rootedStateOf(rooted, rooted ? await isDismissed() : false);
}

export async function dismissRootedCard(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, 'yes');
  } catch {
    // Storage unavailable: the card shows again next time.
  }
}
