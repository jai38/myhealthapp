import React from 'react';
import { useRouter } from 'expo-router';
import { DownloadDataScreen } from '../../../features/account/DownloadDataScreen';

// Download my data (PR-01 §5.1, Phase 10 T12): from Settings → Your data, and from the `download_ready` bell item.
export default function DownloadDataRoute() {
  const router = useRouter();
  return <DownloadDataScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />;
}
