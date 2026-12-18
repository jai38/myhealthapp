// R-DOC-02 §6 / S-RX-05: "Remind you to finish checking?". One-time options (Tomorrow, In 3 days, In 1 week,
// Choose a date), the time row "9:00 AM · Change", Set Reminder, and Don't Remind Me. Off by default; setting
// one is the person's action only. The notification itself is generic and carries nothing of the record (rule 8).
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { WheelColumn, TimeWheel } from '../../design/components/Glass/TimeWheel';
import { formatTime12 } from '../../design/components/Inputs/time';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { DEFAULT_REMIND_TIME, MAX_REMIND_DAYS, isValidRemindAt, remindAt, type RemindChoice } from './finishReminderModel';

export interface RemindSheetProps {
  visible: boolean;
  nowMs: number;
  /** A reminder already set: the sheet opens on its day and time, and Set Reminder replaces it. */
  current?: Date | null;
  busy?: boolean;
  /** Set once the phone said it can't ring: Open Settings or Keep Anyway. */
  notificationsOff?: boolean;
  failed?: boolean;
  onSet: (at: Date) => void;
  onKeepAnyway: (at: Date) => void;
  onOpenSettings: () => void;
  onDont: () => void;
  onClose: () => void;
}

const OPTIONS: { choice: RemindChoice; label: 'remind.tomorrow' | 'remind.in3' | 'remind.week' | 'remind.choose' }[] = [
  { choice: 'tomorrow', label: 'remind.tomorrow' },
  { choice: 'in3', label: 'remind.in3' },
  { choice: 'week', label: 'remind.week' },
  { choice: 'date', label: 'remind.choose' },
];

const pad = (n: number) => String(n).padStart(2, '0');

export function RemindSheet(p: RemindSheetProps) {
  const { color: c } = useTheme();
  const [choice, setChoice] = useState<RemindChoice>('tomorrow');
  const [time, setTime] = useState<{ hour: number; minute: number }>({ ...DEFAULT_REMIND_TIME });
  const [date, setDate] = useState<Date>(() => new Date(p.nowMs + 14 * 24 * 3600 * 1000));
  const [editing, setEditing] = useState<'time' | 'date' | null>(null);

  useEffect(() => {
    if (!p.visible) return;
    setEditing(null);
    if (p.current) {
      setTime({ hour: p.current.getHours(), minute: p.current.getMinutes() });
      setDate(p.current);
      setChoice('date');
    } else {
      setChoice('tomorrow');
      setTime({ ...DEFAULT_REMIND_TIME });
    }
  }, [p.visible, p.current]);

  const at = remindAt(choice, p.nowMs, time, date);
  const valid = isValidRemindAt(at, p.nowMs);
  const timeText = formatTime12(time, t('time.am'), t('time.pm'));
  const wheelTime = new Date(2000, 0, 1, time.hour, time.minute);

  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('remind.title')} testID="remind-sheet">
      <View style={styles.body}>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('remind.body')}
        </Text>

        <View style={[styles.list, { borderColor: c.bg.divider, backgroundColor: c.bg.surface }]}>
          {OPTIONS.map((o, i) => {
            const selected = choice === o.choice;
            return (
              <Pressable
                key={o.choice}
                testID={`remind-${o.choice}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(o.label)}
                onPress={() => {
                  setChoice(o.choice);
                  setEditing(o.choice === 'date' ? 'date' : null);
                }}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.bg.divider }]}
              >
                <Text variant={selected ? 'bodyStrong' : 'body'} style={{ color: selected ? c.text.link : c.text.primary }}>
                  {t(o.label)}
                </Text>
                {selected ? <Icon name="checkmark" size="md" color={c.text.link} /> : null}
              </Pressable>
            );
          })}
        </View>

        {choice === 'date' && editing === 'date' ? (
          <View style={styles.wheels} testID="remind-date-wheel">
            <WheelColumn items={Array.from({ length: 31 }, (_, i) => i + 1)} selected={date.getDate()} label={t('remind.pickDateTitle')} render={(n) => pad(n)} onSelect={(day) => setDate((d) => new Date(d.getFullYear(), d.getMonth(), day))} />
            <WheelColumn items={Array.from({ length: 12 }, (_, i) => i)} selected={date.getMonth()} label={t('remind.pickDateTitle')} render={(m) => t(`month.${m + 1}` as Parameters<typeof t>[0])} onSelect={(m) => setDate((d) => new Date(d.getFullYear(), m, Math.min(d.getDate(), 28)))} />
            <WheelColumn items={[new Date(p.nowMs).getFullYear(), new Date(p.nowMs).getFullYear() + 1]} selected={date.getFullYear()} label={t('remind.pickDateTitle')} render={(y) => String(y)} onSelect={(y) => setDate((d) => new Date(y, d.getMonth(), d.getDate()))} />
          </View>
        ) : null}
        {choice === 'date' && !valid ? (
          <Text variant="caption" style={{ color: c.text.error }} accessibilityRole="alert" testID="remind-date-invalid">
            {t('remind.dateInvalid', { days: MAX_REMIND_DAYS })}
          </Text>
        ) : null}

        <View style={[styles.timeRow, { backgroundColor: c.bg.tintBlue }]}>
          <Text variant="body" tabular style={{ color: c.text.primary }} testID="remind-time">
            {timeText}
          </Text>
          <Pressable testID="remind-time-change" accessibilityRole="button" accessibilityLabel={t('remind.timeChange')} onPress={() => setEditing(editing === 'time' ? null : 'time')} hitSlop={8}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('remind.timeChange')}
            </Text>
          </Pressable>
        </View>
        {editing === 'time' ? (
          <TimeWheel value={wheelTime} twelveHour onChange={(d) => setTime({ hour: d.getHours(), minute: d.getMinutes() })} testID="remind-time-wheel" />
        ) : null}

        {p.notificationsOff ? (
          <View style={[styles.notice, { backgroundColor: c.dose.notConfirmed.bg }]} testID="remind-off">
            <Text variant="callout" style={{ color: c.text.primary }}>
              {t('remind.off')}
            </Text>
            <View style={styles.noticeButtons}>
              <Button testID="remind-open-settings" label={t('remind.openSettings')} variant="secondary" onPress={p.onOpenSettings} />
              <Button testID="remind-keep" label={t('remind.keepAnyway')} variant="text" onPress={() => p.onKeepAnyway(at)} disabled={!valid || p.busy} />
            </View>
          </View>
        ) : null}
        {p.failed ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="remind-failed">
            {t('remind.failed')}
          </Text>
        ) : null}

        <Button testID="remind-set" label={t('remind.set')} onPress={() => p.onSet(at)} disabled={!valid || p.busy} fullWidth />
        <Button testID="remind-dont" label={t('remind.dont')} variant="text" onPress={p.onDont} fullWidth />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.lg },
  list: { borderWidth: 1, borderRadius: radius.input, overflow: 'hidden' },
  option: { minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  wheels: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  timeRow: { minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, borderRadius: radius.input },
  notice: { gap: space.sm, padding: space.md, borderRadius: radius.input },
  noticeButtons: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
});
