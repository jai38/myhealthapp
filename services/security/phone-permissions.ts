// What this phone currently allows Ayoreni (Consent & permissions, PR-01 §5.2): camera and notifications.
// Reads only; never prompts. Open Settings sends the person to the phone's own settings.
import { Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { getReminderStatus } from '../reminders/permission';
import { withAyoreniOpenedUi } from './app-lock';

export type PhonePermission = 'granted' | 'blocked' | 'not_asked';
export interface PhonePermissions {
  camera: PhonePermission;
  notifications: PhonePermission;
}

export async function readPhonePermissions(): Promise<PhonePermissions> {
  let camera: PhonePermission = 'not_asked';
  try {
    const p = await ImagePicker.getCameraPermissionsAsync();
    camera = p.granted ? 'granted' : p.canAskAgain === false || p.status === 'denied' ? 'blocked' : 'not_asked';
  } catch {
    camera = 'not_asked';
  }
  let notifications: PhonePermission = 'not_asked';
  try {
    notifications = (await getReminderStatus()).permission;
  } catch {
    notifications = 'not_asked';
  }
  return { camera, notifications };
}

export function openPhoneSettingsScreen(): Promise<void> {
  return withAyoreniOpenedUi(() => Linking.openSettings()).catch(() => {});
}
