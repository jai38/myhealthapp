// The Profile tab's Large Title with the small "✚ Emergency" pill at its right (EM-01 board "profile"): red text on a
// light tint, not a big pill inside the card. It opens the emergency card, which is shown only inside the app lock gate.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ScreenHeader } from '../shell/ScreenHeader';

export function EmergencyPill({ onPress }: { onPress: () => void }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID="profile-emergency"
      accessibilityRole="button"
      accessibilityLabel={t('ecard.openLabel')}
      onPress={onPress}
      hitSlop={6}
      style={[styles.pill, { backgroundColor: c.dose.missed.bg }]}
    >
      <Icon name="medical" size="sm" color={c.dose.missed.fg} />
      <Text variant="bodyStrong" style={{ color: c.dose.missed.fg }}>
        {t('ecard.openButton')}
      </Text>
    </Pressable>
  );
}

export function ProfileHeader() {
  const router = useRouter();
  return <ScreenHeader switcher={false} title={t('nav.profile')} right={<EmergencyPill onPress={() => router.push('/emergency-card')} />} />;
}

const styles = StyleSheet.create({
  pill: { minHeight: 36, borderRadius: radius.full, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
