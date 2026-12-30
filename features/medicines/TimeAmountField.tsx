// Phase 8 D14 ("one medicine, several doses"): the optional amount for one dose time, under that time's picker. Used by
// M03 and S-RX-04 4B. Kept as typed: no unit list, no parsing, no conversion. Empty means the medicine's own amount
// applies.
//
// Owner's phone feedback (30 Dec 2026): on M03 the field shows the amount the person already typed on page 1
// (`fallback`), so it is never blank when an amount was given. That shown amount is the medicine's own amount, not a
// per-time override: only a different amount is passed up, and clearing the field goes back to the medicine's amount.
// S-RX-04 passes no fallback: a prescription's read amount is a draft and is never filled in for the person (rule 13).
import React, { useState } from 'react';
import { TextField } from '../../design/components/Inputs/TextField';
import { t } from '../../design/strings';

/** What the field shows: the time's own amount, else the medicine's amount (never a guess: only what was typed). */
export function shownTimeAmount(value: string, fallback: string | undefined, editing: string | null): string {
  if (editing !== null) return editing;
  return value !== '' ? value : (fallback ?? '');
}

/** What the draft keeps for the time: '' when the text is the medicine's own amount (or blank), else the text as typed. */
export function storedTimeAmount(text: string, fallback: string | undefined): string {
  if (fallback !== undefined && text.trim() === fallback.trim()) return '';
  return text;
}

export function TimeAmountField({
  testID,
  n,
  value,
  onChange,
  helper,
  fallback,
}: {
  testID: string;
  n: number;
  value: string;
  onChange: (text: string) => void;
  helper?: string;
  /** The medicine's own amount ("1 tablet"), shown when this time has none of its own. */
  fallback?: string;
}) {
  // While the person types, the field shows exactly what they typed, even when they clear it.
  const [editing, setEditing] = useState<string | null>(null);
  const own = fallback !== undefined && fallback.trim() !== '' ? fallback : undefined;
  return (
    <TextField
      testID={testID}
      label={t('med.m03.timeAmount', { n })}
      value={shownTimeAmount(value, own, editing)}
      onChangeText={(text) => {
        setEditing(text);
        onChange(storedTimeAmount(text, own));
      }}
      onBlur={() => setEditing(null)}
      helper={helper ?? t(own === undefined ? 'med.m03.timeAmountEmptyHelper' : value !== '' ? 'med.m03.timeAmountOwnHelper' : 'med.m03.timeAmountHelper')}
      maxLength={100}
      autoCorrect={false}
    />
  );
}
