import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { DocumentsScreen, RecordsFrame } from '../features/recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../features/recordsLibrary/useRecordsNav';

// R-DOC-01 Documents: the person's health records (Plan v2 Phase 4). `?filter=pending` opens it on
// Pending Verification, as Today's Records to Review does (S06 v1.1).
export default function DocumentsRoute() {
  const nav = useRecordsNav();
  const { filter } = useLocalSearchParams<{ filter?: string }>();
  return (
    <RecordsFrame>
      <DocumentsScreen nav={nav} initialFilter={filter === 'pending' ? 'pending' : 'all'} />
    </RecordsFrame>
  );
}
