// Container for Settings: reads and saves the phone's preferences (D2). No server call.
import React from 'react';
import { SettingsView } from './SettingsView';
import { updatePreferences, usePreferences } from '../../services/settings/preferences';

export function SettingsScreen({ onBack, onConsent }: { onBack: () => void; onConsent?: () => void }) {
  const preferences = usePreferences();
  return (
    <SettingsView
      preferences={preferences}
      onHeightUnit={(heightUnit) => void updatePreferences({ heightUnit })}
      onWeightUnit={(weightUnit) => void updatePreferences({ weightUnit })}
      onAppearance={(appearance) => void updatePreferences({ appearance })}
      onConsent={onConsent}
      onBack={onBack}
    />
  );
}
