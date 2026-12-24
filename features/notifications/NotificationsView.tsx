// PR-05 Screen A, Notifications (Phase 8 T3). Views only: the container owns the reads and the writes.
// Order: delivery problem card, REMINDERS, LOCK SCREEN, ACCOUNT ALERTS, footnotes. No health data on it, and
// nothing on it marks a dose (rules 14 and 15).
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { Toast } from '../../design/components/Feedback/Toast';
import { GlassCard } from '../../design/components/Glass';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { doseText, type ReminderCourse } from '../../services/reminders/slots';
import type { ReminderStatus } from '../../services/reminders/permission';
import { ConfirmSheet } from '../security/SecurityParts';
import { DetailLayout, IconChip, NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { ActionRow, AmberCard, Note, SwitchRow } from './NotificationsParts';
import { medicinesSubtitle, screenAState, type ListedCourse } from './notificationsModel';

export interface NotificationsViewProps {
  status: ReminderStatus | null;
  /** More than one phone is signed in: show "Reminders on this phone". */
  morePhones: boolean;
  thisPhoneOn: boolean;
  /** The phone that rings when this one is off, or null. */
  ringingPhone: string | null;
  /** The server's switch is connected (backend T1). */
  canChangePhone: boolean;
  /** The active scheduled medicines, or null while they load. */
  courses: readonly ListedCourse[] | null;
  namesShown: boolean;
  /** The medicine the names-on preview uses; null shows the plain wording. */
  previewCourse: ListedCourse | null;
  confirmNames: boolean;
  toast: string | null;
  onBack: () => void;
  onOpenPhoneSettings: () => void;
  onPhoneToggle: (on: boolean) => void;
  /** Opens the "Allow reminders" step, while this phone has not been asked. */
  onAllow?: () => void;
  onMedicines: () => void;
  onTest: () => void;
  onHelp: () => void;
  /** T02-27: Android 14 or later, where "Alarms & reminders" starts off and can't be read: opens that page. */
  onCheckAlarms?: () => void;
  /** The names switch: turning on asks first (the container shows the confirm). */
  onNames: (on: boolean) => void;
  /** Phase 12: the family switch is on and the server answered: whether a family alert may name the person on the lock screen. */
  peopleNames?: { on: boolean; failed: boolean; onChange: (next: boolean) => void };
  onConfirmShow: () => void;
  onConfirmKeep: () => void;
  onHideToast: () => void;
}

/** The lock-screen mock: exactly what shows now, from the same wording the real notification uses. */
export function LockPreview({ namesShown, course }: { namesShown: boolean; course: ListedCourse | null }) {
  const { color: c } = useTheme();
  const group = [course ?? { nameAsWritten: t('pn.names.sampleName'), strength: null }] as ReminderCourse[];
  const text = doseText(group, namesShown);
  return (
    <GlassCard testID="pn-preview" style={styles.mock}>
      <View style={styles.mockHead}>
        <Text variant="overline" style={{ color: c.text.secondary }}>
          {t('pn.names.appName')}
        </Text>
        <Text variant="caption" style={{ color: c.text.tertiary }}>
          {t('pn.names.now')}
        </Text>
      </View>
      <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="pn-preview-title">
        {text.title}
      </Text>
      {text.body ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="pn-preview-body">
          {text.body}
        </Text>
      ) : null}
    </GlassCard>
  );
}

