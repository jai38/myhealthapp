import React, { useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { isRecordsLibraryEnabled } from '../../services/config/recordsLibrary';
import { DeletedToast, DocumentsScreen, RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../../features/recordsLibrary/useRecordsNav';

// Phase 8 R-DOC-01 Documents (?filter=pending from Today's Records to Review; ?deleted=<id> after
// a delete shows Undo). Behind the dev switch; otherwise it goes home.
export default function DocumentsRoute() {
  const params = useLocalSearchParams<{ filter?: string; sort?: string; search?: string; deleted?: string }>();
  const router = useRouter();
  const nav = useRecordsNav();
  const [version, setVersion] = useState(0);
  if (!isRecordsLibraryEnabled()) return <Redirect href="/" />;
  const filter = params.filter === 'pending' || params.filter === 'verified' ? params.filter : 'all';
  const deleted = typeof params.deleted === 'string' && params.deleted ? params.deleted : null;
  return (
    <RecordsFrame>
      <DocumentsScreen
        key={version}
        nav={nav}
        initialFilter={filter}
        initialSort={params.sort === 'addedAt' ? 'addedAt' : 'documentDate'}
        initialSearch={params.search === '1'}
      />
      <DeletedToast id={deleted} onClear={() => router.setParams({ deleted: '' })} onRestored={() => setVersion((v) => v + 1)} />
    </RecordsFrame>
  );
}
