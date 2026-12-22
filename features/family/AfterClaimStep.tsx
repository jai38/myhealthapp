// Right after the young adult takes over their record: it is theirs alone, and a parent gets back in only by sending the
// usual request, which the young adult allows or declines. There is no invite the young adult starts (api.md).
import React from 'react';
import { PrimaryButton } from '../../design/components/Glass';
import { t } from '../../design/strings';
import { HeroIcon, Lead, SigninLayout, Title } from '../signin/SigninParts';

export function AfterClaimStep({ onDone }: { onDone: () => void }) {
  return (
    <SigninLayout testID="keep-step" footer={<PrimaryButton testID="claimed-continue" label={t('fam.continue')} onPress={onDone} />}>
      <HeroIcon name="checkmark-circle-outline" />
      <Title>{t('fam.claimed.title')}</Title>
      <Lead>{t('fam.claimed.sub')}</Lead>
    </SigninLayout>
  );
}
