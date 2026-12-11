// Phase 8 D14 ("one medicine, several doses"): the optional amount for one dose time, under that time's picker. Used by
// M03 and S-RX-04 4B. Kept as typed: no unit list, no parsing, no conversion, nothing pre-filled. Empty means the
// medicine's own amount applies.
import React from 'react';
import { TextField } from '../../design/components/Inputs/TextField';
import { t } from '../../design/strings';

export function TimeAmountField({ testID, n, value, onChange, helper }: { testID: string; n: number; value: string; onChange: (text: string) => void; helper?: string }) {
  return (
    <TextField
      testID={testID}
      label={t('med.m03.timeAmount', { n })}
      value={value}
      onChangeText={onChange}
      helper={helper ?? t('med.m03.timeAmountHelper')}
      maxLength={100}
      autoCorrect={false}
    />
  );
}
