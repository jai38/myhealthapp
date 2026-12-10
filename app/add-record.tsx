import React from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { authService } from '../services/auth/auth-service';
import { RecordsFrame } from '../features/recordsLibrary/RecordsContainers';
import { CaptureFlow } from '../features/capture/CaptureFlow';
import { choosePhotos, deviceUploadDeps, removeLocalCopies, takePhoto, uploadFile } from '../features/capture/captureDevice';

// S-RX-01 Add Health Record, the one entry for every upload (Today, Get Started, Documents).
// Continue uploads the pages, creates the record and opens it.
export default function AddRecordRoute() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <RecordsFrame edges={['top', 'bottom']}>
      <CaptureFlow
        name={authService.getSession()?.fullName?.trim() || null}
        pickers={{ takePhoto, choosePhotos, uploadFile }}
        uploadDeps={deviceUploadDeps}
        removeCopies={removeLocalCopies}
        openSettings={() => void Linking.openSettings()}
        onExit={leave}
        onCreated={(id) => router.replace({ pathname: '/records/[id]', params: { id } })}
      />
    </RecordsFrame>
  );
}
