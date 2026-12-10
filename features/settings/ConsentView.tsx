// Health data consent (Plan v2 Phase 3 T5). GET /auth/account returns only whether the profile is
// complete, so the screen says whether consent was recorded. The consent version and the date are
// not in the API yet (see ui-needs, 2026-12-10): they are not shown, not guessed.
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { InfoNote, ErrorNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout } from '../profile/ProfileParts';

export type ConsentLoad = 'loading' | 'ready' | 'failed';

export interface ConsentViewProps {
  load: ConsentLoad;
  /** The phone account has finished sign-up, which is when consent is recorded. */
  agreed: boolean;
  onRetry: () => void;
  onBack: () => void;
}

export function ConsentView({ load, agreed, onRetry, onBack }: ConsentViewProps) {
  const { color: c } = useTheme();
  return (
    <DetailLayout title={t('consent.title')} lead={t('consent.lead')} onBack={onBack} testID="consent">
      {load === 'loading' ? (
        <Text variant="body" style={{ color: c.text.secondary, paddingHorizontal: space.lg }} testID="consent-loading">
          {t('common.loading')}
        </Text>
      ) : null}
      {load === 'failed' ? (
        <View style={{ gap: space.sm }}>
          <ErrorNote testID="consent-failed" body={t('consent.loadFailed')} />
          <LinkButton testID="consent-retry" label={t('consent.tryAgain')} onPress={onRetry} />
        </View>
      ) : null}
      {load === 'ready' ? (
        <InfoNote testID="consent-status" body={agreed ? t('consent.agreed') : t('consent.notFinished')} />
      ) : null}
    </DetailLayout>
  );
}
