// PR-06 v1.3 Viewing bar: a violet bar (#5B3FD6 in both themes, white words) directly under the status bar, which turns
// violet too. Avatar, "Viewing: Mom", an access chip (always words: Full access or View only) and a white Switch Back
// pill. It sits above every tab and every pushed screen while the person acts for someone else. The "access removed"
// notice is a full screen (PR-06 state "removed").
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space, viewingBar } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { Dialog } from '../../design/components/Containers/Dialog';
import { anyUnsaved } from '../../services/profile/unsaved-changes';
import type { ProfileNotice } from '../../services/profile/current-profile';
import { Avatar } from './Avatar';
import { useCurrentProfile } from './CurrentProfileProvider';
import { firstName } from './familyModel';
import { PrimaryButton } from '../../design/components/Glass';

export interface ViewingBarViewProps {
  name: string | null;
  viewOnly: boolean;
  /** True for a child's profile (the avatar is amber). */
  child?: boolean;
  onSwitchBack: () => void;
  /** The top safe-area inset: only the first banner on screen pads for it. */
  topInset: number;
}

export function ViewingBarView({ name, viewOnly, child = false, onSwitchBack, topInset }: ViewingBarViewProps) {
  const who = name ?? t('fam.switchYouFallback');
  // The bar says the short name ("Mom") so the chip and Switch Back always fit; the screen reader gets the whole name.
  const short = who.split(' ')[0] ?? who;
  return (
    <View testID="viewing-bar" accessibilityLiveRegion="polite" accessibilityLabel={t('fam.viewingAnnounce', { name: who })} style={[styles.bar, { paddingTop: topInset + space.xs, backgroundColor: viewingBar.bg }]}>
      <StatusBar style="light" />
      <Avatar name={who} kind={child ? 'child' : 'adult'} size={28} />
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: viewingBar.text, fontSize: 15, lineHeight: 20 }} testID="viewing-bar-name">
          {t('fam.viewing', { name: short })}
        </Text>
      </View>
      <View testID="viewing-bar-badge" style={[styles.badge, { backgroundColor: viewingBar.chipBg }]}>
        <Text variant="caption" style={{ color: viewingBar.text }}>
          {viewOnly ? t('fam.access.VIEW') : t('fam.access.FULL')}
        </Text>
      </View>
      <Pressable testID="viewing-bar-back" accessibilityRole="button" accessibilityLabel={t('fam.switchBackLabel')} onPress={onSwitchBack} hitSlop={{ top: 8, bottom: 8 }} style={[styles.back, { backgroundColor: viewingBar.pillBg }]}>
        <Text variant="chip" numberOfLines={1} style={{ color: viewingBar.pillText, fontSize: 13, lineHeight: 18 }}>
          {t('fam.switchBack')}
        </Text>
      </Pressable>
    </View>
  );
}

/** PR-06 state "removed": a full screen, not a banner. The details and reminders for that profile are already off this phone. */
export function NoticeBannerView({ notice, onDismiss }: { notice: ProfileNotice; onDismiss: () => void; topInset?: number }) {
  const { color: c } = useTheme();
  const name = notice.name ?? t('fam.switchYouFallback');
  return (
    <View testID="family-notice" accessibilityRole="alert" style={[styles.full, { backgroundColor: c.bg.screen }]}>
      <Avatar name={name} kind="adult" size={72} />
      <Text variant="title2" align="center" style={{ color: c.text.primary }} testID="family-notice-title">
        {t('fam.noticeRemovedTitle', { name })}
      </Text>
      <Text variant="body" align="center" style={{ color: c.text.secondary }} testID="family-notice-text">
        {notice.name ? t('fam.noticeRemoved', { name }) : t('fam.noticeRemovedNoName')}
      </Text>
      {notice.unsavedLost ? (
        <Text variant="body" align="center" style={{ color: c.text.secondary }} testID="family-notice-unsaved">
          {t('fam.noticeUnsaved')}
        </Text>
      ) : null}
      <PrimaryButton testID="family-notice-ok" label={t('fam.noticeDismiss')} onPress={onDismiss} />
    </View>
  );
}

