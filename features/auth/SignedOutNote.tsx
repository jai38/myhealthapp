import React from 'react';
import { InfoNote } from '../signin/SigninParts';
import { t } from '../../design/strings';

// ED-01 §4: the one note sign-in opens with after a refused refresh. It never says why (it could reveal that
// someone else signed the phone out). If dose updates were still waiting on the phone when its data was
// deleted, one more line says how many: a count only, never a medicine name (rule 8).
export function SignedOutNote({
  unsent = 0,
  remindersKept = false,
  testID = 'session-ended-note',
}: {
  unsent?: number;
  /** Medicine reminders were left scheduled (P8 D8): one more line says so. */
  remindersKept?: boolean;
  testID?: string;
}) {
  const line = unsent <= 0 ? '' : unsent === 1 ? t('auth.signedOutUnsentOne') : t('auth.signedOutUnsentMany', { count: unsent });
  const body = [t('auth.signedOutBody'), line, remindersKept ? t('auth.signedOutRemindersKept') : ''].filter(Boolean).join(' ');
  return <InfoNote testID={testID} title={t('auth.signedOutTitle')} body={body} />;
}
