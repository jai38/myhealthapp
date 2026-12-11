// D13: the optional "finish checking this record" reminder, on S-RX-05 (opt-in, off by default) and R-DOC-02
// (the reminder line, with Remove). One reminder per record, 9:00 AM by default, set by hand only. It asks the
// phone to schedule a generic notification and the server to remember the time. It never marks a record checked
// and writes no dose (rules 14 and 15). Nothing about the record is in the notification (rule 8).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { cancelCheckReminder, defaultCheckReminderAt, reminderDayWord, setCheckReminder, syncCheckReminder } from '../../services/reminders';
import { formatTime12 } from '../../design/components/Inputs/time';
import { CautionNote, ErrorNote, LinkButton } from '../signin/SigninParts';
import { SwitchRow } from './NotificationsParts';

export interface RecordReminderViewProps {
  /** When the reminder rings, or null when none is set. */
  at: Date | null;
  nowMs: number;
  notice: 'notificationsOff' | 'failed' | null;
  busy: boolean;
  onSet: () => void;
  onRemove: () => void;
  testID?: string;
}

function timeText(d: Date): string {
  return formatTime12({ hour: d.getHours(), minute: d.getMinutes() }, t('time.am'), t('time.pm'));
}

export function RecordReminderView({ at, nowMs, notice, busy, onSet, onRemove, testID = 'rec-reminder' }: RecordReminderViewProps) {
  const { color: c } = useTheme();
  const next = at ?? defaultCheckReminderAt(nowMs);
  const when = t(reminderDayWord(next, nowMs) === 'today' ? 'pn.rec.when.today' : 'pn.rec.when.tomorrow');
  return (
    <GlassCard testID={testID} style={styles.card}>
      {at ? (
        <View style={styles.stack}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`${testID}-line`}>
            {t('pn.rec.line', { time: timeText(at), when: new Date(nowMs).toDateString() === at.toDateString() ? t('pn.rec.when.today') : at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) })}
          </Text>
          <LinkButton testID={`${testID}-remove`} label={t('pn.rec.remove')} onPress={onRemove} tone="danger" />
        </View>
      ) : (
        <SwitchRow
          testID={`${testID}-switch`}
          title={t('pn.rec.optIn')}
          detail={t('pn.rec.optInHelp', { time: timeText(next), when })}
          value={false}
          disabled={busy}
          onValueChange={(on) => (on ? onSet() : undefined)}
        />
      )}
      {notice === 'notificationsOff' ? <CautionNote testID={`${testID}-off`} body={t('pn.rec.notifOff')} /> : null}
      {notice === 'failed' ? <ErrorNote testID={`${testID}-failed`} body={t('pn.rec.failed')} /> : null}
    </GlassCard>
  );
}

/**
 * Container. `serverAt` is the record's `checkReminderAt`. Hidden by the caller for a fully checked record.
 * A refused permission still keeps the server time (the person's choice) and warns that it won't ring.
 */
export function RecordReminder({ recordId, serverAt, now = Date.now, testID }: { recordId: string; serverAt?: string | null; now?: () => number; testID?: string }) {
  const [at, setAt] = useState<Date | null>(null);
  const [notice, setNotice] = useState<'notificationsOff' | 'failed' | null>(null);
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

  const set = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    const when = defaultCheckReminderAt(now());
    const result = await setCheckReminder(recordId, when);
    if (!alive.current) return;
    setBusy(false);
    if (result === 'set') setAt(when);
    else setNotice(result === 'notifications_off' ? 'notificationsOff' : 'failed');
  }, [recordId, now]);

  const remove = useCallback(async () => {
    setBusy(true);
    await cancelCheckReminder(recordId);
    if (!alive.current) return;
    setBusy(false);
    setAt(null);
    setNotice(null);
  }, [recordId]);

  return <RecordReminderView at={at} nowMs={now()} notice={notice} busy={busy} onSet={() => void set()} onRemove={() => void remove()} testID={testID} />;
}

const styles = StyleSheet.create({ card: { gap: space.md }, stack: { gap: space.xs } });
