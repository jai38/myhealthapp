// Owner feedback of 22 December 2026: amounts as a Samsung keyboard types them, the unit a form preselects, the channel
// reminders ring on, and the one-time ask for exact alarms.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return { default: { getItem: vi.fn(async (k: string) => m.get(k) ?? null), setItem: vi.fn(async (k: string, v: string) => void m.set(k, v)), removeItem: vi.fn(async (k: string) => void m.delete(k)) } };
});

import { amountNeedsUnit, amountOk, amountText, emptyDraft, unitAfterForm, unitForForm } from '../../features/medicines/scheduleModel';
import { CHANNEL_MEDICINE, ensureSetup, setNotificationsModuleForTesting } from '../../services/reminders/native';
import { sendTestReminder } from '../../services/reminders/testReminder';
import { closeExactAlarmPrompt, exactAlarmPromptVisible, offerExactAlarm } from '../../services/reminders/exactAlarm';
import { fakeNotifications } from './support';

describe('amounts as a phone keyboard types them', () => {
  it.each(['1', '1 ', ' 1', '\uFF11', '\u0967', '1\u00A0', '1\u200B', '1.', '1,5', '1.5', '.5', '0.5', '½', '1½', '1/2', '1 1/2'])('%j is a good amount with a unit', (raw) => {
    expect(amountOk({ amount: raw, unit: 'tablet' })).toBe(true);
    expect(amountOk({ amount: raw, unit: null })).toBe(false);
    expect(amountNeedsUnit({ amount: raw, unit: null })).toBe(true);
  });

  it('writes the plain number, and never the unit twice', () => {
    expect(amountText({ amount: '\uFF11 ', unit: 'tablet' })).toBe('1 tablet');
    expect(amountText({ amount: '1,5', unit: 'mL' })).toBe('1,5 mL');
    expect(amountText({ amount: '1 tablet', unit: 'tablet' })).toBe('1 tablet');
  });

  it('still refuses what is not an amount', () => {
    for (const raw of ['', 'abc', '1..2', '-1', '1,2,3']) expect(amountOk({ amount: raw, unit: 'tablet' })).toBe(false);
  });
});

describe('form to unit', () => {
  it.each([['tablet', 'tablet'], ['capsule', 'capsule'], ['syrup', 'mL'], ['drops', 'drops'], ['inhaler', 'puffs'], ['injection', 'units'], ['sachet', 'sachet'], ['powder', 'sachet']] as const)('%s gives %s', (form, unit) => {
    expect(unitForForm(form)).toBe(unit);
  });

  it('keeps a unit the person picked by hand, and guesses none for Other', () => {
    expect(unitAfterForm('spoon', 'tablet', 'syrup')).toBe('spoon');
    expect(unitAfterForm('tablet', 'tablet', 'capsule')).toBe('capsule');
    expect(unitForForm('other')).toBeNull();
  });
});

describe('reminders ring', () => {
  let n: ReturnType<typeof fakeNotifications>;
  beforeEach(() => {
    n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
  });

  it('a scheduled medicine starts with reminders on', () => {
    expect(emptyDraft('2026-11-06').remindersOn).toBe(true);
  });

  it('the medicine channel is high importance with sound and vibration, and the test uses it', async () => {
    await ensureSetup();
    expect(n.mod.setNotificationChannelAsync).toHaveBeenCalledWith(CHANNEL_MEDICINE, expect.objectContaining({ importance: 4, sound: 'default', enableVibrate: true, vibrationPattern: expect.any(Array) }));
    expect(await sendTestReminder(null)).toBe('sent');
    expect([...n.store.values()][0]!.trigger.channelId).toBe(CHANNEL_MEDICINE);
  });

  it('asks about exact alarms once, and only where Android leaves them off', async () => {
    await offerExactAlarm('android', 33);
    await offerExactAlarm('ios', 34);
    expect(exactAlarmPromptVisible()).toBe(false);
    await offerExactAlarm('android', 34);
    expect(exactAlarmPromptVisible()).toBe(true);
    closeExactAlarmPrompt();
    await offerExactAlarm('android', 34);
    expect(exactAlarmPromptVisible()).toBe(false);
  });

});
