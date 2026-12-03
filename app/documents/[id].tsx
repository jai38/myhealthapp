import React from 'react';
import { Linking } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { isRecordsLibraryEnabled } from '../../services/config/recordsLibrary';
import { RecordDetailScreen, RecordsFrame } from '../../features/recordsLibrary/RecordsContainers';
import { useRecordsNav } from '../../features/recordsLibrary/useRecordsNav';

// Phase 8 R-DOC-02 Record detail: the same record from every entry point. Behind the dev switch.
export default function RecordDetailRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const nav = useRecordsNav();
  if (!isRecordsLibraryEnabled() || typeof id !== 'string') return <Redirect href="/" />;
  return (
    <RecordsFrame>
      <RecordDetailScreen
        id={id}
        nav={nav}
        openUrl={(url) => Linking.openURL(url)}
        onDeleted={(deleted) => router.replace({ pathname: '/documents', params: { deleted } })}
      />
    </RecordsFrame>
  );
}
