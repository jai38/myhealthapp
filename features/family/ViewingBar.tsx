// "Viewing: Mom Test" with Switch Back, and a View only badge when that is the access (brief step 5, lead adjustment 7).
// It sits above every tab and every pushed screen while the person acts for someone else, so it is never unclear whose
// record is on screen. It also carries the "access removed" notice that replaces the old Alert.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ProfileNotice } from '../../services/profile/current-profile';
import { useCurrentProfile } from './CurrentProfileProvider';

export interface ViewingBarViewProps {
  name: string | null;
  viewOnly: boolean;
  onSwitchBack: () => void;
  /** The top safe-area inset: only the first banner on screen pads for it. */
  topInset: number;
}

export function ViewingBarView({ name, viewOnly, onSwitchBack, topInset }: ViewingBarViewProps) {
  const { color: c } = useTheme();
  const who = name ?? t('fam.switchYouFallback');
  return (
    <View testID="viewing-bar" style={[styles.bar, { paddingTop: topInset + space.xs, backgroundColor: c.bg.tintTeal }]} accessibilityLiveRegion="polite">
      <Icon name="person-circle-outline" size="sm" color={c.text.teal} />
      <View style={styles.words}>
        <Text variant="bodyStrong" numberOfLines={1} style={{ color: c.text.primary }} testID="viewing-bar-name">
          {t('fam.viewing', { name: who })}
        </Text>
      </View>
      {viewOnly ? (
        <View testID="viewing-bar-badge" style={[styles.badge, { backgroundColor: c.bg.surface }]}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.viewingBadge')}
          </Text>
        </View>
      ) : null}
      <Pressable testID="viewing-bar-back" accessibilityRole="button" accessibilityLabel={t('fam.switchBackLabel')} onPress={onSwitchBack} style={[styles.back, { backgroundColor: c.bg.surface }]}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('fam.switchBack')}
        </Text>
      </Pressable>
    </View>
  );
}

export function NoticeBannerView({ notice, onDismiss, topInset }: { notice: ProfileNotice; onDismiss: () => void; topInset: number }) {
  const { color: c } = useTheme();
  const text = notice.name ? t('fam.noticeRemoved', { name: notice.name }) : t('fam.noticeRemovedNoName');
  return (
    <View testID="family-notice" accessibilityRole="alert" style={[styles.bar, { paddingTop: topInset + space.xs, backgroundColor: c.dose.notConfirmed.bg }]}>
      <Icon name="information-circle-outline" size="md" color={c.dose.notConfirmed.fg} />
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: c.dose.notConfirmed.fg }}>
          {t('fam.noticeRemovedTitle')}
        </Text>
        <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID="family-notice-text">
          {text}
        </Text>
      </View>
      <Pressable testID="family-notice-ok" accessibilityRole="button" accessibilityLabel={t('fam.noticeDismiss')} onPress={onDismiss} style={[styles.back, { backgroundColor: c.bg.surface }]}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('fam.noticeDismiss')}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * Wraps the signed-in navigator: the Viewing bar (and the removed-access notice) above it. While a banner is showing it
 * pays for the status bar's inset, and the screens under it are told the top inset is zero, so nothing is padded twice.
 */
export function FamilyChrome({ children }: { children: React.ReactNode }) {
  const { isManaged, current, notice, switchToSelf, consumeNotice } = useCurrentProfile();
  const insets = useSafeAreaInsets();
  const showBar = isManaged && current !== null;
  const showNotice = notice !== null;
  const banner = showBar || showNotice;
  return (
    <View style={styles.fill}>
      {showBar && current ? <ViewingBarView name={current.name} viewOnly={current.accessLevel === 'VIEW'} onSwitchBack={switchToSelf} topInset={insets.top} /> : null}
      {showNotice && notice ? <NoticeBannerView notice={notice} onDismiss={() => void consumeNotice()} topInset={showBar ? 0 : insets.top} /> : null}
      {banner ? (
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
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xs, minHeight: 44 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  badge: { borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 2 },
  back: { minHeight: 36, borderRadius: radius.full, paddingHorizontal: space.md, justifyContent: 'center' },
});
