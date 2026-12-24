// Phase 8 T3 (D7, D9, D13): connects the reminder engine's small interfaces to the server routes from backend T1
// (api.md, "This phone: /auth/devices/current/*" and "check-reminder"). Called once from the root layout.
// Phone-session-only routes answer 404 for any other token: that means "not available", never an error state.
// No medicine name, no patient id and no token value is logged or sent beyond what each route takes.
import { Platform } from 'react-native';
import { z } from 'zod';
import { ApiError, api as defaultApi, type ApiClient } from '../api/client';
import { setCheckReminderSink } from './checkReminder';
import { setDeviceRemindersSource, setPushTokenSink, type DeviceRemindersSource } from './device';

const RemindersSchema = z.object({
  remindersEnabled: z.boolean(),
  phonesSignedIn: z.number(),
  ringsOn: z.object({ id: z.string(), name: z.string(), model: z.string().nullish(), current: z.boolean() }).nullable(),
});
export type DeviceReminders = z.infer<typeof RemindersSchema>;
const wrap = <S extends z.ZodTypeAny>(schema: S) => z.object({ data: schema });

const isNotAvailable = (e: unknown): boolean => e instanceof ApiError && e.statusCode === 404;

export function createDeviceRemindersSource(client: Pick<ApiClient, 'get' | 'put'> = defaultApi, os?: string): DeviceRemindersSource {
  /** null when the route is not available for this session (404). Other failures throw, and the caller decides. */
  async function read(): Promise<DeviceReminders | null> {
    try {
      return wrap(RemindersSchema).parse(await client.get('/auth/devices/current/reminders')).data;
    } catch (e) {
      if (isNotAvailable(e)) return null;
      throw e;
    }
  }
  async function write(body: { enabled: boolean } | { useDefault: true }): Promise<void> {
    try {
      await client.put('/auth/devices/current/reminders', body);
    } catch (e) {
      if (isNotAvailable(e)) return;
      throw e;
    }
  }
  const source: DeviceRemindersSource = {
    // Not available means no per-phone setting exists: this phone rings.
    isOn: async () => (await read())?.remindersEnabled ?? true,
    setOn: (on) => write({ enabled: on }),
    claim: () => write({ useDefault: true }),
    phonesSignedIn: async () => (await read())?.phonesSignedIn ?? null,
    ringingPhoneName: async () => {
      const r = await read();
      if (!r || !r.ringsOn || r.ringsOn.current) return null;
      return (r.ringsOn.model && r.ringsOn.model.trim()) || r.ringsOn.name;
    },
  };
  // A browser cannot ring: it never writes the setting, so signing in on the web leaves the phone's reminders alone.
  if (os === 'web') {
    delete source.setOn;
    delete source.claim;
  }
  return source;
}

export function connectReminderServer(client: ApiClient = defaultApi, os: string = Platform.OS): void {
  setDeviceRemindersSource(createDeviceRemindersSource(client, os));
  // D9: the Expo push token, for account alerts only. A 404 (not a phone session) is not an error.
  setPushTokenSink({
    register: async ({ token, platform }) => {
      try {
        await client.put('/auth/devices/current/push-token', { token, platform });
      } catch (e) {
        if (!isNotAvailable(e)) throw e;
      }
    },
    remove: async () => {
      try {
        await client.delete('/auth/devices/current/push-token');
      } catch (e) {
        if (!isNotAvailable(e)) throw e;
      }
    },
  });
  // D13: the record-checking reminder time, stored with the record.
  setCheckReminderSink({
    put: async (recordId, at) => {
      try {
        await client.put(`/records/${encodeURIComponent(recordId)}/check-reminder`, { at });
      } catch (e) {
        // A record that is already fully checked needs no reminder; the phone cancels its own.
        if (!(e instanceof ApiError && e.statusCode === 409)) throw e;
      }
    },
    remove: async (recordId) => {
      await client.delete(`/records/${encodeURIComponent(recordId)}/check-reminder`);
    },
  });
}
