// What this phone tells the server about itself at sign-in: a name, its platform and, since
// PR-04, its model ("iPhone 15", "Pixel 7") from expo-device. The model is a label only: 64
// characters at most, control characters removed (api.md, ui-needs 7 Dec 2026).
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import type { DeviceInfo } from './phone-auth-client';

/** Strips control characters and caps the length; null when nothing is left. */
export function cleanModel(raw: string | null | undefined): string | null {
  const clean = (raw ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, 64).trim();
  return clean === '' ? null : clean;
}

export function currentDevice(installId: string): DeviceInfo {
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'other';
  const name = platform === 'ios' ? 'iPhone' : platform === 'android' ? 'Android phone' : platform === 'web' ? 'Web browser' : 'Device';
  const model = platform === 'web' ? null : cleanModel(Device.modelName);
  return model ? { installId, name, platform, model } : { installId, name, platform };
}