/** The dependent turned 18 while the guardian was viewing them: they are already back on their own profile. */
export function TurnedEighteenNotice({ notice, onDismiss, topInset }: { notice: ProfileNotice; onDismiss: () => void; topInset: number }) {
  const { color: c } = useTheme();
  const name = firstName(notice.name);
  return (
    <View testID="family-turned18" accessibilityRole="alert" style={[styles.line, { paddingTop: topInset + space.xs, backgroundColor: c.bg.tintBlue }]}>
      <View style={styles.words}>
        <Text variant="body" style={{ color: c.text.primary }} testID="family-turned18-text">
          {t('fam.turned18.notice', { name })}
        </Text>
        {notice.unsavedLost ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.noticeUnsaved')}
          </Text>
        ) : null}
      </View>
      <Pressable testID="family-turned18-ok" accessibilityRole="button" onPress={onDismiss} style={styles.lineOk}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('fam.noticeDismiss')}
        </Text>
      </Pressable>
    </View>
  );
}

/** PR-06 state "paused": the owner's account is paused or closing. */
export function UnavailableView({ name, onDismiss }: { name: string; onDismiss: () => void }) {
  const { color: c } = useTheme();
  return (
    <View testID="family-paused" accessibilityRole="alert" style={[styles.full, { backgroundColor: c.bg.screen }]}>
      <Avatar name={name} kind="adult" size={72} />
      <Text variant="title2" align="center" style={{ color: c.text.primary }}>
        {t('fam.ownerPausedTitle', { name })}
      </Text>
      <Text variant="body" align="center" style={{ color: c.text.secondary }}>
        {t('fam.ownerPausedBody', { name })}
      </Text>
      <PrimaryButton testID="family-paused-ok" label={t('fam.noticeDismiss')} onPress={onDismiss} />
    </View>
  );
}

/**
 * Wraps the signed-in navigator: the Viewing bar above it, and the removed-access full screen in place of it. While
 * the bar is showing it pays for the status bar's inset, and the screens under it are told the top inset is zero, so
 * nothing is padded twice.
 */
export function FamilyChrome({ children }: { children: React.ReactNode }) {
  const { isManaged, current, managed, notice, switchToSelf, consumeNotice } = useCurrentProfile();
  const insets = useSafeAreaInsets();
  // T3-21: switching rebuilds every screen, so ask first when a form holds something not saved.
  const [askSwitch, setAskSwitch] = useState(false);
  const onSwitchBack = () => (anyUnsaved() ? setAskSwitch(true) : switchToSelf());
  const removed = notice?.kind === 'access_removed' ? notice : null;
  const turned18 = notice?.kind === 'turned_18' ? notice : null;
  const showBar = isManaged && current !== null && notice === null;
  if (removed !== null) {
    return (
      <View style={styles.fill}>
        <NoticeBannerView notice={removed} onDismiss={() => void consumeNotice()} />
      </View>
    );
  }
  const isChild = current ? managed.some((m) => m.profileId === current.profileId && m.kind === 'DEPENDENT') : false;
  return (
    <View style={styles.fill}>
      {turned18 ? <TurnedEighteenNotice notice={turned18} onDismiss={() => void consumeNotice()} topInset={insets.top} /> : null}
      {showBar && current ? <ViewingBarView name={current.name} viewOnly={current.accessLevel === 'VIEW'} child={isChild} onSwitchBack={onSwitchBack} topInset={insets.top} /> : null}
      <Dialog
        visible={askSwitch && showBar}
        title={t('fam.switchUnsaved.title')}
        body={t('fam.switchUnsaved.body')}
        primaryLabel={t('fam.switchUnsaved.go')}
        onPrimary={() => {
          setAskSwitch(false);
          switchToSelf();
        }}
        secondaryLabel={t('fam.switchUnsaved.stay')}
        onSecondary={() => setAskSwitch(false)}
        onClose={() => setAskSwitch(false)}
        destructive
        testID="viewing-unsaved"
      />
      {showBar || turned18 ? (
        <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
          <View style={styles.fill}>{children}</View>
        </SafeAreaInsetsContext.Provider>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xs, minHeight: 48 },
  // The name keeps at least this much; the chip and Switch Back move to a second line when they would squeeze it.
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 120, gap: 2 },
  badge: { flexShrink: 0, borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 2 },
  back: { minHeight: 32, borderRadius: radius.full, paddingHorizontal: space.sm + 2, flexShrink: 0, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xs },
  lineOk: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  full: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
});
