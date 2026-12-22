// PR-05 Screen C, Reminders not arriving? (Phase 8 T3). Failing checks first, then guidance, then passing
// checks, then Send a Test Reminder. The phone maker's battery steps are plain text for now: no Help & support
// article route exists yet (logged in ui-needs).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Toast } from '../../design/components/Feedback/Toast';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { PillButton } from '../signin/SigninParts';
import { DetailLayout } from '../profile/ProfileParts';
import type { HelpAction, HelpItem } from './notificationsModel';

export interface ReminderHelpViewProps {
  items: readonly HelpItem[];
  /** Hidden while notifications are blocked (nothing could arrive). */
  showTest: boolean;
  toast: string | null;
  onBack: () => void;
  onAction: (action: HelpAction) => void;
  onTest: () => void;
  onHideToast: () => void;
}

const ACTION_LABEL: Record<HelpAction, 'pn.openPhoneSettings' | 'pn.c.turnOn' | 'pn.openPhoneSettings'> = {
  openSettings: 'pn.openPhoneSettings',
  alarms: 'pn.openPhoneSettings',
  turnOn: 'pn.c.turnOn',
  // Plain text for now (no article route): the guidance line carries the steps, so no button.
  battery: 'pn.openPhoneSettings',
};

function Item({ item, onAction }: { item: HelpItem; onAction: (a: HelpAction) => void }) {
  const { color: c } = useTheme();
  const passing = item.kind === 'check' && item.ok;
  const failing = item.kind === 'check' && !item.ok;
  const icon = passing ? 'checkmark-circle' : failing ? 'alert-circle-outline' : 'information-circle-outline';
  const tone = passing ? c.dose.taken.fg : failing ? c.dose.notConfirmed.fg : c.text.link;
  return (
    <View testID={`pn-c-${item.id}`} style={styles.item}>
      <View style={styles.itemHead}>
        <Icon name={icon} size="md" color={tone} />
        <View style={styles.grow}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`pn-c-${item.id}-title`}>
            {item.title}
          </Text>
          {item.body ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID={`pn-c-${item.id}-body`}>
              {item.body}
            </Text>
          ) : null}
        </View>
      </View>
      {item.action && item.action !== 'battery' ? <PillButton testID={`pn-c-${item.id}-action`} label={t(ACTION_LABEL[item.action])} onPress={() => onAction(item.action as HelpAction)} /> : null}
    </View>
  );
}

export function ReminderHelpView(p: ReminderHelpViewProps) {
  const { color: c } = useTheme();
  return (
    <DetailLayout title={t('pn.c.title')} onBack={p.onBack} testID="pn-c">
      <GlassCard padding={0} testID="pn-c-list">
        {p.items.map((item, i) => (
          <View key={item.id} style={i > 0 ? [styles.divided, { borderTopColor: c.bg.divider }] : undefined}>
            <Item item={item} onAction={p.onAction} />
          </View>
        ))}
      </GlassCard>
      {p.showTest ? <PrimaryButton testID="pn-c-test" label={t('pn.test.row')} icon="notifications-outline" onPress={p.onTest} /> : null}
      <Toast testID="pn-c-toast" message={p.toast ?? ''} visible={p.toast !== null} onHide={p.onHideToast} />
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  item: { gap: space.sm, padding: space.lg },
  itemHead: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  grow: { flex: 1, gap: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
});
