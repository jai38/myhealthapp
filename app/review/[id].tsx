import React from 'react';
import { Linking } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';
import { useReadingNav } from '../../features/reading/useReadingNav';

// The reading flow (Plan v2 Phase 5): 3A Reading, 3B Confirm type, 3C Check what we read, then the
// S-RX-05 summary. S-RX-01 lands here after Continue; Continue Verification opens a saved record
// here with only what is outstanding.
export default function ReviewRoute() {
  const { id, split } = useLocalSearchParams<{ id?: string; split?: string }>();
  const nav = useReadingNav();
  if (typeof id !== 'string') return <Redirect href="/" />;
  const parts = typeof split === 'string' ? Number(split) : undefined;
  return (
    <RecordsFrame edges={['top', 'bottom']}>
      <ReadingFlow id={id} nav={nav} openUrl={(url) => Linking.openURL(url)} split={parts && Number.isFinite(parts) ? parts : undefined} />
    </RecordsFrame>
  );
}
