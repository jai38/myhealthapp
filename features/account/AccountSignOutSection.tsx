// PR-01 §2: Sign Out is a text-weight button in the normal action colour (red is kept for
// destructive actions only). It asks first, and says what signing out does and doesn't do.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';

export interface SignOutSectionProps {
  isConfirmingSignOut: boolean;
  isSigningOut: boolean;
  onRequestSignOut: () => void;
  onCancelSignOut: () => void;
  onConfirmSignOut: () => void;
  /** PR-01 §2: "Want to pause your account on all phones? Deactivate instead". Phone sessions only. */
  onDeactivateInstead?: () => void;
  /** N01: dose updates made offline that have not been sent. Signing out deletes them, so the sheet says so. */
  unsentCount?: number;
}

export function SignOutSection({
  isConfirmingSignOut,
  isSigningOut,
  onRequestSignOut,
  onCancelSignOut,
  onConfirmSignOut,
  onDeactivateInstead,
  unsentCount = 0,
}: SignOutSectionProps) {
  const { color: c } = useTheme();
  if (!isConfirmingSignOut) {
    // PR-01 §2: a plain text button in the action blue, not red and not a filled pill.
    return (
      <Pressable testID="profile-sign-out" accessibilityRole="button" accessibilityLabel={t('profile.signOut')} onPress={onRequestSignOut} hitSlop={8} style={styles.link}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('profile.signOut')}
        </Text>
      </Pressable>
    );
  }
  return (
    <GlassCard testID="profile-sign-out-confirm" style={styles.confirm}>
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {t('profile.confirmSignOutTitle')}
      </Text>
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {t('profile.confirmSignOutBody')}
      </Text>
      {unsentCount > 0 ? (
        <Text variant="callout" style={{ color: c.text.error }} testID="profile-sign-out-unsent">
          {unsentCount === 1 ? t('edge.signOutUnsentOne') : t('edge.signOutUnsentMany', { count: unsentCount })}
        </Text>
      ) : null}
      {onDeactivateInstead ? (
        <View style={styles.instead} testID="profile-sign-out-instead">
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('profile.signOutDeactivateLead')}
          </Text>
          <Pressable testID="profile-sign-out-deactivate" accessibilityRole="button" accessibilityLabel={t('profile.signOutDeactivateLink')} onPress={onDeactivateInstead} disabled={isSigningOut} hitSlop={8}>
            <Text variant="caption" style={{ color: c.text.link }}>
              {t('profile.signOutDeactivateLink')}
            </Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.buttons}>
        <View style={styles.cell}>
          <Button label={t('common.cancel')} variant="secondary" onPress={onCancelSignOut} disabled={isSigningOut} fullWidth testID="profile-sign-out-cancel" />
        </View>
        <View style={styles.cell}>
          <Button label={t('profile.signOutConfirm')} onPress={onConfirmSignOut} loading={isSigningOut} fullWidth testID="profile-sign-out-confirm-button" />
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg },
  confirm: { gap: space.sm },
  instead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1 },
});
