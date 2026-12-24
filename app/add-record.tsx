import React from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { authService } from '../services/auth/auth-service';
import { RecordsFrame } from '../features/recordsLibrary/RecordsContainers';
import { CaptureFlow } from '../features/capture/CaptureFlow';
import { choosePhotos, deviceUploadDeps, removeLocalCopies, takePhoto, uploadFile } from '../features/capture/captureDevice';
import { accountSecurity } from '../services/auth/account-security-client';
import { withAyoreniOpenedUi } from '../services/security/app-lock';
import { useCurrentProfile } from '../features/family/CurrentProfileProvider';
import { ViewOnlyGate } from '../features/family/ViewOnlyGate';

const loadAiReading = () => accountSecurity.account().then((a) => a.aiReading?.enabled ?? false);

// S-RX-01 Add Health Record, the one entry for every upload (Today, Get Started, Documents).
// Continue uploads the pages, creates the record and opens it.
export default function AddRecordRoute() {
  const router = useRouter();
  // A managed profile is named: the record goes to them, not to the person signed in (T07-03).
  const { isManaged, current } = useCurrentProfile();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <ViewOnlyGate>
    <RecordsFrame edges={['top', 'bottom']}>
      <CaptureFlow
        name={(isManaged ? current?.name : authService.getSession()?.fullName)?.trim() || null}
        pickers={{ takePhoto, choosePhotos, uploadFile }}
        uploadDeps={deviceUploadDeps}
        loadAiReading={loadAiReading}
        removeCopies={removeLocalCopies}
        openSettings={() => void withAyoreniOpenedUi(() => Linking.openSettings()).catch(() => {})}
        onExit={leave}
        onCreated={(id) => router.replace({ pathname: '/review/[id]', params: { id } })}
      />
    </RecordsFrame>
    </ViewOnlyGate>
  );
}
