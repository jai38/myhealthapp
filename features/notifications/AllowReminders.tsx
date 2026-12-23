// The "Allow reminders" step (allowStep.ts): one screen, shown over sign-up (after the code, before the profile) and
// once over the app for someone already signed in. Either button closes it; "Not now" never blocks the person.
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { LockAware } from '../../design/components/Containers/LockAware';
import { MeshBackground } from '../../design/components/Foundations/MeshBackground';
import { Text } from '../../design/components/Foundations/Text';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { allowStepRequests, needsAlarmPage, needsAllowStep, phoneOs, runAllowStep, saveAllowAnswer, subscribeAllowStep, type AllowDeps, type PhoneOs } from '../../services/reminders/allowStep';
import { openExactAlarmSettings } from '../../services/reminders/exactAlarm';
import { reminderEngine } from '../../services/reminders/engine';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';
import { consentGateState, subscribeConsentGate } from '../consent/consentGateState';
import { HeroIcon, Lead, SigninLayout, Title } from '../signin/SigninParts';

const appSettings = () => withAyoreniOpenedUi(() => Linking.openSettings()).then(() => undefined);

const defaultDeps: AllowDeps = {
  openAlarmPage: () => withAyoreniOpenedUi(openExactAlarmSettings),
  openAppSettings: appSettings,
  schedule: () => {
    reminderEngine.rearm();
    return reminderEngine.refresh();
  },
};

export function AllowRemindersView({ android, alarmStep, busy, onAllow, onNotNow, onAppSettings }: { android: boolean; alarmStep: boolean; busy: boolean; onAllow: () => void; onNotNow: () => void; onAppSettings: () => void }) {
  const { color: c } = useTheme();
  const item = (title: string, body: string, testID: string) => (
    <GlassCard testID={testID} style={styles.item}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {title}
      </Text>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {body}
      </Text>
    </GlassCard>
  );
  const quiet = (label: string, onPress: () => void, testID: string) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.quiet}>
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <SigninLayout
      testID="allow-reminders"
      footer={
        <>
          <PrimaryButton testID="allow-reminders-allow" label={t('pn.allow.button')} onPress={onAllow} disabled={busy} />
          {quiet(t('pn.allow.notNow'), onNotNow, 'allow-reminders-not-now')}
        </>
      }
    >
      <HeroIcon name="notifications-outline" />
      <Title>{t('pn.allow.title')}</Title>
      <Lead>{t('pn.allow.lead')}</Lead>
      {item(t('pn.allow.notifyTitle'), t('pn.allow.notifyBody'), 'allow-reminders-notify')}
      {alarmStep ? item(t('pn.allow.alarmTitle'), t('pn.allow.alarmBody'), 'allow-reminders-alarm') : null}
      {android ? (
        <View style={styles.battery}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pn.allow.battery')}
          </Text>
          {quiet(t('pn.allow.batteryButton'), onAppSettings, 'allow-reminders-settings')}
        </View>
      ) : null}
    </SigninLayout>
  );
}

export function AllowRemindersGate({ userId, phone, deps = defaultDeps, afterConsent = false }: { userId: string | null; phone?: PhoneOs; deps?: AllowDeps; afterConsent?: boolean }) {
  const on = phone ?? phoneOs();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const requests = useSyncExternalStore(subscribeAllowStep, allowStepRequests, allowStepRequests);
  // Only a tap made while this is mounted opens it again.
  const seen = useRef(requests);
  // Signed in, the consent sheet goes first (ReconsentGate).
  const consent = useSyncExternalStore(subscribeConsentGate, consentGateState, consentGateState);

  useEffect(() => {
    if (!userId) return undefined;
    let current = true;
    void needsAllowStep(userId, on).then((needed) => {
      if (current && needed) {
        Keyboard?.dismiss?.();
        setVisible(true);
      }
    });
    return () => {
      current = false;
    };
    // The phone does not change while the app runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (requests !== seen.current) {
      seen.current = requests;
      setVisible(true);
    }
  }, [requests]);

  if (!visible || !userId || (afterConsent && consent !== 'clear')) return null;

  const allow = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await runAllowStep(userId, on, deps);
    } finally {
      running.current = false;
      setBusy(false);
      setVisible(false);
    }
  };
  const notNow = () => {
    setVisible(false);
    void saveAllowAnswer(userId, 'declined');
  };

  return (
    <Modal visible animationType="fade" onRequestClose={notNow} statusBarTranslucent>
      <LockAware>
        <MeshBackground />
        <AllowRemindersView
          android={on.os === 'android'}
          alarmStep={needsAlarmPage(on)}
          busy={busy}
          onAllow={() => void allow()}
          onNotNow={notNow}
          onAppSettings={() => void (deps.openAppSettings ?? appSettings)().catch(() => {})}
        />
      </LockAware>
    </Modal>
  );
}

const styles = StyleSheet.create({
  item: { gap: 2, borderRadius: radius.card },
  battery: { gap: space.xs },
  quiet: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
