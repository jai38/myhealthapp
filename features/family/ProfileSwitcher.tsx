// The profile switcher: yourself plus the profiles you manage, in a sheet. Opening it reads the managed list again, so
// a removed or paused profile never shows as open. Choosing one switches the whole app (A1's controller does the work).
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ManagedProfile } from '../../services/family/family-types';
import { authService } from '../../services/auth/auth-service';
import { useCurrentProfile } from './CurrentProfileProvider';
import { canOpenProfile, profileSubtitle } from './familyModel';
import { IconChip } from '../profile/ProfileParts';

export interface ProfileSwitcherViewProps {
  visible: boolean;
  selfName: string | null;
  /** The profile in use: null means the person's own. */
  currentProfileId: string | null;
  managed: ManagedProfile[];
  onPickSelf: () => void;
  onPick: (profileId: string) => void;
  onClose: () => void;
}

export function ProfileSwitcherView(p: ProfileSwitcherViewProps) {
  const { color: c } = useTheme();
  const rows = p.managed.filter((m) => m.status === 'ACTIVE');
  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('fam.switchTitle')} testID="profile-switcher">
      <View style={styles.stack}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('fam.switchSub')}
        </Text>
        <Choice testID="switcher-self" title={p.selfName ? t('fam.switchYou', { name: p.selfName }) : t('fam.switchYouFallback')} selected={p.currentProfileId === null} onPress={p.onPickSelf} />
        {rows.map((m) => (
          <Choice
            key={m.profileId}
            testID={`switcher-${m.profileId}`}
            title={m.name}
            subtitle={profileSubtitle(m)}
            selected={p.currentProfileId === m.profileId}
            disabled={!canOpenProfile(m)}
            onPress={() => p.onPick(m.profileId)}
          />
        ))}
        {rows.length === 0 ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="switcher-empty">
            {t('fam.switchEmpty')}
          </Text>
        ) : null}
      </View>
    </BottomSheet>
  );
}

function Choice({ title, subtitle, selected, disabled = false, onPress, testID }: { title: string; subtitle?: string; selected: boolean; disabled?: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? c.action.blue : c.bg.divider, opacity: disabled ? 0.55 : 1 }]}
    >
      <IconChip icon="person-outline" tone={selected ? 'blue' : 'teal'} />
      <View style={styles.choiceText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="checkmark-circle" size="md" color={c.action.blue} /> : null}
    </Pressable>
  );
}

/** The container: reads the managed list again each time the sheet opens, and switches through the controller. */
export function ProfileSwitcher({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { managed, current, isManaged, refreshManaged, switchTo, switchToSelf } = useCurrentProfile();
  useEffect(() => {
    if (visible) void refreshManaged();
  }, [visible, refreshManaged]);
  const selfName = isManaged ? (authService.getSession()?.fullName ?? null) : (current?.name ?? authService.getSession()?.fullName ?? null);
  return (
    <ProfileSwitcherView
      visible={visible}
      selfName={selfName}
      currentProfileId={isManaged ? (current?.profileId ?? null) : null}
      managed={managed}
      onPickSelf={() => {
        switchToSelf();
        onClose();
      }}
      onPick={(id) => {
        void switchTo(id).then(() => onClose());
      }}
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm, paddingBottom: space.md },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderRadius: radius.card, padding: space.md, minHeight: 56 },
  choiceText: { flex: 1, minWidth: 0, gap: 2 },
});
