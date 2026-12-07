// P02 Recover your account (LOCKED 2026-12-05; specs/P02-recover-account-new-number.md): the
// screen only this flow has. R1 reuses the recovery-code entry, R2 the new-number entry, the code
// page and R3 the confirm view. Views only.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import { HeroIcon, Lead, LinkButton, SigninLayout, Title } from '../signin/SigninParts';

/** "We can't recover your account": the recovery code is the only way (P02 v1.3). */
export function RecoverCant({ onCreateNew, onCancel, onSupport }: { onCreateNew: () => void; onCancel: () => void; onSupport: () => void }) {
  return (
    <SigninLayout
      testID="rec-cant"
      footer={
        <>
          <PrimaryButton testID="rec-create-new" label={t('rec.createNew')} onPress={onCreateNew} />
          <LinkButton testID="rec-cant-cancel" label={t('rec.cancel')} onPress={onCancel} tone="secondary" />
          <LinkButton testID="rec-cant-support" label={t('rec.contactSupport')} onPress={onSupport} />
        </>
      }
    >
      <HeroIcon name="lock-closed" />
      <View style={styles.center}>
        <Title>{t('rec.cantTitle')}</Title>
        <Lead>{t('rec.cantBody')}</Lead>
      </View>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  center: { gap: space.xs, alignItems: 'center' },
});
