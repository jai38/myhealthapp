// Shared parts for Privacy & Security, change number and recover (T7). Built from the sign-in
// parts and the design tokens only.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { LinkButton } from '../signin/SigninParts';
import type { Tone } from './securityModel';
import { useHeaderTopInset } from '../shell/ScreenHeader';

/** Back and the screen's title (PR-04 header). */
export function PageHeader({ title, onBack, testID }: { title: string; onBack?: () => void; testID?: string }) {
  const { color: c } = useTheme();
  const top = useHeaderTopInset();
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      {onBack ? (
        <Pressable
          testID={testID ? `${testID}-back` : undefined}
          accessibilityRole="button"
          accessibilityLabel={t('s02.back')}
          onPress={onBack}
          style={[styles.back, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]}
        >
          <Icon name="chevron-back" size="md" color={c.text.primary} />
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}
      <Text variant="title2" accessibilityRole="header" style={[styles.headerTitle, { color: c.text.primary }]}>
        {title}
      </Text>
      <View style={styles.back} />
    </View>
  );
}

/** One row of a settings card: icon, title, a subtitle (amber when the account is less safe), chevron. */
export function SettingRow({
  icon,
  title,
  subtitle,
  tone = 'plain',
  onPress,
  testID,
  trailing,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  tone?: Tone;
  onPress?: () => void;
  testID?: string;
  trailing?: React.ReactNode;
}) {
  const { color: c } = useTheme();
  const body = (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={c.action.blue} />
      </View>
      <View style={styles.rowWords}>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" style={{ color: tone === 'amber' ? c.dose.notConfirmed.fg : c.text.secondary }} testID={testID ? `${testID}-subtitle` : undefined}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {onPress ? <Icon name="chevron-forward" size="md" color={c.text.tertiary} /> : null}
    </View>
  );
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}>
        {body}
      </View>
    );
  }
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} onPress={onPress}>
      {body}
    </Pressable>
  );
}

export function Card({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <GlassCard style={styles.card}>
      <View testID={testID} style={styles.cardInner}>
        {children}
      </View>
    </GlassCard>
  );
}

/** A confirm sheet (PR-04): the safe choice is the main button, the risky one is red text. */
export function ConfirmSheet({
  visible,
  title,
  body,
  mainLabel,
  onMain,
  riskLabel,
  onRisk,
  testID,
  riskIsMain = false,
}: {
  visible: boolean;
  title: string;
  body: string;
  mainLabel: string;
  onMain: () => void;
  riskLabel: string;
  onRisk: () => void;
  testID: string;
  /** "Make New Code" / "Sign Out": the action is the blue button and Cancel is the quiet link. */
  riskIsMain?: boolean;
}) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onMain} title={title} testID={testID}>
      <View style={styles.sheet}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {body}
        </Text>
        {riskIsMain ? (
          <>
            <PrimaryButton testID={`${testID}-risk`} label={riskLabel} onPress={onRisk} />
            <LinkButton testID={`${testID}-main`} label={mainLabel} onPress={onMain} tone="secondary" />
          </>
        ) : (
          <>
            <PrimaryButton testID={`${testID}-main`} label={mainLabel} onPress={onMain} />
            <LinkButton testID={`${testID}-risk`} label={riskLabel} onPress={onRisk} tone="danger" />
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, gap: space.sm },
  back: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  headerTitle: { flex: 1, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  rowIcon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  rowWords: { flex: 1, gap: 2 },
  card: { gap: space.xs },
  cardInner: { gap: space.xs },
  sheet: { gap: space.md, paddingBottom: space.lg },
});
