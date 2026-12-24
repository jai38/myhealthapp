import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { OpenSavedUndoBanner } from '../../../../features/recordsLibrary/OpenSavedUndoBanner';
import { useRecordsNav } from '../../../../features/recordsLibrary/useRecordsNav';
import { RecordDetailScreen, RecordsFrame } from '../../../../features/recordsLibrary/RecordsContainers';

// R-DOC-02 Record detail. S-RX-01 lands here after Continue (Plan v2 Phase 4).
export default function RecordRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const recordsNav = useRecordsNav();
  if (typeof id !== 'string') return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/documents'));
  return (
    <RecordsFrame>
      <OpenSavedUndoBanner recordId={id} onRestored={recordsNav.openReview} />
      <RecordDetailScreen id={id} nav={{ back: leave, openReview: recordsNav.openReview, openReconcile: recordsNav.openReconcile, openRecord: recordsNav.openRecord }} onDeleted={leave} />
    </RecordsFrame>
  );
}
