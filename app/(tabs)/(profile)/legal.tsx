import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LegalPrivacyView } from '../../../features/legal/LegalPrivacyView';
import type { LegalDocumentId } from '../../../features/legal/LegalPrivacyView';
import { LEGAL_DOCUMENTS } from '../../../features/legal/legalDocuments';

// PR-01 §7 Legal & privacy, from the Profile tab's HELP & LEGAL group. The documents are bundled in the app, so it
// opens offline. ?doc=<id> opens one document first.
export default function LegalRoute() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const initial = LEGAL_DOCUMENTS.find((d) => d.id === doc)?.id as LegalDocumentId | undefined;
  return <LegalPrivacyView onBack={leave} initialDocumentId={initial} />;
}
