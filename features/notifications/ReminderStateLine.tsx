// The shared reminder-state line: M02 Medication Details, the M03 review and the reconcile setup and result.
import React from 'react';
import { Linking, Pressable } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { deviceTimeZone, hhmmInZone } from '../medicines/medicineFormat';
import { reminderState } from './reminderState';
import { useReminderStatus, useThisPhoneReminders } from './useReminderData';

export function ReminderStateLine({ remindersOn, times, doses, today, testID = 'reminder-state' }: { remindersOn: boolean; times: readonly string[]; doses?: readonly { date: string; time: string }[]; today?: string; testID?: string }) {
  const { color: c } = useTheme();
  const { status } = useReminderStatus();
  const { on } = useThisPhoneReminders();
  const state = reminderState({ remindersOn, permission: status?.permission ?? null, onThisPhone: on, times, doses, today, nowHhmm: hhmmInZone(Date.now(), deviceTimeZone()) });
  if (!state) return null;
  if (state.kind === 'blocked') {
    return (
      <Pressable testID={testID} accessibilityRole="link" accessibilityLabel={state.text} onPress={() => void Linking.openSettings().catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text variant="caption" style={{ color: c.text.error }}>
          {state.text}
        </Text>
      </Pressable>
    );
  }
  return (
    <Text variant="caption" testID={testID} style={{ color: c.text.secondary }}>
      {state.text}
    </Text>
  );
}
