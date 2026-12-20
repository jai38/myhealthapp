// PR-06 v1.3: the switcher is a small avatar button at the top left of every tab header, before the title, with a little
// ▾ badge. Tapping it opens the Switch profile sheet. Hidden until the family switch is on. Search and bell stay at the
// right. Your own avatar is blue, a managed adult's teal, a child's amber.
import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { authService } from '../../services/auth/auth-service';
import { Avatar } from './Avatar';
import { useCurrentProfile } from './CurrentProfileProvider';
import { ProfileSwitcher } from './ProfileSwitcher';

export function HeaderSwitcherView({ name, kind, onPress }: { name: string | null; kind: 'you' | 'adult' | 'child'; onPress: () => void }) {
  return (
    <Pressable testID="header-switcher" accessibilityRole="button" accessibilityLabel={t('fam.headerSwitchLabel', { name: name ?? t('fam.switchYouFallback') })} onPress={onPress} hitSlop={6} style={styles.btn}>
      <Avatar name={name} kind={kind} size={36} badge testID="header-switcher-avatar" />
    </Pressable>
  );
}

export function HeaderSwitcher() {
  const { familyEnabled, isManaged, current, managed } = useCurrentProfile();
  const [open, setOpen] = useState(false);
  if (familyEnabled !== true) return null;
  const child = isManaged && current ? managed.some((m) => m.profileId === current.profileId && m.kind === 'DEPENDENT') : false;
  const name = isManaged ? (current?.name ?? null) : (authService.getSession()?.fullName ?? current?.name ?? null);
  return (
    <>
      <HeaderSwitcherView name={name} kind={!isManaged ? 'you' : child ? 'child' : 'adult'} onPress={() => setOpen(true)} />
      <ProfileSwitcher visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({ link: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }, btn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs } });

/** PR-06: on the Profile tab, "Switch" sits under the name (the header there keeps its own icons). */
export function SwitchLink() {
  const { color } = useTheme();
  const { familyEnabled } = useCurrentProfile();
  const [open, setOpen] = useState(false);
  if (familyEnabled !== true) return null;
  return (
    <>
      <Pressable testID="profile-switch" accessibilityRole="button" accessibilityLabel={t('fam.switchLink')} onPress={() => setOpen(true)} hitSlop={8} style={styles.link}>
        <Text variant="bodyStrong" style={{ color: color.text.link }}>
          {t('fam.switchLink')} ▾
        </Text>
      </Pressable>
      <ProfileSwitcher visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
