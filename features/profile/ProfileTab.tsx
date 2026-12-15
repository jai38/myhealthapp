// PR-01 · the Profile tab: who you are, your health basics, your account and help.
// Not a dashboard: no values judged, no charts, no scores (PR-01 §1, §9). Missing details are said
// in plain words in the row's subtitle: no dots, no badges (PR-01 v1.2).
//
// Hidden until built, never greyed or "Coming soon" (R-00): Family & caregivers, Connected apps, and Edit on
// the header unless a phone session gives it (Personal details, T9). The ✚ Emergency button (EM-01, Phase 9) opens
// the emergency card, which is shown only inside the app lock gate.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import type { EmergencyContactState } from '../../services/profile/emergency-contact-service';
import { LoadFailed, NavRow, RowGroup, SectionLabel, StaleNote } from './ProfileParts';
import { allergiesSubtitle, emergencyContactSubtitle, healthDetailsSubtitle } from './profileModel';

export interface ProfileTabViewProps {
  initials: string;
  name: string;
  /** "34 years · Female", or what is known of it. */
  line: string | null;
  profile: HealthProfile | null;
  contact: EmergencyContactState | null;
  /** A load failed. With data on screen it is the older copy; without, rows show no subtitle. */
  failed: boolean;
  onRetry: () => void;
  onOpenHealth: () => void;
  onOpenAllergies: () => void;
  onOpenContact: () => void;
  /** Edit on the header → Personal details (PR-01 §8). Phone sessions only; hidden when not given. */
  onEdit?: () => void;
  /** The ✚ Emergency button, top right of the header (EM-01). Hidden when not given. */
  onOpenEmergency?: () => void;
  /** The ACCOUNT, HELP & LEGAL and sign-out groups, which other tasks own. */
  children?: React.ReactNode;
}

export function ProfileTabView(p: ProfileTabViewProps) {
  const { color: c } = useTheme();
  const stale = p.failed && (p.profile !== null || p.contact !== null);
  const nothing = p.failed && p.profile === null && p.contact === null;
  return (
    <View style={styles.root} testID="profile-tab">
      <GlassCard testID="profile-header">
        <View style={styles.header}>
          <View style={[styles.avatar, { backgroundColor: c.bg.tintBlue }]}>
            <Text variant="title2" style={{ color: c.text.link }}>
              {p.initials}
            </Text>
          </View>
          <View style={styles.headerText}>
            <Text variant="title3" style={{ color: c.text.primary }} testID="profile-name" numberOfLines={2}>
              {p.name}
            </Text>
            {p.line ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="profile-line" numberOfLines={1} ellipsizeMode="middle">
                {p.line}
              </Text>
            ) : null}
          </View>
        </View>
        {p.onEdit || p.onOpenEmergency ? (
          <View style={styles.actions}>
            {p.onEdit ? (
              <Pressable testID="profile-edit" accessibilityRole="button" accessibilityLabel={t('profile.header.edit')} onPress={p.onEdit} style={styles.edit}>
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {t('profile.header.edit')}
                </Text>
              </Pressable>
            ) : null}
            {p.onOpenEmergency ? (
              <Pressable
                testID="profile-emergency"
                accessibilityRole="button"
                accessibilityLabel={t('ecard.openLabel')}
                onPress={p.onOpenEmergency}
                style={[styles.emergency, { backgroundColor: c.dose.missed.bg }]}
              >
                <Icon name="medical" size="sm" color={c.dose.missed.fg} />
                <Text variant="bodyStrong" style={{ color: c.dose.missed.fg }}>
                  {t('ecard.openButton')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </GlassCard>

      {stale ? <StaleNote onRetry={p.onRetry} testID="profile-stale" /> : null}
      {nothing ? <LoadFailed onRetry={p.onRetry} testID="profile-load-failed" /> : null}

      <View style={styles.group}>
        <SectionLabel>{t('pr1.groupHealth')}</SectionLabel>
        <RowGroup testID="profile-health-group">
          <NavRow testID="profile-row-health" icon="body-outline" title={t('pr1.healthDetails')} subtitle={healthDetailsSubtitle(p.profile)} onPress={p.onOpenHealth} />
          <NavRow testID="profile-row-allergies" icon="medkit-outline" title={t('pr1.allergies')} subtitle={allergiesSubtitle(p.profile)} onPress={p.onOpenAllergies} />
          <NavRow testID="profile-row-contact" icon="call-outline" title={t('pr1.emergencyContact')} subtitle={emergencyContactSubtitle(p.contact)} onPress={p.onOpenContact} />
        </RowGroup>
      </View>

      {p.children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: size.tileLg, height: size.tileLg, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, minWidth: 0, gap: space.xxs },
  // Edit and Emergency sit under the name, so the name and number keep the card's width on a narrow phone.
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: space.sm, marginTop: space.md },
  edit: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.xs },
  emergency: { minHeight: size.touchMin, borderRadius: radius.full, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  group: { gap: space.sm },
});
