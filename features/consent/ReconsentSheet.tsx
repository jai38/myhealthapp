// The re-consent sheet (D7, PR-01 §7): shown before any health screen when the server's consent version is older
// than the text in this app. Declining offers Withdraw and Deactivate. Views only.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ErrorNote, LinkButton } from '../signin/SigninParts';

export interface ReconsentSheetProps {
  visible: boolean;
  /** Consent was withdrawn earlier (T5-02), rather than the text having changed. */
  again?: boolean;
  /** The "I don't agree" step: explains what withdrawing does. */
  declining: boolean;
  work: 'idle' | 'working' | 'failed';
  onAgree: () => void;
  onDecline: () => void;
  onRead: () => void;
  onWithdraw: () => void;
  onBackToConsent: () => void;
}

export function ReconsentSheet(p: ReconsentSheetProps) {
  const { color: c } = useTheme();
  // Not dismissable: the person answers with one of the buttons.
  return (
    <BottomSheet visible={p.visible} dismissable={false} onClose={p.declining ? p.onBackToConsent : () => {}} title={p.declining ? t('reconsent.declineTitle') : t(p.again ? 'reconsent.againTitle' : 'reconsent.title')} testID="reconsent">
      <View style={styles.stack}>
        <Text variant="body" style={{ color: c.text.secondary }} testID="reconsent-body">
          {p.declining ? t('consentPrefs.healthWithdrawBody') : t(p.again ? 'reconsent.againBody' : 'reconsent.body')}
        </Text>
        {p.work === 'failed' ? <ErrorNote testID="reconsent-failed" body={t('reconsent.failed')} /> : null}
        {p.declining ? (
          <>
            <PrimaryButton testID="reconsent-back" label={t('consentPrefs.cancel')} onPress={p.onBackToConsent} disabled={p.work === 'working'} />
            <LinkButton testID="reconsent-withdraw" label={t('consentPrefs.withdrawAndDeactivate')} onPress={p.onWithdraw} tone="danger" />
          </>
        ) : (
          <>
            <LinkButton testID="reconsent-read" label={t('reconsent.read')} onPress={p.onRead} />
            <PrimaryButton testID="reconsent-agree" label={t('reconsent.agree')} onPress={p.onAgree} disabled={p.work === 'working'} />
            <LinkButton testID="reconsent-decline" label={t('reconsent.decline')} onPress={p.onDecline} tone="secondary" />
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.md, paddingBottom: space.lg } });
