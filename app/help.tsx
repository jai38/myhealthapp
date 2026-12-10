import React from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { HelpView } from '../features/settings/HelpView';
import { HELP_EMAIL } from '../services/config/support';

// Help & support (T5), from the Profile tab's HELP & LEGAL group.
export default function HelpRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <HelpView
      onBack={leave}
      onEmail={() => void Linking.openURL(`mailto:${HELP_EMAIL}`).catch(() => {})}
    />
  );
}
