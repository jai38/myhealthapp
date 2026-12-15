// Settings (PR-01 §5, Phase 10 T9): PREFERENCES (Units, Notifications, Appearance), YOUR DATA (Download my data,
// Consent & permissions) and CLOSE ACCOUNT. Units and appearance stay on this phone. Download my data and the two
// Close account rows are drawn here; Deactivate and Delete are wired by T10 (features/account), Download by T12. Views only.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AppearancePreference, HeightPreference, Preferences, WeightPreference } from '../../services/settings/preferences';
import { DetailLayout, NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { WaitingBanner, type WaitingBannerProps } from '../account/CloseAccountViews';

export interface SettingsViewProps {
  preferences: Preferences;
  onHeightUnit: (unit: HeightPreference) => void;
  onWeightUnit: (unit: WeightPreference) => void;
  onAppearance: (appearance: AppearancePreference) => void;
  /** HM-01 H4: the Units screen for readings (weight, blood sugar, temperature). */
  onUnits?: () => void;
  /** PR-05: the Notifications row, with its second line (names setting, or amber when blocked). */
  notifications?: { subtitle: string; tone: 'plain' | 'amber'; onOpen: () => void };
  /** Phone sessions only: the YOUR DATA and CLOSE ACCOUNT groups. The rows open their flows when given a handler. */
  account?: {
    onConsent: () => void;
    // TODO(T12): Download my data. Until then a tap does nothing.
    onDownload?: () => void;
    onDeactivate?: () => void;
    onDelete?: () => void;
    /** Phase 10 T10: a `forDeletion` export is being made and no deletion is scheduled (GET /auth/account `deletionWaiting`). */
    deletionWaiting?: WaitingBannerProps;
  };
  /** Opens scrolled to YOUR DATA (Privacy & Security's "Download or delete your data" link). */
  initialSection?: 'data';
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

const none = () => {};

export function SettingsView({ preferences: p, onHeightUnit, onWeightUnit, onAppearance, onUnits, notifications, account, initialSection, onBack }: SettingsViewProps) {
  const { color: c } = useTheme();
  const [dataY, setDataY] = useState<number | null>(null);
  return (
    <DetailLayout title={t('settings.title')} onBack={onBack} testID="settings" scrollTo={initialSection === 'data' ? dataY : null}>
      <View style={styles.group} testID="settings-group-preferences">
        <SectionLabel>{t('settings.groupPreferences')}</SectionLabel>
        <RowGroup testID="settings-preferences">
          {onUnits ? <NavRow testID="settings-row-units" title={t('settings.units')} subtitle={t('settings.unitsSubtitle')} onPress={onUnits} /> : null}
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
          {notifications ? (
            <NavRow testID="settings-row-notifications" title={t('settings.notifications')} subtitle={notifications.subtitle} subtitleTone={notifications.tone} onPress={notifications.onOpen} />
          ) : null}
          <ChoiceRow title={t('settings.appearanceRow')} testID="settings-appearance-row">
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
          {t('settings.phoneOnly')}
        </Text>
      </View>

      {account ? (
        <>
          <View style={styles.group} testID="settings-group-data" onLayout={(e) => setDataY(e.nativeEvent.layout.y)}>
            <SectionLabel>{t('settings.groupYourData')}</SectionLabel>
            <RowGroup testID="settings-your-data">
              <NavRow testID="settings-row-download" title={t('settings.downloadMyData')} onPress={account.onDownload ?? none} />
              <NavRow testID="settings-row-consent" title={t('settings.consentPermissions')} onPress={account.onConsent} />
            </RowGroup>
          </View>

          <View style={styles.group} testID="settings-group-close">
            <SectionLabel>{t('settings.groupCloseAccount')}</SectionLabel>
            {account.deletionWaiting ? <WaitingBanner {...account.deletionWaiting} /> : null}
            <RowGroup testID="settings-close-account">
              <NavRow testID="settings-row-deactivate" title={t('settings.deactivateAccount')} subtitle={t('settings.deactivateSubtitle')} onPress={account.onDeactivate ?? none} />
              <NavRow testID="settings-row-delete" title={t('settings.deleteAccount')} subtitle={t('settings.deleteSubtitle')} destructive onPress={account.onDelete ?? none} />
            </RowGroup>
            <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID="settings-close-difference">
              {t('deactivate.difference')}
            </Text>
          </View>
        </>
      ) : null}
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  choice: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
