// T11-21: leaving a form with typed words asks first, from the screen's own back button and from Android's Back.
// One hook for every such form. It also tells "Switch back" that something is not saved (a flag only, rule 8).
import React, { useState } from 'react';
import { Dialog } from '../../design/components/Containers/Dialog';
import { t } from '../../design/strings';
import { useHardwareBack } from './useHardwareBack';
import { useUnsaved } from './useUnsaved';

export function useDiscardGuard(dirty: boolean, leave: () => void): { back: () => void; sheet: React.ReactNode } {
  const [asking, setAsking] = useState(false);
  const back = () => (dirty ? setAsking(true) : leave());
  useHardwareBack(back);
  useUnsaved(dirty);
  const sheet = (
    <Dialog
      visible={asking}
      testID="discard-changes"
      title={t('form.discard.title')}
      body={t('form.discard.body')}
      primaryLabel={t('form.discard.keep')}
      onPrimary={() => setAsking(false)}
      secondaryLabel={t('form.discard.confirm')}
      onSecondary={() => {
        setAsking(false);
        leave();
      }}
      onClose={() => setAsking(false)}
    />
  );
  return { back, sheet };
}
