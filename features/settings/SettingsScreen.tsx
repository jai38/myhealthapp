// Container for Settings: reads and saves the phone's preferences (D2). No server call.
import React from 'react';
import { SettingsView } from './SettingsView';
import { updatePreferences, usePreferences } from '../../services/settings/preferences';
import { useShowMedicineNames } from '../../services/reminders';
import { settingsRowSubtitle } from '../notifications/notificationsModel';
import { useReminderStatus } from '../notifications/useReminderData';

export interface SettingsScreenProps {
  onBack: () => void;
  /** Phone sessions: the YOUR DATA and CLOSE ACCOUNT groups. */
  onConsent?: () => void;
  onNotifications?: () => void;
  onUnits?: () => void;
  initialSection?: 'data';
}

export function SettingsScreen({ onBack, onConsent, onNotifications, onUnits, initialSection }: SettingsScreenProps) {
  const preferences = usePreferences();
  const { status } = useReminderStatus();
  const namesShown = useShowMedicineNames();
  const row = settingsRowSubtitle(status?.permission ?? null, namesShown);
  return (
    <SettingsView
      preferences={preferences}
      onHeightUnit={(heightUnit) => void updatePreferences({ heightUnit })}
      onWeightUnit={(weightUnit) => void updatePreferences({ weightUnit })}
      onAppearance={(appearance) => void updatePreferences({ appearance })}
      onUnits={onUnits}
      notifications={onNotifications ? { subtitle: row.text, tone: row.tone, onOpen: onNotifications } : undefined}
      account={onConsent ? { onConsent } : undefined}
      initialSection={initialSection}
      onBack={onBack}
    />
  );
}
