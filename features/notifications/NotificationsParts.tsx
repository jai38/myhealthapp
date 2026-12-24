// Shared parts for the PR-05 screens (Phase 8 T3). Views only: no data, no clock. Each reads useTheme(), so every
// screen draws light or dark. Plain words; no colour is ever chosen from a health value.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TouchSwitch } from '../../design/components/Inputs/TouchSwitch';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { IconChip } from '../profile/ProfileParts';
import { PillButton } from '../signin/SigninParts';
import type { Tone } from './notificationsModel';

/** An amber card with a title, a sentence and one button (the delivery problem, and the Today card). */
export function AmberCard({
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  testID,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  testID: string;
}) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="alert" style={[styles.amber, { backgroundColor: c.dose.notConfirmed.bg }]}>
      <View style={styles.amberHead}>
        <Icon name="warning-outline" size="md" color={c.dose.notConfirmed.fg} />
        <View style={styles.flex}>
          <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }} testID={`${testID}-title`}>
            {title}
          </Text>
          <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID={`${testID}-body`}>
            {body}
          </Text>
        </View>
      </View>
      <View style={styles.amberActions}>
        <PillButton testID={`${testID}-action`} label={actionLabel} onPress={onAction} />
        {secondaryLabel && onSecondary ? (
          <Pressable testID={`${testID}-secondary`} accessibilityRole="button" accessibilityLabel={secondaryLabel} onPress={onSecondary} style={styles.quiet}>
            <Text variant="bodyStrong" style={{ color: c.text.secondary }}>
              {secondaryLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** A row with a title, a sentence under it and a switch. The switch is the control; the words are its label. */
export function SwitchRow({
  icon,
  title,
  detail,
  detailTone = 'plain',
  value,
  onValueChange,
  disabled = false,
  testID,
  accessibilityLabel,
}: {
  icon?: IconName;
  title: string;
  detail?: string;
  detailTone?: Tone;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  testID: string;
  accessibilityLabel?: string;
}) {
  const { color: c } = useTheme();
  return (
    // The words stay at full strength when the switch is locked: they say why (T11-08). The switch itself looks off-limits.
    <View style={styles.row}>
      {icon ? <IconChip icon={icon} /> : null}
      <View style={styles.flex}>
        <Text variant="bodyStrong" style={{ color: disabled ? c.text.secondary : c.text.primary }}>
          {title}
        </Text>
        {detail ? (
          <Text variant="caption" style={{ color: detailTone === 'amber' ? c.dose.notConfirmed.fg : c.text.secondary }} testID={`${testID}-detail`}>
            {detail}
          </Text>
        ) : null}
      </View>
      <TouchSwitch
        testID={testID}
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ checked: value, disabled }}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ true: c.action.blue, false: c.bg.divider }}
      />
    </View>
  );
}

/** A row that does something when pressed (not a place to go): blue words and an icon. */
export function ActionRow({
  title,
  icon,
  onPress,
  disabled = false,
  testID,
}: {
  title: string;
  icon: IconName;
  onPress: () => void;
  disabled?: boolean;
  testID: string;
}) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, disabled && styles.dim]}
    >
      <Icon name={icon} size="md" color={c.action.blue} />
      <Text variant="bodyStrong" style={[styles.flex, { color: c.text.link }]}>
        {title}
      </Text>
    </Pressable>
  );
}

/** A small caption under a card. */
export function Note({ children, testID }: { children: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID={testID}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  dim: { opacity: 0.55 },
  amber: { borderRadius: radius.card, padding: space.lg, gap: space.md },
  amberHead: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  amberActions: { gap: space.xs },
  quiet: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
