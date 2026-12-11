import React from 'react';
import { Linking } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useRecordsNav } from '../../features/recordsLibrary/useRecordsNav';
import { RecordDetailScreen, RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';

// R-DOC-02 Record detail. S-RX-01 lands here after Continue (Plan v2 Phase 4).
export default function RecordRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const recordsNav = useRecordsNav();
  if (typeof id !== 'string') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/documents'));
  return (
    <RecordsFrame>
      <RecordDetailScreen id={id} nav={{ back: leave, openReview: recordsNav.openReview, openReconcile: recordsNav.openReconcile }} openUrl={(url) => Linking.openURL(url)} onDeleted={leave} />
    </RecordsFrame>
  );
}
