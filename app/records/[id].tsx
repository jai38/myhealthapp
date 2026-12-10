import React from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';
import { NewRecordPlaceholder } from '../../features/capture/NewRecordPlaceholder';

// A health record's page. Phase 4 T2 lands here after Continue; T3 replaces the placeholder
// with R-DOC-02.
export default function RecordRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  if (typeof id !== 'string') return <Redirect href="/" />;
  return (
    <RecordsFrame>
      <NewRecordPlaceholder id={id} onBack={() => (router.canGoBack() ? router.back() : router.replace('/records'))} />
    </RecordsFrame>
  );
}
