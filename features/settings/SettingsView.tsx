// Settings (Plan v2 Phase 3 T5, D2): units and appearance, kept on this phone. A plain grouped list
// in the Privacy & Security style, with no artboard. Views only: the container owns the storage.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AppearancePreference, HeightPreference, Preferences, WeightPreference } from '../../services/settings/preferences';
import { DetailLayout, NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';

export interface SettingsViewProps {
  preferences: Preferences;
  onHeightUnit: (unit: HeightPreference) => void;
  onWeightUnit: (unit: WeightPreference) => void;
  onAppearance: (appearance: AppearancePreference) => void;
  /** HM-01 H4: the Units screen for readings (weight, blood sugar, temperature). */
  onUnits?: () => void;
  /** Shown for phone sessions only: the consent record comes from the phone account. */
  onConsent?: () => void;
  /** PR-05: the Notifications row, with its second line (names setting, or amber when blocked). */
  notifications?: { subtitle: string; tone: 'plain' | 'amber'; onOpen: () => void };
  onBack: () => void;
}

/** One setting: its name over a full-width choice. */
function ChoiceRow({ title, children, testID }: { title: string; children: React.ReactNode; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={styles.choice}>
      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function SettingsView({ preferences: p, onHeightUnit, onWeightUnit, onAppearance, onConsent, onUnits, notifications, onBack }: SettingsViewProps) {
  const { color: c } = useTheme();
  return (
    <DetailLayout title={t('settings.title')} onBack={onBack} testID="settings">
      {notifications ? (
        <View style={styles.group}>
          <SectionLabel>{t('pn.settings.group')}</SectionLabel>
          <RowGroup testID="settings-preferences">
            <NavRow testID="settings-row-notifications" title={t('pn.settings.row')} subtitle={notifications.subtitle} subtitleTone={notifications.tone} onPress={notifications.onOpen} />
          </RowGroup>
        </View>
      ) : null}
      <View style={styles.group}>
        <SectionLabel>{t('settings.groupUnits')}</SectionLabel>
        <RowGroup testID="settings-units">
          <ChoiceRow title={t('settings.height')} testID="settings-height-row">
            <SegmentedControl<HeightPreference>
              testID="settings-height"
              value={p.heightUnit}
              onChange={onHeightUnit}
              options={[
                { value: 'cm', label: t('s04.unit.cm') },
                { value: 'in', label: t('pr3.unitFtIn') },
              ]}
            />
          </ChoiceRow>
          <ChoiceRow title={t('settings.weight')} testID="settings-weight-row">
            <SegmentedControl<WeightPreference>
              testID="settings-weight"
              value={p.weightUnit}
              onChange={onWeightUnit}
              options={[
                { value: 'kg', label: t('s04.unit.kg') },
                { value: 'lb', label: t('s04.unit.lb') },
              ]}
            />
          </ChoiceRow>
        </RowGroup>
        <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
          {t('settings.phoneOnly')}
        </Text>
        {onUnits ? (
          <RowGroup testID="settings-reading-units">
            <NavRow testID="settings-row-units" title={t('hm.units.row')} subtitle={t('hm.units.rowDetail')} onPress={onUnits} />
          </RowGroup>
        ) : null}
      </View>

      <View style={styles.group}>
        <SectionLabel>{t('settings.groupAppearance')}</SectionLabel>
        <RowGroup testID="settings-appearance">
          <ChoiceRow title={t('settings.appearance')} testID="settings-appearance-row">
            <SegmentedControl<AppearancePreference>
              testID="settings-appearance-choice"
              value={p.appearance}
              onChange={onAppearance}
              options={[
                { value: 'system', label: t('settings.appearance.system') },
                { value: 'light', label: t('settings.appearance.light') },
                { value: 'dark', label: t('settings.appearance.dark') },
              ]}
            />
          </ChoiceRow>
        </RowGroup>
        <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
          {t('settings.appearanceNote')}
        </Text>
      </View>

      {onConsent ? (
        <View style={styles.group}>
          <SectionLabel>{t('settings.groupHealth')}</SectionLabel>
          <RowGroup>
            <NavRow
              testID="settings-row-consent"
              title={t('settings.consentRow')}
              subtitle={t('settings.consentDetail')}
              onPress={onConsent}
            />
          </RowGroup>
        </View>
      ) : null}
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  choice: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
