import React from 'react';
import { Linking } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { isRecordsLibraryEnabled } from '../services/config/recordsLibrary';
import { authService } from '../services/auth/auth-service';
import { RecordsFrame } from '../features/recordsLibrary/RecordsContainers';
import { CaptureFlow } from '../features/capture/CaptureFlow';
import { choosePhotos, deviceUploadDeps, takePhoto, uploadFile } from '../features/capture/captureDevice';

// Phase 8 S-RX-01 → S-RX-02, the one entry for every upload (Today, Get Started, Records).
// Behind the dev switch; otherwise it goes home.
export default function AddRecordRoute() {
  const router = useRouter();
  if (!isRecordsLibraryEnabled()) return <Redirect href="/" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <RecordsFrame edges={['top', 'bottom']}>
      <CaptureFlow
        name={authService.getSession()?.fullName?.trim() || null}
        pickers={{ takePhoto, choosePhotos, uploadFile }}
        uploadDeps={deviceUploadDeps}
        openSettings={() => void Linking.openSettings()}
        onExit={leave}
        onViewSaved={(id) => router.replace({ pathname: '/documents/[id]', params: { id } })}
      />
    </RecordsFrame>
  );
}