export function NotificationsView(p: NotificationsViewProps) {
  const { color: c } = useTheme();
  const stacked = useFontScale() >= STACK_AT_FONT_SCALE;
  const always = (
    <Text variant="caption" style={{ color: c.text.secondary }} testID="pn-account-always">
      {t('pn.account.always')}
    </Text>
  );
  const a = screenAState(p.status);
  const phoneOff = p.morePhones && !p.thisPhoneOn;
  return (
    <DetailLayout title={t('pn.title')} onBack={p.onBack} testID="pn">
      {a.problem === 'notifications_off' ? (
        <AmberCard testID="pn-problem" title={t('pn.problem.offTitle')} body={t('pn.problem.offBody')} actionLabel={t('pn.openPhoneSettings')} onAction={p.onOpenPhoneSettings} />
      ) : null}
      {p.status?.permission === 'not_asked' && p.onAllow ? (
        <AmberCard testID="pn-allow" title={t('pn.card.titleAllow')} body={t('pn.card.bodyAllow')} actionLabel={t('pn.card.turnOn')} onAction={p.onAllow} />
      ) : null}
      {a.problem === 'alarms_off' ? (
        <AmberCard testID="pn-problem" title={t('pn.problem.lateTitle')} body={t('pn.problem.lateBody')} actionLabel={t('pn.openPhoneSettings')} onAction={p.onOpenPhoneSettings} />
      ) : null}

      <View style={styles.group}>
        <SectionLabel>{t('pn.group.reminders')}</SectionLabel>
        <RowGroup testID="pn-reminders">
          {/* Always shown: this is where the person turns reminders off. */}
          {p.morePhones || p.canChangePhone ? (
            <SwitchRow
              testID="pn-phone-switch"
              icon="phone-portrait-outline"
              title={t('pn.phone.title')}
              detail={p.thisPhoneOn ? t('pn.phone.onDetail') : p.ringingPhone ? t('pn.phone.offDetail', { phone: p.ringingPhone }) : t('pn.phone.offOther')}
              value={p.thisPhoneOn}
              disabled={!p.canChangePhone}
              onValueChange={p.onPhoneToggle}
            />
          ) : null}
          <NavRow testID="pn-medicines" icon="notifications-outline" title={t('pn.medicines.title')} subtitle={medicinesSubtitle(p.courses)} onPress={p.onMedicines} />
          {a.showTest ? <ActionRow testID="pn-test" icon="notifications-outline" title={t('pn.test.row')} onPress={p.onTest} disabled={phoneOff} /> : null}
          {p.onCheckAlarms && p.status?.exactAlarm === 'unknown' ? (
            <NavRow testID="pn-alarms" icon="time-outline" title={t('pn.c.alarmsCheck')} subtitle={t('pn.alarms.unread')} onPress={p.onCheckAlarms} />
          ) : null}
          <NavRow testID="pn-help" icon="information-circle-outline" title={t('pn.help.row')} onPress={p.onHelp} />
        </RowGroup>
      </View>

      <View style={styles.group}>
        <SectionLabel>{t('pn.group.lock')}</SectionLabel>
        <RowGroup testID="pn-lock">
          <SwitchRow
            testID="pn-names-switch"
            icon="eye-outline"
            title={t('pn.names.title')}
            detail={t(p.namesShown ? 'pn.names.on' : 'pn.names.off')}
            value={p.namesShown}
            onValueChange={p.onNames}
            accessibilityLabel={t('pn.names.title')}
          />
          {p.peopleNames ? (
            <SwitchRow
              testID="pn-people-switch"
              icon="person-circle-outline"
              title={t('fam.lock.title')}
              detail={p.peopleNames.failed ? t('fam.lock.failed') : t(p.peopleNames.on ? 'fam.lock.on' : 'fam.lock.off')}
              detailTone={p.peopleNames.failed ? 'amber' : 'plain'}
              value={p.peopleNames.on}
              onValueChange={p.peopleNames.onChange}
              accessibilityLabel={t('fam.lock.title')}
            />
          ) : null}
        </RowGroup>
        <Text variant="overline" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
          {t('pn.names.preview')}
        </Text>
        <LockPreview namesShown={p.namesShown} course={p.previewCourse} />
        <Note testID="pn-preview-note">{t('pn.names.previewNote')}</Note>
      </View>

      <View style={styles.group}>
        <SectionLabel>{t('pn.group.account')}</SectionLabel>
        <RowGroup testID="pn-account">
          <View style={styles.account} accessible accessibilityLabel={`${t('pn.account.title')}, ${t('pn.account.detail')}, ${t('pn.account.always')}`}>
            <IconChip icon="shield-checkmark-outline" />
            <View style={styles.grow}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('pn.account.title')}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('pn.account.detail')}
              </Text>
              {stacked ? always : null}
            </View>
            {stacked ? null : always}
          </View>
        </RowGroup>
        <Note testID="pn-account-note">{t('pn.account.note')}</Note>
      </View>

      <View style={styles.foot}>
        <Note>{t('pn.foot.sound')}</Note>
        <Note>{t('pn.foot.marketing')}</Note>
      </View>

      <ConfirmSheet
        visible={p.confirmNames}
        testID="pn-names-confirm"
        title={t('pn.names.confirmTitle')}
        body={t('pn.names.confirmBody')}
        mainLabel={t('pn.names.confirmKeep')}
        onMain={p.onConfirmKeep}
        riskLabel={t('pn.names.confirmShow')}
        onRisk={p.onConfirmShow}
        riskIsMain
      />
      <Toast testID="pn-toast" message={p.toast ?? ''} visible={p.toast !== null} onHide={p.onHideToast} />
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  foot: { gap: space.xs },
  mock: { gap: 2, borderRadius: radius.card },
  mockHead: { flexDirection: 'row', justifyContent: 'space-between' },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  grow: { flex: 1, gap: 2 },
});
