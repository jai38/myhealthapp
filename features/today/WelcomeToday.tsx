// S05 Welcome / first-time Today (docs/phases/v2-03-screens.md). A view: HomeScreen owns what
// the buttons do.
//
// Nothing here leads nowhere (D1). HomeScreen passes only the actions that are live: in Plan
// v2 Phase 4 that is Upload Record (`onUpload`, and Health Record in the Get Started sheet), so
// Quick Actions and Get Started show with just that action. Passing `onAddMedication` draws
// that Quick Action tile when medicines are live; Search and Notifications stay hidden. The profile card hides when the profile is complete, and opens only the missing items.
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard, GradientFill, ProgressRing, QuickActionTile } from '../../design/components/Glass';
import { heroEndColor } from '../../design/components/Glass/HeroCard';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { darkHeroEdge, layout, radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { useCrampedRow } from '../../design/useFontScale';
import { t } from '../../design/strings';
import type { ProfileCardModel } from '../healthProfile/healthProfileModel';
import { LinkButton } from '../signin/SigninParts';
import { HeroArt } from '../signin/S01Illustration';

export interface WelcomeTodayProps {
  firstName: string | null;
  /** The "Complete your health profile" card, or null when complete (or not loaded). */
  profileCard: ProfileCardModel | null;
  onOpenProfileCard: () => void;
  onGetStarted?: () => void;
  onUpload?: () => void;
  onAddMedication?: () => void;
  /** HM-01 Add Reading. */
  onAddReading?: () => void;
  /** The Records to Review row, drawn under the hero (S05 v1.1). */
  reviewRow?: React.ReactNode;
  uploadDisabled?: boolean;
}

export function WelcomeToday({
  firstName,
  profileCard,
  onOpenProfileCard,
  onGetStarted,
  onUpload,
  onAddMedication,
  onAddReading,
  reviewRow,
  uploadDisabled = false,
}: WelcomeTodayProps) {
  const { color: c } = useTheme();
  // At large text, one tile per row so each label keeps one line (as on the day view).
  // One per row at large text and at 320 dp, where "Add Medication" runs past a half tile (T09-06).
  const stacked = useCrampedRow();
  // T02-25: under 400 dp the icon goes above the words in a half-width tile, so "Medication" stays whole.
  const { width } = useWindowDimensions();
  const tileLayout = !stacked && width < 400 ? 'stack' : 'row';
  return (
    <View style={styles.page} testID="s05">
      <View style={styles.greeting} testID="s05-greeting">
        <Text variant="title1" accessibilityRole="header" style={{ color: c.text.primary }}>
          {firstName ? t('s05.welcome', { name: firstName }) : t('s05.welcomeNoName')}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('s05.subtitle')}
        </Text>
      </View>

      <WelcomeHero onGetStarted={onGetStarted} />

      {reviewRow}

      {onUpload || onAddMedication || onAddReading ? (
        <View style={styles.section} testID="s05-quick-actions">
          <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
            {t('today.quickActions')}
          </Text>
          {/* 2×2 as drawn: Appointment is not built, so its place stays empty. One tile per row at large text. */}
          <View style={[styles.tiles, stacked && styles.tilesStacked]}>
            {onUpload ? (
              <View style={stacked ? styles.tileFull : styles.tileHalf}>
                <QuickActionTile layout={tileLayout} testID="s05-upload" label={t('today.uploadRecord')} icon="cloud-upload-outline" onPress={onUpload} disabled={uploadDisabled} />
              </View>
            ) : null}
            {onAddMedication ? (
              <View style={stacked ? styles.tileFull : styles.tileHalf}>
                <QuickActionTile layout={tileLayout} testID="s05-add-medication" label={t('today.addMedication')} icon="add-circle-outline" tone="teal" onPress={onAddMedication} />
              </View>
            ) : null}
            {onAddReading ? (
              <View style={stacked ? styles.tileFull : styles.tileHalf}>
                <QuickActionTile layout={tileLayout} testID="s05-add-reading" label={t('hm.quickAdd')} icon="pulse-outline" tone="teal" onPress={onAddReading} />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {profileCard ? <ProfileCompletionCard model={profileCard} onPress={onOpenProfileCard} /> : null}
    </View>
  );
}

function WelcomeHero({ onGetStarted }: { onGetStarted?: () => void }) {
  const { name, color: c, shadow } = useTheme();
  return (
    <View testID="s05-hero" style={[styles.hero, shadow.hero, { borderColor: name === 'dark' ? darkHeroEdge : c.hero.border }]}>
      <GradientFill
        direction="diagonal"
        stops={[
          { offset: 0, color: c.hero.from },
          { offset: 0.55, color: c.hero.mid },
          { offset: 1, color: heroEndColor(c.hero.mid, c.hero.to) },
        ]}
      />
      <View style={styles.heroArt} pointerEvents="none">
        <HeroArt />
      </View>
      <Text variant="overline" style={{ color: c.text.inverse }}>
        {t('s05.overline')}
      </Text>
      <Text variant="title1" style={[{ color: c.text.inverse }, styles.heroText]}>
        {t('s05.heroTitle')}
      </Text>
      <Text variant="callout" style={[{ color: c.text.inverse }, styles.heroText]}>
        {t('s05.heroBody')}
      </Text>
      {onGetStarted ? (
        <Pressable
          testID="s05-get-started"
          accessibilityRole="button"
          accessibilityLabel={t('s05.getStarted')}
          onPress={onGetStarted}
          // White on the hero in both themes, as designed.
          style={({ pressed }) => [styles.pill, { backgroundColor: c.text.inverse }, pressed && styles.dim]}
        >
          <Text variant="bodyStrong" style={{ color: c.hero.from }}>
            {t('s05.getStarted')}
          </Text>
          <Icon name="arrow-forward" size="md" color={c.hero.from} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** "Complete your health profile": S05 below Quick Actions, S06 below today's medicines. */
export function ProfileCompletionCard({ model, onPress }: { model: ProfileCardModel; onPress: () => void }) {
  const { color: c } = useTheme();
  const left = model.left === 1 ? t('s05.profileLeftOne') : t('s05.profileLeft', { count: model.left });
  return (
    <Pressable
      testID="profile-card"
      accessibilityRole="button"
      accessibilityLabel={`${t('s05.profileTitle')}. ${t('s05.profileRingA11y', { done: model.done, total: model.total })}. ${left}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.dim}
    >
      <GlassCard style={styles.cardRow}>
        <View style={styles.ring}>
          <ProgressRing progress={model.done / model.total} size={56} stroke={6} color={c.brand.teal} trackColor={c.bg.divider} />
          <View style={styles.ringLabel} pointerEvents="none">
            <Text variant="chip" tabular style={{ color: c.text.primary }}>
              {t('s05.profileRing', { done: model.done, total: model.total })}
            </Text>
          </View>
        </View>
        <View style={styles.cardWords}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('s05.profileTitle')}
          </Text>
          <Text variant="caption" tabular style={{ color: c.text.secondary }} testID="profile-card-left">
            {left}
          </Text>
        </View>
        <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
      </GlassCard>
    </Pressable>
  );
}

export interface GetStartedSheetProps {
  visible: boolean;
  onClose: () => void;
  onRecord?: () => void;
  onMedication?: () => void;
  onReading?: () => void;
}

/** "What would you like to add first?": only the options that are live; Reading and Appointment are hidden (D1). */
export function GetStartedSheet({ visible, onClose, onRecord, onMedication, onReading }: GetStartedSheetProps) {
  const { color: c } = useTheme();
  const option = (testID: string, icon: IconName, tone: 'blue' | 'teal', title: string, detail: string, onPress: () => void) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.option, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }, pressed && styles.dim]}
    >
      <View style={[styles.optionIcon, { backgroundColor: tone === 'teal' ? c.bg.tintTeal : c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={tone === 'teal' ? c.text.teal : c.action.blue} />
      </View>
      <View style={styles.cardWords}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {detail}
        </Text>
      </View>
      <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
    </Pressable>
  );
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('s05.sheetTitle')} testID="s05-sheet">
      <View style={styles.sheet}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('s05.sheetBody')}
        </Text>
        {onRecord ? option('s05-sheet-record', 'document-text-outline', 'blue', t('s05.optRecord'), t('s05.optRecordBody'), onRecord) : null}
        {onMedication ? option('s05-sheet-medication', 'add-circle-outline', 'teal', t('s05.optMedication'), t('s05.optMedicationBody'), onMedication) : null}
        {onReading ? option('s05-sheet-reading', 'pulse-outline', 'teal', t('s05.optReading'), t('s05.optReadingBody'), onReading) : null}
        <LinkButton testID="s05-sheet-later" label={t('s05.later')} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  greeting: { gap: space.xxs },
  heroArt: { position: 'absolute', right: space.md, top: space.lg },
  heroText: { maxWidth: '72%' },
  hero: {
    borderRadius: radius.hero,
    borderWidth: 1,
    padding: layout.heroPadding,
    overflow: 'hidden',
    gap: space.sm,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touchMin,
    paddingHorizontal: space.xl,
    borderRadius: radius.full,
    marginTop: space.sm,
  },
  section: { gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tileHalf: { width: '48%', flexGrow: 1, flexBasis: '45%', maxWidth: '50%' },
  tileFull: { width: '100%' },
  tilesStacked: { flexDirection: 'column' },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ring: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  ringLabel: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  cardWords: { flex: 1, gap: 2 },
  sheet: { gap: space.md, paddingVertical: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.input,
    borderWidth: 1,
    minHeight: size.touchMin,
  },
  optionIcon: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.7 },
});
