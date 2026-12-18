// D13 / RX-VER-14, as the design draws it (D5): the optional "finish checking" reminder is a one-time sheet
// (Tomorrow · In 3 days · In 1 week · Choose a date · Don't Remind Me), not a switch. One reminder per record,
// set by hand only. It asks the phone to schedule a generic notification and the server to remember the time.
// It never marks a record checked and writes no dose (rules 14 and 15). Nothing about the record is in the
// notification (rule 8).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { formatTime12 } from '../../design/components/Inputs/time';
import { cancelCheckReminder, setCheckReminder, syncCheckReminder } from '../../services/reminders';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';
import { DEFAULT_REMIND_TIME, remindAt, type RemindChoice } from './finishReminderModel';
import { RemindSheet } from './RemindSheet';

/** "Thu 27 Nov, 9:00 AM". */
export function reminderWhen(at: Date): string {
  const weekday = at.toLocaleDateString('en-GB', { weekday: 'short' });
  return t('remind.when', {
    weekday,
    day: at.getDate(),
    month: t(`month.${at.getMonth() + 1}` as Parameters<typeof t>[0]),
    time: formatTime12({ hour: at.getHours(), minute: at.getMinutes() }, t('time.am'), t('time.pm')),
  });
}

export interface FinishReminderApi {
  /** When the reminder rings, or null. */
  at: Date | null;
  nowMs: number;
  openSheet: () => void;
  /** One tap from a chip: sets the reminder for that day at 9:00 AM. */
  setQuick: (choice: Exclude<RemindChoice, 'date'>) => void;
  remove: () => void;
  /** The sheet to render once, anywhere in the screen. */
  sheet: React.ReactNode;
}

export function useFinishReminder({ recordId, serverAt, now = Date.now }: { recordId: string; serverAt?: string | null; now?: () => number }): FinishReminderApi {
  const [at, setAt] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [off, setOff] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    void syncCheckReminder(recordId, serverAt, now()).then((d) => {
      if (alive.current) setAt(d);
    });
    return () => {
      alive.current = false;
    };
  }, [recordId, serverAt, now]);

  const set = useCallback(
    async (when: Date, keepAnyway = false): Promise<'set' | 'off' | 'failed'> => {
      setBusy(true);
      setFailed(false);
      const result = await setCheckReminder(recordId, when, { keepAnyway });
      if (!alive.current) return 'failed';
      setBusy(false);
      if (result === 'set') {
        setAt(when);
        setOff(false);
        setOpen(false);
        return 'set';
      }
      if (result === 'notifications_off') {
        setOff(true);
        return 'off';
      }
      setFailed(true);
      return 'failed';
    },
    [recordId],
  );

  const remove = useCallback(() => {
    setBusy(true);
    void cancelCheckReminder(recordId).then(() => {
      if (!alive.current) return;
      setBusy(false);
      setAt(null);
      setOff(false);
      setOpen(false);
    });
  }, [recordId]);

  const nowMs = now();
  const sheet = (
    <RemindSheet
      visible={open}
      nowMs={nowMs}
      current={at}
      busy={busy}
      notificationsOff={off}
      failed={failed}
      onSet={(when) => void set(when)}
      onKeepAnyway={(when) => void set(when, true)}
      onOpenSettings={() => void withAyoreniOpenedUi(() => Linking.openSettings()).catch(() => {})}
      onDont={remove}
      onClose={() => {
        setOpen(false);
        setOff(false);
        setFailed(false);
      }}
    />
  );
  return {
    at,
    nowMs,
    openSheet: () => setOpen(true),
    setQuick: (choice) => {
      void set(remindAt(choice, now(), DEFAULT_REMIND_TIME)).then((r) => {
        // A phone that can't ring asks first: the sheet explains and offers Keep Anyway.
        if (r === 'off') setOpen(true);
      });
    },
    remove,
    sheet,
  };
}

/** The status card's reminder line: "Reminder · Thu 27 Nov, 9:00 AM · Change · Remove". */
export function ReminderLine({ reminder, testID = 'rec-reminder' }: { reminder: FinishReminderApi; testID?: string }) {
  const { color: c } = useTheme();
  if (!reminder.at) return null;
  return (
    <View style={styles.line} testID={testID}>
      <Text variant="caption" style={[styles.lineText, { color: c.text.secondary }]} testID={`${testID}-line`}>
        {t('rec02.reminderLine', { when: reminderWhen(reminder.at) })}
      </Text>
      <Pressable testID={`${testID}-change`} accessibilityRole="button" accessibilityLabel={t('rec02.reminderChange')} onPress={reminder.openSheet} hitSlop={8}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('rec02.reminderChange')}
        </Text>
      </Pressable>
      <Pressable testID={`${testID}-remove`} accessibilityRole="button" accessibilityLabel={t('rec02.reminderRemove')} onPress={reminder.remove} hitSlop={8}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('rec02.reminderRemove')}
        </Text>
      </Pressable>
    </View>
  );
}

const CHIPS: { choice: Exclude<RemindChoice, 'date'>; key: 'remind.tomorrow' | 'remind.in3' | 'remind.week' }[] = [
  { choice: 'tomorrow', key: 'remind.tomorrow' },
  { choice: 'in3', key: 'remind.in3' },
  { choice: 'week', key: 'remind.week' },
];

/** S-RX-05: "Remind me to finish checking" with the one-tap chips, and the reminder line once one is set. */
export function ReminderChips({ reminder, testID = 'rec-reminder' }: { reminder: FinishReminderApi; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID} style={styles.card}>
      {reminder.at ? (
        <ReminderLine reminder={reminder} testID={testID} />
      ) : (
        <>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('remind.chips')}
          </Text>
          <View style={styles.chips}>
            {CHIPS.map((chip) => (
              <Pressable key={chip.choice} testID={`${testID}-${chip.choice}`} accessibilityRole="button" accessibilityLabel={t(chip.key)} onPress={() => reminder.setQuick(chip.choice)} style={[styles.chip, { borderColor: c.bg.divider, backgroundColor: c.bg.surface }]}>
                <Text variant="callout" style={{ color: c.text.link }}>
                  {t(chip.key)}
                </Text>
              </Pressable>
            ))}
            <Pressable testID={`${testID}-date`} accessibilityRole="button" accessibilityLabel={t('remind.choose')} onPress={reminder.openSheet} style={[styles.chip, { borderColor: c.bg.divider, backgroundColor: c.bg.surface }]}>
              <Text variant="callout" style={{ color: c.text.link }}>
                {t('remind.choose')}
              </Text>
            </Pressable>
          </View>
        </>
      )}
      {reminder.sheet}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  lineText: { flex: 1, minWidth: 120 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: size.touchMin, paddingHorizontal: space.md, justifyContent: 'center', borderRadius: radius.full, borderWidth: 1 },
});
