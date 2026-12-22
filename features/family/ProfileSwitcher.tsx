// PR-06 "Switch profile" sheet: you (blue), adults you manage (teal), children (amber), the current one ticked, then
// Your Emergency card and Family & profiles. (Before: yourself plus the profiles you manage, in a sheet.) Opening it reads the managed list again, so
// a removed or paused profile never shows as open. Choosing one switches the whole app (A1's controller does the work).
import { LockAware } from '../../design/components/Containers/LockAware';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Modal } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ManagedProfile } from '../../services/family/family-types';
import { authService } from '../../services/auth/auth-service';
import { getActingProfile } from '../../services/profile/acting-profile';
import { useCurrentProfile } from './CurrentProfileProvider';
import { canOpenProfile, isChildProfile, profileLabel, profileSubtitle } from './familyModel';
import { Avatar, type AvatarKind } from './Avatar';
import { useFamilyNav } from './familyNav';
import { UnavailableView } from './ViewingBar';
import { useRouter } from 'expo-router';

export interface ProfileSwitcherViewProps {
  visible: boolean;
  selfName: string | null;
  /** The profile in use: null means the person's own. */
  currentProfileId: string | null;
  managed: ManagedProfile[];
  onPickSelf: () => void;
  onPick: (profileId: string) => void;
  onClose: () => void;
  onEmergency?: () => void;
  onFamily?: () => void;
  /** An error line for a switch that failed ("Couldn’t switch to Mom’s profile"). */
  failed?: { name: string; onRetry: () => void } | null;
}

export function ProfileSwitcherView(p: ProfileSwitcherViewProps) {
  const { color: c } = useTheme();
  const rows = p.managed.filter((m) => m.status === 'ACTIVE');
  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('fam.switchTitle')} testID="profile-switcher">
      <View style={styles.stack}>
        {p.failed ? (
          <View testID="switcher-error" style={[styles.error, { backgroundColor: c.dose.notConfirmed.bg }]}>
            <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }}>
              {t('fam.switchFailedTitle', { name: p.failed.name })}
            </Text>
            <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }}>
              {t('fam.loadFailedBody')}
            </Text>
            <Pressable testID="switcher-retry" accessibilityRole="button" onPress={p.failed.onRetry} style={styles.retry}>
              <Text variant="bodyStrong" style={{ color: c.text.link }}>
                {t('fam.retry')}
              </Text>
            </Pressable>
          </View>
        ) : null}
        <Choice testID="switcher-self" kind="you" name={p.selfName} title={p.selfName ? t('fam.switchYou', { name: p.selfName }) : t('fam.switchYouFallback')} subtitle={t('fam.switchYourProfile')} selected={p.currentProfileId === null} onPress={p.onPickSelf} />
        {rows.map((m) => (
          <Choice
            key={m.grantId ?? m.profileId}
            testID={`switcher-${m.profileId}`}
            kind={isChildProfile(m) ? 'child' : 'adult'}
            name={profileLabel(m)}
            title={profileLabel(m)}
            subtitle={isChildProfile(m) ? t('fam.manage.childSub') : accessLabel(m)}
            selected={p.currentProfileId === m.profileId}
            onPress={() => p.onPick(m.profileId)}
          />
        ))}
        {rows.length === 0 ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="switcher-empty">
            {t('fam.switchEmpty')}
          </Text>
        ) : null}
        {p.onEmergency ? <LinkRow testID="switcher-emergency" icon="medical" tone="red" label={t('fam.switchEmergency')} onPress={p.onEmergency} /> : null}
        {p.onFamily ? <LinkRow testID="switcher-family" icon="person-circle-outline" tone="blue" label={t('fam.manage.title')} onPress={p.onFamily} /> : null}
      </View>
    </BottomSheet>
  );
}

const accessLabel = (m: ManagedProfile): string => (canOpenProfile(m) ? t(`fam.access.${m.accessLevel}`) : t('fam.ownerPausedRow'));

function LinkRow({ label, icon, tone, onPress, testID }: { label: string; icon: React.ComponentProps<typeof Icon>['name']; tone: 'red' | 'blue'; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.choice, { borderColor: c.bg.divider }]}>
      <Icon name={icon} size="md" color={tone === 'red' ? c.dose.missed.fg : c.action.blue} />
      <Text variant="bodyStrong" style={{ color: c.text.primary, flex: 1 }}>
        {label}
      </Text>
      <Icon name="chevron-forward" size="sm" color={c.text.secondary} />
    </Pressable>
  );
}

function Choice({ title, subtitle, name, kind, selected, onPress, testID }: { title: string; subtitle?: string; name: string | null; kind: AvatarKind; selected: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? c.action.blue : c.bg.divider }]}
    >
      <Avatar name={name} kind={kind} size={40} />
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
  const nav = useFamilyNav();
  const router = useRouter();
  const [failed, setFailed] = useState<{ id: string; name: string } | null>(null);
  const [paused, setPaused] = useState<string | null>(null);
  useEffect(() => {
    if (visible) void refreshManaged();
    else setFailed(null);
  }, [visible, refreshManaged]);
  const selfName = isManaged ? (authService.getSession()?.fullName ?? null) : (current?.name ?? authService.getSession()?.fullName ?? null);
  const pick = (id: string) => {
    const m = managed.find((x) => x.profileId === id);
    if (m && !canOpenProfile(m)) {
      onClose();
      setPaused(profileLabel(m));
      return;
    }
    setFailed(null);
    // The controller stays on the current profile when the switch does not work: say so and offer Try Again.
    void switchTo(id)
      .then(() => {
        if (getActingProfile()?.profileId === id) onClose();
        else setFailed({ id, name: m ? profileLabel(m) : t('fam.switchYouFallback') });
      })
      .catch(() => setFailed({ id, name: m ? profileLabel(m) : t('fam.switchYouFallback') }));
  };
  return (
    <>
      <ProfileSwitcherView
        visible={visible}
        selfName={selfName}
        currentProfileId={isManaged ? (current?.profileId ?? null) : null}
        managed={managed}
        onPickSelf={() => {
          switchToSelf();
          onClose();
        }}
        onPick={pick}
        onClose={onClose}
        onEmergency={() => {
          // Your own card is always one tap away, even from someone else's profile (PR-06 §11).
          switchToSelf();
          onClose();
          router.push('/emergency-card');
        }}
        onFamily={() => {
          onClose();
          nav.toManage();
        }}
        failed={failed ? { name: failed.name, onRetry: () => pick(failed.id) } : null}
      />
      <Modal visible={paused !== null} animationType="fade" onRequestClose={() => setPaused(null)}>
<LockAware>
        {paused !== null ? <UnavailableView name={paused} onDismiss={() => setPaused(null)} /> : null}
      </LockAware>
</Modal>
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm, paddingBottom: space.md },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderRadius: radius.card, padding: space.md, minHeight: 56 },
  choiceText: { flex: 1, minWidth: 0, gap: 2 },
  error: { borderRadius: radius.card, padding: space.md, gap: space.xs },
  retry: { minHeight: 36, justifyContent: 'center' },
});
