// Phase 6 task 11: the Profile tab shows the same health details as S04, with Edit opening S04
// (edit mode), where allergies are edited and removed. Behind the dev switch until the API is
// live. Until the Profile redesign lands, it sits above the account sections.
//
// Allergies are listed as plain text: no warning colour, icon or order by severity (hard rule 4).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import {
  BLOOD_GROUP_LABELS,
  SEVERITY_KEYS,
  allergyDetail,
  allergyName,
  formatMeasure,
  inchesFromCm,
  poundsFromKg,
} from '../healthProfile/healthProfileModel';
import { ErrorNote, LinkButton } from '../signin/SigninParts';

export interface HealthProfileSectionProps {
  profile: HealthProfile | null;
  loading: boolean;
  failed: boolean;
  onEdit: () => void;
  onRetry: () => void;
}

export function heightText(p: HealthProfile): string | null {
  if (p.heightCm === null) return null;
  return p.heightUnit === 'in'
    ? `${formatMeasure(inchesFromCm(p.heightCm))} ${t('s04.unit.in')}`
    : `${formatMeasure(p.heightCm)} ${t('s04.unit.cm')}`;
}

export function weightText(p: HealthProfile): string | null {
  if (p.weightKg === null) return null;
  return p.weightUnit === 'lb'
    ? `${formatMeasure(poundsFromKg(p.weightKg))} ${t('s04.unit.lb')}`
    : `${formatMeasure(p.weightKg)} ${t('s04.unit.kg')}`;
}

export function bloodText(p: HealthProfile): string | null {
  if (p.bloodGroup === null) return null;
  return p.bloodGroup === 'UNKNOWN' ? t('s04.bloodUnknown') : BLOOD_GROUP_LABELS[p.bloodGroup];
}

export function HealthProfileSection({ profile, loading, failed, onEdit, onRetry }: HealthProfileSectionProps) {
  const { color: c } = useTheme();
  return (
    <View style={styles.section} testID="profile-health">
      <View style={styles.header}>
        <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
          {t('profile.health.title')}
        </Text>
        {profile ? (
          <Pressable
            testID="profile-health-edit"
            accessibilityRole="button"
            accessibilityLabel={t('profile.health.editA11y')}
            onPress={onEdit}
            style={styles.edit}
          >
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('profile.health.edit')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <GlassCard style={styles.card}>
        {profile ? (
          <>
            <Row label={t('s04.height')} value={heightText(profile)} testID="profile-health-height" />
            <Row label={t('s04.weight')} value={weightText(profile)} testID="profile-health-weight" />
            <Row label={t('s04.bloodGroup')} value={bloodText(profile)} testID="profile-health-blood" />
            <Allergies profile={profile} />
          </>
        ) : failed ? (
          <View style={styles.failed}>
            <ErrorNote testID="profile-health-failed" body={t('profile.health.loadFailed')} />
            <LinkButton testID="profile-health-retry" label={t('common.retry')} onPress={onRetry} />
          </View>
        ) : (
          <Text variant="body" style={{ color: c.text.secondary }} testID="profile-health-loading">
            {loading ? t('common.loading') : ''}
          </Text>
        )}
      </GlassCard>
    </View>
  );
}

function Row({ label, value, testID }: { label: string; value: string | null; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: c.bg.divider }]} testID={testID} accessible accessibilityLabel={`${label}: ${value ?? t('profile.health.notAdded')}`}>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <Text variant="bodyStrong" tabular style={{ color: value ? c.text.primary : c.text.tertiary, flexShrink: 1, textAlign: 'right' }}>
        {value ?? t('profile.health.notAdded')}
      </Text>
    </View>
  );
}

function Allergies({ profile }: { profile: HealthProfile }) {
  const { color: c } = useTheme();
  const status = profile.allergyStatus;
  const summary =
    status === 'NONE_KNOWN'
      ? t('profile.health.allergiesNone')
      : status === 'NOT_SURE'
        ? t('profile.health.allergiesNotSure')
        : status === 'HAS_ALLERGIES' && profile.allergies.length === 0
          ? t('profile.health.allergiesEmpty')
          : status === null
            ? t('profile.health.notAdded')
            : null;
  return (
    <View style={styles.allergies} testID="profile-health-allergies">
      <Text variant="body" style={{ color: c.text.secondary }}>
        {t('s04.allergies')}
      </Text>
      {summary !== null ? (
        <Text variant="bodyStrong" style={{ color: status === null ? c.text.tertiary : c.text.primary }}>
          {summary}
        </Text>
      ) : (
        profile.allergies.map((a) => {
          const detail = allergyDetail(a, (s) => t(SEVERITY_KEYS[s]));
          return (
            <View key={a.id} style={styles.allergy} testID={`profile-allergy-${a.id}`}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {allergyName(a)}
              </Text>
              {detail ? (
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {detail}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm, marginBottom: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  edit: { minHeight: size.touchMin, minWidth: size.touchMin, alignItems: 'flex-end', justifyContent: 'center' },
  card: { gap: 0 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.touchMin,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  allergies: { gap: space.xs, paddingTop: space.md },
  allergy: { gap: 2, paddingVertical: space.xxs, borderRadius: radius.input },
  failed: { gap: space.sm },
});
