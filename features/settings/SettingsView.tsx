// Settings (PR-01 §5, Phase 10 T9): PREFERENCES (Units, Notifications, Appearance), YOUR DATA (Download my data,
// Consent & permissions) and CLOSE ACCOUNT. Units and appearance stay on this phone. Download my data and the two
// Close account rows are drawn here; Deactivate and Delete are wired by T10 and Download my data by T12 (features/account). Views only.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { RadioOptionRow } from '../../design/components/Glass/RadioOptionRow';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { AppearancePreference, HeightPreference, Preferences, WeightPreference } from '../../services/settings/preferences';
import { DetailLayout, NavRow, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { WaitingBanner, type WaitingBannerProps } from '../account/CloseAccountViews';

export interface SettingsViewProps {
  preferences: Preferences;
  /** Height and weight units moved: weight to Units (HM-01 H4) and height to the Health Details height sheet. */
  onHeightUnit?: (unit: HeightPreference) => void;
  onWeightUnit?: (unit: WeightPreference) => void;
  onAppearance: (appearance: AppearancePreference) => void;
  /** HM-01 H4: the Units screen for readings (weight, blood sugar, temperature). */
  /** The units the person has set, "kg · mg/dL"; absent while unknown. */
  unitsText?: string;
  onUnits?: () => void;
  /** PR-05: the Notifications row, with its second line (names setting, or amber when blocked). */
  notifications?: { subtitle: string; tone: 'plain' | 'amber'; onOpen: () => void };
  /** Phone sessions only: the YOUR DATA and CLOSE ACCOUNT groups. The rows open their flows when given a handler. */
  account?: {
    onConsent: () => void;
    /** Download my data (T12): opens its screen. */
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

const none = () => {};

export function SettingsView({ preferences: p, onAppearance, onUnits, unitsText, notifications, account, initialSection, onBack }: SettingsViewProps) {
  const { color: c } = useTheme();
  const [dataY, setDataY] = useState<number | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  return (
    <DetailLayout title={t('settings.title')} onBack={onBack} testID="settings" scrollTo={initialSection === 'data' ? dataY : null}>
      <View style={styles.group} testID="settings-group-preferences">
        <SectionLabel>{t('settings.groupPreferences')}</SectionLabel>
        <RowGroup testID="settings-preferences">
          {onUnits ? <NavRow testID="settings-row-units" icon="swap-horizontal-outline" title={t('settings.units')} value={unitsText} onPress={onUnits} /> : null}
          {notifications ? (
            <NavRow testID="settings-row-notifications" icon="notifications-outline" title={t('settings.notifications')} subtitle={notifications.subtitle} subtitleTone={notifications.tone} onPress={notifications.onOpen} />
          ) : null}
          <NavRow
            testID="settings-appearance-row"
            icon="moon-outline"
            title={t('settings.appearanceRow')}
            value={p.appearance === 'system' ? t('settings.appearanceSamePhone') : t(`settings.appearance.${p.appearance}`)}
            onPress={() => setAppearanceOpen(true)}
          />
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
              <NavRow testID="settings-row-download" icon="download-outline" title={t('settings.downloadMyData')} subtitle={t('settings.downloadSubtitle')} onPress={account.onDownload ?? none} />
              <NavRow testID="settings-row-consent" tone="amber" icon="shield-checkmark-outline" title={t('settings.consentPermissions')} subtitle={t('settings.consentSubtitle')} onPress={account.onConsent} />
            </RowGroup>
          </View>

          <View style={styles.group} testID="settings-group-close">
            <SectionLabel>{t('settings.groupCloseAccount')}</SectionLabel>
            {account.deletionWaiting ? <WaitingBanner {...account.deletionWaiting} /> : null}
            <RowGroup testID="settings-close-account">
              <NavRow testID="settings-row-deactivate" tone="amber" icon="time-outline" title={t('settings.deactivateAccount')} subtitle={t('settings.deactivateSubtitle')} onPress={account.onDeactivate ?? none} />
              <NavRow testID="settings-row-delete" tone="red" icon="trash-outline" title={t('settings.deleteAccount')} subtitle={t('settings.deleteSubtitle')} destructive onPress={account.onDelete ?? none} />
            </RowGroup>
            <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }} testID="settings-close-difference">
              {t('deactivate.difference')}
            </Text>
          </View>
        </>
      ) : null}
      <BottomSheet visible={appearanceOpen} onClose={() => setAppearanceOpen(false)} title={t('settings.appearanceRow')} testID="settings-appearance-sheet">
        <View style={styles.choices}>
          {(['system', 'light', 'dark'] as const).map((value) => (
            <RadioOptionRow
              key={value}
              testID={`settings-appearance-${value}`}
              label={value === 'system' ? t('settings.appearanceSamePhone') : t(`settings.appearance.${value}`)}
              selected={p.appearance === value}
              onPress={() => {
                onAppearance(value);
                setAppearanceOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  choices: { gap: space.sm, paddingBottom: space.lg },
});
