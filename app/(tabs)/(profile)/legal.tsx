import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LegalPrivacyView } from '../../../features/legal/LegalPrivacyView';
import type { LegalDocumentId } from '../../../features/legal/LegalPrivacyView';
import { LEGAL_DOCUMENTS } from '../../../features/legal/legalDocuments';
import { ACCOUNT_DELETION_ID } from '../../../features/legal/accountDeletion';
import { authService } from '../../../services/auth/auth-service';
import { isPhoneSignInEnabled } from '../../../services/config/phoneSignIn';

// PR-01 §7 Legal & privacy, from the Profile tab's HELP & LEGAL group. The documents are bundled in the app, so it
// opens offline. ?doc=<id> opens one document first.
export default function LegalRoute() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const initial = (doc === ACCOUNT_DELETION_ID ? doc : LEGAL_DOCUMENTS.find((d) => d.id === doc)?.id) as LegalDocumentId | undefined;
  // Delete account is a phone session's flow, as in Settings.
  const phone = isPhoneSignInEnabled() && authService.getSession()?.kind === 'phone';
  return (
    <LegalPrivacyView
      onBack={leave}
      initialDocumentId={initial}
      onDeleteAccount={phone ? () => router.push('/settings?action=delete') : undefined}
    />
  );
}
