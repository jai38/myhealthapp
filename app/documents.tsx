import React from 'react';
import { DocumentsScreen, RecordsFrame } from '../features/recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../features/recordsLibrary/useRecordsNav';

// R-DOC-01 Documents: the person's health records (Plan v2 Phase 4).
export default function DocumentsRoute() {
  const nav = useRecordsNav();
  return (
    <RecordsFrame>
      <DocumentsScreen nav={nav} />
    </RecordsFrame>
  );
}
